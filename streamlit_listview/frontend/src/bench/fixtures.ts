import type { BaselineData } from "vitest";
import type { ListviewData, ListviewItem } from "../types";
import { makeData } from "../test/makeData";

/**
 * Fixtures for the frontend-tier performance benchmark (listview.bench.tsx;
 * see BENCHMARKS.md). Nothing here is reachable from
 * index.tsx, so the production bundle is unaffected. The file imports only what
 * every checkout of the component has — its payload types and the shared
 * test-data factory — because the bench is copied into OTHER checkouts to
 * benchmark them: a baseline such as `main` must be able to run it unchanged.
 */

/** The row counts every benchmark cell is measured at. */
export const SIZES = [
  100, 1_000, 5_000, 10_000, 25_000, 50_000, 100_000,
] as const;
export type Size = (typeof SIZES)[number];

/**
 * `grouped` = batches of 100 (the demo/e2e shape); `ungrouped` = no group key;
 * `disabled` = `grouped` plus a `disabled` key on every row, `true` on every
 * tenth (rows 5, 15, 25, …).
 */
export const SHAPES = ["grouped", "ungrouped", "disabled"] as const;
export type Shape = (typeof SHAPES)[number];

/** Whether the shape's rows carry a group, and the cell renders collapsible groups. */
export function isGrouped(shape: Shape): boolean {
  return shape !== "ungrouped";
}

/**
 * TypeScript mirror of demo/data.py::make_large_dataset — id `item-00042`,
 * label `Item 00042`, group `Batch 000` — so both tiers measure the same rows.
 * fixtures.test.ts pins it to the literals tests/test_demo.py pins the Python
 * generator to; change both generators or neither. The shapes are derived the
 * way e2e/perf/cells.py::shape_rows derives them; the two tests pin the same
 * literals. No row a scenario drives (0, 1, n/2, n-1) falls on `i % 10 === 5`.
 */
export function makeLargeDataset(n: number, shape: Shape): ListviewItem[] {
  // eslint-disable-next-line unicorn/no-new-array -- preallocates n slots, for up to 100,000 rows
  const items: ListviewItem[] = new Array<ListviewItem>(n);
  for (let i = 0; i < n; i++) {
    const num = String(i).padStart(5, "0");
    const id = `item-${num}`;
    const label = `Item ${num}`;
    const group = `Batch ${String(Math.floor(i / 100)).padStart(3, "0")}`;
    // One object literal per shape, so the two older shapes build the same
    // objects as before the third existed.
    items[i] =
      shape === "ungrouped"
        ? { id, label }
        : shape === "grouped"
          ? { id, label, group }
          : { id, label, group, disabled: i % 10 === 5 };
  }
  return items;
}

/**
 * A complete payload with the benchmark defaults — search on (two scenarios
 * drive it), everything else the shared test default — overrides last.
 */
export function benchData(
  items: ListviewItem[],
  overrides: Partial<ListviewData> = {},
): ListviewData {
  return makeData({
    label: "Benchmark",
    items,
    enable_search: true,
    ...overrides,
  });
}

/**
 * "Freshly parsed JSON": equal content, new objects — exactly what every
 * Streamlit rerun delivers, and what the rerun scenarios must hand the
 * component so they measure the real identity-reuse path, not a cached array.
 */
export function freshCopy(items: ListviewItem[]): ListviewItem[] {
  return JSON.parse(JSON.stringify(items)) as ListviewItem[];
}

/**
 * The subset a comma-separated environment variable names, or all of `all`
 * when it is unset or blank. An entry outside `all` throws, naming the
 * variable: a typo must shrink nothing silently — a matrix that quietly ran
 * without its 100k column would be read as "no regression at 100k".
 */
export function subsetFromEnv<T extends string | number>(
  name: string,
  raw: string | undefined,
  all: readonly T[],
): T[] {
  if (raw === undefined || raw.trim() === "") {
    return [...all];
  }
  return raw.split(",").map((entry) => {
    const text = entry.trim();
    const match = all.find((value) => String(value) === text);
    if (match === undefined) {
      throw new Error(`${name}: "${text}" is not one of ${all.join(", ")}`);
    }
    return match;
  });
}

/** The parts of vitest's JSON report (`--reporter=json`) a baseline needs. */
interface BenchReport {
  testResults?: {
    assertionResults: {
      fullName: string;
      title: string;
      benchmarks?: { tasks: (BaselineData & { name: string })[] }[];
    }[];
  }[];
}

/**
 * The benchmarks of an earlier run, from the text of its JSON report, keyed by
 * the test's full name: "grouped n=1000 mount". A report without a benchmark
 * throws, naming `source`: a comparison against nothing would read as a plain
 * run. A report of vitest 4 (`--outputJson`) has another shape and throws too.
 */
export function baselinesFrom(
  source: string,
  text: string,
): Map<string, BaselineData> {
  const report = JSON.parse(text) as BenchReport;
  const baselines = new Map<string, BaselineData>();
  for (const file of report.testResults ?? []) {
    for (const { fullName, title, benchmarks = [] } of file.assertionResults) {
      // A run that compared holds two tasks: its own, named like the test, and
      // the baseline it was compared with.
      const own = benchmarks
        .flatMap((benchmark) => benchmark.tasks)
        .find((task) => task.name === title);
      if (own !== undefined) {
        baselines.set(fullName, own);
      }
    }
  }
  if (baselines.size === 0) {
    throw new Error(
      `${source} holds no benchmark. Record it with: npm run bench -- --reporter=json --outputFile.json=${source}`,
    );
  }
  return baselines;
}

/**
 * Fails a benchmark whose scenario would otherwise measure nothing (a needle
 * that matches no row, a header that is not a toggle). Called from each
 * bench's untimed `setup`, never from the timed body.
 */
export function precondition(ok: boolean, what: string): void {
  if (!ok) {
    throw new Error(`benchmark precondition failed: ${what}`);
  }
}
