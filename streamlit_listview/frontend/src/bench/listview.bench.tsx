import { readFileSync } from "node:fs";
import { describe, test } from "vitest";
import type { BenchRunOptions } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import type { RenderResult } from "@testing-library/react";
import { Listview } from "../Listview";
import type { Id, ListviewData, ListviewItem } from "../types";
import {
  SHAPES,
  SIZES,
  baselinesFrom,
  benchData,
  freshCopy,
  isGrouped,
  makeLargeDataset,
  precondition,
  subsetFromEnv,
} from "./fixtures";

/**
 * Frontend-tier performance benchmark: the component through its public
 * surface (props and DOM events) in jsdom, at every size and shape, one test
 * with one benchmark per scenario. `npm run bench`; BENCHMARKS.md has the
 * two tiers' roles, the compare workflow and the caveats — React development
 * build, jsdom DOM speed — that make these numbers relative, never absolute.
 *
 * Imports only what every checkout of the component has — `Listview`, its
 * payload types and the shared test-data factory — so the file measures ANY
 * checkout: a baseline (`main`) is benchmarked by copying src/bench/ into it.
 *
 * LISTVIEW_BENCH_COMPARE names the JSON report of an earlier run. Each
 * benchmark then prints that run's row beside its own, paired by cell and
 * scenario name, so a subset run compares with a full baseline.
 *
 * `setup` and `teardown` run once around the warm-up and once around the
 * measured run. The scenarios use none of tinybench's per-iteration hooks, so
 * that their numbers stay comparable with the ones BENCHMARKS.md records.
 * Every body below therefore leaves the list ready for its own next iteration;
 * the two scenarios that would need an untimed reset between halves (search,
 * group toggle) measure both halves together.
 */

const sizes = subsetFromEnv(
  "LISTVIEW_BENCH_SIZES",
  process.env["LISTVIEW_BENCH_SIZES"],
  SIZES,
);
const shapes = subsetFromEnv(
  "LISTVIEW_BENCH_SHAPES",
  process.env["LISTVIEW_BENCH_SHAPES"],
  SHAPES,
);

const comparePath = process.env["LISTVIEW_BENCH_COMPARE"]?.trim();
const baselines = comparePath
  ? baselinesFrom(comparePath, readFileSync(comparePath, "utf8"))
  : undefined;

const noop = () => {};

// The slowest cell (100k rows) takes about a minute per scenario on the
// reference machine; vitest's limit for a benchmark is 60 s.
const TIMEOUT_MS = 600_000;

/** Declares one scenario of the enclosing cell: a test that runs one benchmark. */
function scenario(name: string, body: () => void, options: BenchRunOptions) {
  // eslint-disable-next-line vitest/valid-title -- every call below passes a string literal
  test(name, { timeout: TIMEOUT_MS }, async ({ bench, task }) => {
    const current = bench(name, body);
    const baseline = baselines?.get(`${task.suite?.name} ${name}`);
    if (baseline === undefined) {
      await current.run(options);
    } else {
      await bench.compare(
        current,
        bench.from("(baseline)", () => baseline),
        options,
      );
    }
  });
}

type BenchBudget = Required<
  Pick<
    BenchRunOptions,
    "iterations" | "time" | "warmupIterations" | "warmupTime"
  >
>;

// Spelled out, because tinybench's own defaults (1,000 ms and 64 iterations)
// would run a 5k-row mount six times as long.
const SMALL_BUDGET: BenchBudget = {
  iterations: 10,
  time: 500,
  warmupIterations: 5,
  warmupTime: 100,
};

// tinybench runs a task until BOTH its time budget and its iteration count are
// met. Up to 5k rows SMALL_BUDGET is cheap. Above it one iteration costs
// seconds (a mount in jsdom on 2026-10-11: 2.6-2.8 s at 50k, 6.1-6.7 s at
// 100k, across the shapes), so the count is fixed and the budgets zeroed, with
// one warm-up iteration instead of five. 100k keeps 50k's 3: each 100k cell
// already runs about 4 minutes.
function budget(n: number): BenchBudget {
  if (n <= 5_000) {
    return SMALL_BUDGET;
  }
  const iterations = n <= 10_000 ? 8 : n <= 25_000 ? 5 : 3;
  return { iterations, time: 0, warmupIterations: 1, warmupTime: 0 };
}

// `budget` is sized for mount (seconds a go from 25k up). The other scenarios cost
// 10-15x less per iteration, and 3 samples of them swing ~20% run to run —
// more than the few-percent effects an A/B comparison has to resolve — so
// above 5k rows they get a larger fixed count.
function cheapBudget(n: number): BenchBudget {
  if (n <= 5_000) {
    return SMALL_BUDGET;
  }
  return { iterations: 15, time: 0, warmupIterations: 2, warmupTime: 0 };
}

/** A rendered row by its DOM id — an id-map hit, cheap even at 100k rows. */
const row = (id: Id) => document.getElementById(`listview-opt-${id}`);

for (const shape of SHAPES) {
  for (const n of SIZES) {
    const selected = shapes.includes(shape) && sizes.includes(n);
    describe.skipIf(!selected)(`${shape} n=${n}`, () => {
      const base = makeLargeDataset(n, shape);
      const last = base[n - 1]!.id;
      const opts = budget(n);
      const cheapOpts = cheapBudget(n);

      // The browser tier renders `collapsible_groups=<grouped>` for every
      // scenario, so every payload this cell builds carries it — the mount,
      // each rerun's payload, and the group scenario's own mount — and a
      // rerun can never change the configuration the list mounted with.
      const grouped = isGrouped(shape);
      const cellData = (
        items: ListviewItem[],
        overrides: Partial<ListviewData> = {},
      ) =>
        benchData(items, {
          collapsible_groups: grouped,
          ...overrides,
        });

      // Render AND unmount in the timed body: without a per-iteration hook, the
      // alternative is hundreds of 100-row trees (or three 100k ones) left
      // mounted, skewing every later iteration. The unmount is ~10% of the
      // mount at 50k; the number is a mount cycle and is documented as such.
      scenario(
        "mount",
        () => {
          render(<Listview data={cellData(base)} setStateValue={noop} />);
          cleanup();
        },
        {
          ...opts,
          setup: () => {
            render(<Listview data={cellData(base)} setStateValue={noop} />);
            precondition(
              row(last) !== null,
              "the last row renders after mount",
            );
            cleanup();
          },
        },
      );

      const first = base[0]!.id;
      const second = base[1]!.id;
      // "04999": the zero-padded number of the last label; no other label
      // contains it, so the query leaves exactly one row.
      const needle = base[n - 1]!.label.slice("Item ".length);
      const mid = n >> 1;

      // One mounted instance per scenario. `setup` (untimed; once before the
      // warm-up, once before the measured run) mounts it, caches the DOM
      // handles the body needs — looked up ONCE, never inside the timed body,
      // where a querySelectorAll over 100k rows would be the measurement — and
      // checks the scenario's precondition; `teardown` unmounts AND lets go
      // of every handle (see `release`).
      let view: RenderResult;
      let searchInput: HTMLElement;
      let targets: HTMLElement[] = [];
      let header: HTMLElement;
      let input: HTMLElement;
      let ring: ListviewItem[][] = [];
      const mount = (overrides: Partial<ListviewData> = {}) => {
        view = render(
          <Listview data={cellData(base, overrides)} setStateValue={noop} />,
        );
        searchInput = view.getByTestId("stListviewSearch");
        precondition(row(last) !== null, "the last row renders after mount");
      };
      const setSearch = (value: string) =>
        fireEvent.change(searchInput, { target: { value } });
      const rerenderWith = (items: ListviewItem[]) =>
        view.rerender(<Listview data={cellData(items)} setStateValue={noop} />);

      // The handles outlive the unmount, and a detached row keeps its React
      // fiber — and through it the whole unmounted tree — alive. Every cell's
      // closures live until the run ends, so without this each cell leaves its
      // last tree behind: a 1k-to-50k run held 1.4 GB of live heap after the
      // 50k cell (0.45 GB released), and the full matrix ran out of heap
      // before its last cell. `undefined as never` assigns "none" without
      // widening the handle types.
      const release = () => {
        cleanup();
        view = searchInput = header = input = undefined as never;
        targets = [];
        ring = [];
      };

      // Two pre-built fresh copies, alternated. The component keeps its own
      // retained objects whenever content is equal, so every rerun still
      // compares a payload of NEW objects against them — the real rerun path —
      // while building the copy stays out of the timed body.
      let turn = 0;
      scenario("rerun_unchanged", () => rerenderWith(ring[turn++ & 1]!), {
        ...cheapOpts,
        setup: () => {
          mount();
          ring = [freshCopy(base), freshCopy(base)];
          rerenderWith(ring[1]!);
          precondition(row(last) !== null, "a rerun keeps the last row");
          turn = 0;
        },
        teardown: release,
      });

      // An edited and an unedited copy, alternated: every iteration is then a
      // one-row change against the previous payload. The setup runs both once,
      // so a rerun the component ignored cannot pass as a fast one.
      const midLabel = () => row(base[mid]!.id)?.textContent ?? "";
      scenario("rerun_one_changed", () => rerenderWith(ring[turn++ & 1]!), {
        ...cheapOpts,
        setup: () => {
          mount();
          const edited = freshCopy(base);
          edited[mid] = {
            ...edited[mid]!,
            label: `${edited[mid]!.label} (edited)`,
          };
          ring = [edited, freshCopy(base)];
          rerenderWith(ring[0]!);
          precondition(
            midLabel().includes("(edited)"),
            "the edited row shows its new label",
          );
          rerenderWith(ring[1]!);
          precondition(
            !midLabel().includes("(edited)"),
            "the next rerun restores the label",
          );
          turn = 0;
        },
        teardown: release,
      });

      // Narrow to one row, then clear. The clear is the quadratic-insert path
      // the render chunks fix and dominates the number; the browser tier
      // measures the two halves apart.
      scenario(
        "search_narrow_then_clear",
        () => {
          setSearch(needle);
          setSearch("");
        },
        {
          ...opts,
          setup: () => {
            mount();
            setSearch(needle);
            precondition(
              row(last) !== null && row(first) === null,
              "the needle leaves exactly the last row",
            );
            setSearch("");
            precondition(
              row(first) !== null,
              "clearing the query brings the rows back",
            );
          },
          teardown: release,
        },
      );

      // Alternate two rows so every click changes the selection.
      scenario(
        "click_select",
        () => {
          fireEvent.click(targets[turn++ & 1]!);
        },
        {
          ...cheapOpts,
          setup: () => {
            mount();
            targets = [row(first) as HTMLElement, row(second) as HTMLElement];
            fireEvent.click(targets[1]!);
            precondition(
              targets[1]!.getAttribute("aria-selected") === "true",
              "a click selects the row",
            );
            turn = 0;
          },
          teardown: release,
        },
      );

      if (grouped) {
        const collapsed = () => row(first) === null;
        scenario(
          "group_collapse_then_expand",
          () => {
            fireEvent.click(header);
            fireEvent.click(header);
          },
          {
            ...cheapOpts,
            setup: () => {
              mount();
              const found = view.container.querySelector<HTMLElement>(
                ".listview-group-header--collapsible",
              );
              precondition(
                found !== null,
                "the first group header is a toggle",
              );
              header = found as HTMLElement;
              fireEvent.click(header);
              precondition(
                collapsed(),
                "clicking the header collapses the first group",
              );
              fireEvent.click(header);
              precondition(!collapsed(), "clicking it again expands the group");
            },
            teardown: release,
          },
        );
      }

      // Typing is local input state; the Enter commit builds the synthetic row
      // and runs the "already in the list?" lookup over every option. A new,
      // unique value each iteration, so no commit is a no-op.
      //
      // Every commit adds a row that STAYS (added options persist), so the
      // count is fixed at every size: SMALL_BUDGET's open-ended time budget would
      // grow a 100-row list by hundreds of rows and end up measuring a
      // different list than it started with. Up to 5k rows: 10 iterations +
      // the setup probe = at most 11 extra rows per mount (setup remounts for
      // each mode). Above it `cheapBudget`'s 15 + the probe = 16, negligible
      // on 10k+ rows.
      const addOpts =
        n <= 5_000
          ? { iterations: 10, time: 0, warmupIterations: 1, warmupTime: 0 }
          : cheapOpts;
      let added = 0;
      scenario(
        "add_option",
        () => {
          fireEvent.change(input, { target: { value: `bench-${added++}` } });
          fireEvent.keyDown(input, { key: "Enter" });
        },
        {
          ...addOpts,
          setup: () => {
            mount({ accept_new_options: true });
            fireEvent.click(row(first) as HTMLElement);
            input = view.getByTestId("stListviewNewOption");
            fireEvent.change(input, { target: { value: "bench-probe" } });
            fireEvent.keyDown(input, { key: "Enter" });
            precondition(
              row("bench-probe") !== null,
              "Enter adds the typed option as a row",
            );
            added = 0;
          },
          teardown: release,
        },
      );
    });
  }
}
