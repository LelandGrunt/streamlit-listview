import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLayoutEffect } from "react";
import { Listview } from "./Listview";
import { ROW_HEIGHT_PROPERTY } from "./hooks/useRowHeight";
import type { ListviewData, ListviewItem, ListviewTexts } from "./types";
import { ENGLISH_TEXTS, makeData } from "./test/makeData";

describe("Listview", () => {
  it("renders a listbox with all items grouped under static headers", () => {
    render(<Listview data={makeData()} setStateValue={vi.fn()} />);
    const listbox = screen.getByRole("listbox");
    expect(listbox).toBeInTheDocument();
    expect(screen.getByText("Fruit")).toBeInTheDocument();
    expect(screen.getByText("Veg")).toBeInTheDocument();
    const options = within(listbox).getAllByRole("option");
    expect(options).toHaveLength(4);
    expect(options.map((o) => o.textContent)).toEqual([
      "Apple",
      "Banana",
      "Carrot",
      "Disabled",
    ]);
  });

  it("renders the placeholder and no listbox options when items is empty", () => {
    render(
      <Listview
        data={makeData({ items: [], placeholder: "Nothing here" })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });

  it("renders an empty placeholder when items is empty and placeholder is null", () => {
    render(
      <Listview
        data={makeData({ items: [], placeholder: null })}
        setStateValue={vi.fn()}
      />,
    );
    const ph = screen.getByTestId("listview-placeholder");
    expect(ph.textContent).toBe("");
  });

  it("Enter on the keyboard-focused item selects it", () => {
    const setStateValue = vi.fn();
    render(<Listview data={makeData()} setStateValue={setStateValue} />);
    const listbox = screen.getByRole("listbox");
    fireEvent.keyDown(listbox, { key: "ArrowDown" }); // focus first item (Apple, id "a")
    fireEvent.keyDown(listbox, { key: "Enter" });
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["a"]);
  });

  it("seeds selection from default_ids without writing state on mount", () => {
    const setStateValue = vi.fn();
    render(
      <Listview
        data={makeData({ default_ids: ["a"] })}
        setStateValue={setStateValue}
      />,
    );
    const apple = screen.getByText("Apple").closest('[role="option"]')!;
    expect(apple.getAttribute("aria-selected")).toBe("true");
    expect(setStateValue).not.toHaveBeenCalled();
  });

  it("seeds selection from state_selection when present, ignoring default_ids", () => {
    // A remount that kept the Python-side widget state (a keyed widget moved
    // between sidebar and main) ships the persisted selection as
    // state_selection; seeding from default_ids instead would render rows that
    // disagree with the value listview() keeps returning.
    const setStateValue = vi.fn();
    render(
      <Listview
        data={makeData({ default_ids: ["a"], state_selection: ["c"] })}
        setStateValue={setStateValue}
      />,
    );
    const carrot = screen.getByText("Carrot").closest('[role="option"]')!;
    const apple = screen.getByText("Apple").closest('[role="option"]')!;
    expect(carrot.getAttribute("aria-selected")).toBe("true");
    expect(apple.getAttribute("aria-selected")).toBe("false");
    expect(setStateValue).not.toHaveBeenCalled();
  });

  it("an empty state_selection wins over default_ids (a cleared selection survives)", () => {
    // [] is a real persisted value — the user deselected everything — so it
    // must not fall through to `default` (?? semantics, not ||).
    const setStateValue = vi.fn();
    render(
      <Listview
        data={makeData({ default_ids: ["a"], state_selection: [] })}
        setStateValue={setStateValue}
      />,
    );
    const apple = screen.getByText("Apple").closest('[role="option"]')!;
    expect(apple.getAttribute("aria-selected")).toBe("false");
    expect(setStateValue).not.toHaveBeenCalled();
  });

  it("state_selection: null falls back to seeding from default_ids", () => {
    const setStateValue = vi.fn();
    render(
      <Listview
        data={makeData({ default_ids: ["b"], state_selection: null })}
        setStateValue={setStateValue}
      />,
    );
    const banana = screen.getByText("Banana").closest('[role="option"]')!;
    expect(banana.getAttribute("aria-selected")).toBe("true");
    expect(setStateValue).not.toHaveBeenCalled();
  });

  it("clicking an item selects it and writes selection state (single mode)", async () => {
    const setStateValue = vi.fn();
    const user = userEvent.setup();
    render(<Listview data={makeData()} setStateValue={setStateValue} />);
    await user.click(screen.getByText("Apple"));
    expect(setStateValue).toHaveBeenCalledWith("selection", ["a"]);
    const apple = screen.getByText("Apple").closest('[role="option"]')!;
    expect(apple.getAttribute("aria-selected")).toBe("true");
  });

  it("clicking an item moves roving keyboard focus to it (aria-activedescendant)", async () => {
    const user = userEvent.setup();
    render(<Listview data={makeData()} setStateValue={vi.fn()} />);
    const listbox = screen.getByRole("listbox");
    // No roving focus before interaction.
    expect(listbox.getAttribute("aria-activedescendant")).toBeNull();
    await user.click(screen.getByText("Carrot"));
    // Focus now tracks the clicked row, so a subsequent ArrowUp/Down resumes here.
    expect(listbox.getAttribute("aria-activedescendant")).toBe(
      "listview-opt-c",
    );
  });

  it("keeps the keyboard focus on a row whose id changes type on a rerun", () => {
    const setStateValue = vi.fn();
    const items = (id: number | string) => [
      { id: "first", label: "First" },
      { id, label: "Seven" },
    ];
    const { rerender } = render(
      <Listview
        data={makeData({ items: items(7) })}
        setStateValue={setStateValue}
      />,
    );
    const listbox = screen.getByRole("listbox");
    fireEvent.keyDown(listbox, { key: "End" });
    rerender(
      <Listview
        data={makeData({ items: items("7") })}
        setStateValue={setStateValue}
      />,
    );
    const seven = screen.getByText("Seven").closest('[role="option"]')!;
    expect(listbox.getAttribute("aria-activedescendant")).toBe(
      "listview-opt-7",
    );
    expect(seven.id).toBe("listview-opt-7");
    expect(seven.classList.contains("listview-item--focused")).toBe(true);
    fireEvent.keyDown(listbox, { key: "Enter" });
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["7"]);
  });

  it("multi mode marks the listbox aria-multiselectable and toggles members", async () => {
    const setStateValue = vi.fn();
    const user = userEvent.setup();
    render(
      <Listview
        data={makeData({ selection_mode: "multi" })}
        setStateValue={setStateValue}
      />,
    );
    const listbox = screen.getByRole("listbox");
    expect(listbox.getAttribute("aria-multiselectable")).toBe("true");
    await user.click(screen.getByText("Apple"));
    await user.click(screen.getByText("Banana"));
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["a", "b"]);
  });

  it("does not select a disabled item", async () => {
    const setStateValue = vi.fn();
    const user = userEvent.setup();
    render(<Listview data={makeData()} setStateValue={setStateValue} />);
    await user.click(screen.getByText("Disabled"));
    expect(setStateValue).not.toHaveBeenCalled();
  });

  it("applies the disabled state to the whole widget and blocks selection", async () => {
    const setStateValue = vi.fn();
    const user = userEvent.setup();
    const { container } = render(
      <Listview
        data={makeData({ disabled: true })}
        setStateValue={setStateValue}
      />,
    );
    const root = container.querySelector(
      '[data-testid="stListview"]',
    ) as HTMLElement;
    expect(root.className).toContain("listview--disabled");
    const listbox = screen.getByRole("listbox");
    expect(listbox.getAttribute("aria-disabled")).toBe("true");
    await user.click(screen.getByText("Apple"));
    expect(setStateValue).not.toHaveBeenCalled();
  });

  it("applies layout via inline CSS variables", () => {
    const { container } = render(
      <Listview
        data={makeData({ height: 240, item_height: 36, width: 420 })}
        setStateValue={vi.fn()}
      />,
    );
    const root = container.querySelector(
      '[data-testid="stListview"]',
    ) as HTMLElement;
    expect(root.style.getPropertyValue("--listview-height")).toBe("240px");
    expect(root.style.getPropertyValue("--listview-item-height")).toBe("36px");
    expect(root.style.getPropertyValue("--listview-width")).toBe("420px");
  });

  it("omits the inline --listview-item-height var when item_height is null", () => {
    const { container } = render(
      <Listview
        data={makeData({ item_height: null })}
        setStateValue={vi.fn()}
      />,
    );
    const root = container.querySelector(
      '[data-testid="stListview"]',
    ) as HTMLElement;
    // No inline var: the listview.css default (--listview-item-height: auto on
    // the .listview root selector) wins so .listview-item min-height resolves to 'auto'.
    expect(root.style.getPropertyValue("--listview-item-height")).toBe("");
  });

  it("sets the --listview-content-font-size var when content_font_size is provided", () => {
    const { container } = render(
      <Listview
        data={makeData({ content_font_size: 13 })}
        setStateValue={vi.fn()}
      />,
    );
    const root = container.querySelector(
      '[data-testid="stListview"]',
    ) as HTMLElement;
    expect(root.style.getPropertyValue("--listview-content-font-size")).toBe(
      "13px",
    );
  });

  it("omits the --listview-content-font-size var when content_font_size is null", () => {
    const { container } = render(
      <Listview
        data={makeData({ content_font_size: null })}
        setStateValue={vi.fn()}
      />,
    );
    const root = container.querySelector(
      '[data-testid="stListview"]',
    ) as HTMLElement;
    // No inline var: listview.css falls back to calc(var(--st-base-font-size)*0.875).
    expect(root.style.getPropertyValue("--listview-content-font-size")).toBe(
      "",
    );
  });

  it("sets width to 100% when width is 'stretch'", () => {
    const { container } = render(
      <Listview
        data={makeData({ width: "stretch" })}
        setStateValue={vi.fn()}
      />,
    );
    const root = container.querySelector(
      '[data-testid="stListview"]',
    ) as HTMLElement;
    expect(root.style.getPropertyValue("--listview-width")).toBe("100%");
  });

  // The attribute is the whole interface between the container lookup and the
  // sheet's sidebar block, which un-swaps the two surface tokens Streamlit's
  // sidebar theme trades. It must be ABSENT (not "false") in the main body, so
  // the default rules keep applying there untouched.
  it("marks the root data-in-sidebar only when mounted in the sidebar", () => {
    const { container, rerender } = render(
      <Listview data={makeData()} setStateValue={vi.fn()} />,
    );
    const root = () =>
      container.querySelector('[data-testid="stListview"]') as HTMLElement;
    expect(root().hasAttribute("data-in-sidebar")).toBe(false);
    rerender(<Listview data={makeData()} setStateValue={vi.fn()} inSidebar />);
    expect(root().getAttribute("data-in-sidebar")).toBe("true");
  });

  it("adds the listview--no-grid class only when show_grid_lines is false", () => {
    const { container, rerender } = render(
      <Listview
        data={makeData({ show_grid_lines: true })}
        setStateValue={vi.fn()}
      />,
    );
    const root = () =>
      container.querySelector('[data-testid="stListview"]') as HTMLElement;
    expect(root().classList.contains("listview--no-grid")).toBe(false);
    rerender(
      <Listview
        data={makeData({ show_grid_lines: false })}
        setStateValue={vi.fn()}
      />,
    );
    expect(root().classList.contains("listview--no-grid")).toBe(true);
  });
});

// ── Task 9: search, collapse, new options, Escape, jump-to-default ──────────

describe("a double-click on a header", () => {
  // The first click toggles its group. That can move another header, a row or
  // the search field under the pointer, so the second click may hit any of them.
  function setup(overrides: Partial<ListviewData> = {}) {
    const setStateValue = vi.fn();
    const data = makeData({
      collapsible_groups: true,
      selection_mode: "multi",
      ...overrides,
    });
    const view = render(<Listview data={data} setStateValue={setStateValue} />);
    return { ...view, data, setStateValue };
  }
  /** A press and a click with the click count the browser gives both. */
  function click(target: Element, detail: number) {
    fireEvent.mouseDown(target, { detail });
    fireEvent.click(target, { detail });
  }
  function doubleClick(first: Element, second: Element = first) {
    click(first, 1);
    click(second, 2);
  }
  /** aria-expanded of every group, in the order they render. */
  const expanded = () =>
    screen
      .getAllByTestId("stListviewGroup")
      .map((h) =>
        h.closest('[role="treeitem"]')?.getAttribute("aria-expanded"),
      );

  it("closes every group, and another one opens them again", () => {
    setup();
    doubleClick(groupHeader("Fruit"));
    expect(expanded()).toEqual(["false", "false"]);
    doubleClick(groupHeader("Fruit"));
    expect(expanded()).toEqual(["true", "true"]);
  });

  it("gives the other groups the state of the clicked one", () => {
    setup({ collapsed_groups: ["Fruit"] });
    doubleClick(groupHeader("Fruit"));
    expect(expanded()).toEqual(["true", "true"]);
  });

  it("closes the block without a group too", () => {
    setup({
      items: [
        { id: "a", label: "Apple", group: "Fruit" },
        { id: "c", label: "Carrot", group: "Veg" },
        { id: "s", label: "Salt" },
      ],
    });
    doubleClick(groupHeader("Fruit"));
    expect(expanded()).toEqual(["false", "false", "false"]);
  });

  it("belongs to the first header when the second click hits another", () => {
    setup();
    doubleClick(groupHeader("Fruit"), groupHeader("Veg"));
    expect(expanded()).toEqual(["false", "false"]);
    expect(screen.getByRole("tree")).toHaveAttribute(
      "aria-activedescendant",
      groupItem("Fruit").id,
    );
  });

  it("selects no row when the second click hits one", () => {
    const { setStateValue } = setup();
    doubleClick(groupHeader("Fruit"), rowFor("Carrot"));
    expect(expanded()).toEqual(["false", "false"]);
    expect(setStateValue).not.toHaveBeenCalled();
  });

  it("closes every group when the second click hits the search field", () => {
    setup({ enable_search: true });
    doubleClick(groupHeader("Fruit"), screen.getByTestId("stListviewSearch"));
    expect(expanded()).toEqual(["false", "false"]);
  });

  it("suppresses the browser's default for every further press of a run", () => {
    // The default of the second press marks a word of the header and moves the
    // focus into a search field under the pointer; the third marks the line.
    setup();
    const header = groupHeader("Fruit");
    const kept = [1, 2, 3, 4, 1].map((detail) => {
      const notPrevented = fireEvent.mouseDown(header, { detail });
      fireEvent.click(header, { detail });
      return notPrevented;
    });
    expect(kept).toEqual([true, false, false, false, true]);
  });

  it("keeps the browser's default for a double-click on a row", () => {
    setup();
    click(groupHeader("Fruit"), 1);
    click(rowFor("Carrot"), 1);
    expect(fireEvent.mouseDown(rowFor("Carrot"), { detail: 2 })).toBe(true);
  });

  it("starts a new pair with the third click", () => {
    setup();
    const header = groupHeader("Fruit");
    doubleClick(header);
    click(header, 3);
    expect(expanded()).toEqual(["true", "false"]);
  });

  it.each([
    ["goes on", 4],
    ["stops at 3, as Chromium's own counter does", 3],
  ])(
    "opens every group with a fast fourth click when the count %s",
    (_name, detail) => {
      setup();
      const header = groupHeader("Fruit");
      doubleClick(header);
      click(header, 3);
      click(header, detail);
      expect(expanded()).toEqual(["true", "true"]);
    },
  );

  it("changes the groups that a search hides", () => {
    setup({ enable_search: true });
    const search = screen.getByTestId("stListviewSearch");
    fireEvent.change(search, { target: { value: "apple" } });
    expect(expanded()).toEqual(["true"]);
    doubleClick(groupHeader("Fruit"));
    fireEvent.change(search, { target: { value: "" } });
    expect(expanded()).toEqual(["false", "false"]);
  });

  it.each([
    ["two separate clicks", 1],
    ["two clicks without a count, as element.click() sends them", 0],
  ])("toggles one group twice for %s", (_name, detail) => {
    setup();
    click(groupHeader("Fruit"), detail);
    expect(expanded()).toEqual(["false", "true"]);
    click(groupHeader("Fruit"), detail);
    expect(expanded()).toEqual(["true", "true"]);
  });

  it("closes the remaining groups when a rerun removes the clicked one", () => {
    const veg = { id: "c", label: "Carrot", group: "Veg" };
    const fish = { id: "t", label: "Tuna", group: "Fish" };
    const { data, rerender, setStateValue } = setup({
      items: [{ id: "a", label: "Apple", group: "Fruit" }, veg, fish],
    });
    click(groupHeader("Fruit"), 1);
    rerender(
      <Listview
        data={{ ...data, items: [veg, fish] }}
        setStateValue={setStateValue}
      />,
    );
    click(groupHeader("Veg"), 2);
    expect(expanded()).toEqual(["false", "false"]);
  });

  describe("the place of the clicked header", () => {
    const { nextFrame, pending } = queueFrames();

    /** Double-clicks Veg's header, which shows at `headerTop` in the frame. */
    function clickVeg(headerTop: number) {
      const { container, unmount } = setup();
      const body = container.querySelector(".listview-body") as HTMLElement;
      body.getBoundingClientRect = () => ({ top: 0, height: 100 }) as DOMRect;
      const header = groupHeader("Veg");
      header.getBoundingClientRect = () =>
        ({ top: headerTop, height: 30 }) as DOMRect;
      /** Puts Veg's block `top` px into the content. */
      const place = (top: number) => {
        groupItem("Veg").getBoundingClientRect = () =>
          ({ top: top - body.scrollTop, height: 30 }) as DOMRect;
      };
      doubleClick(header);
      return { body, place, unmount };
    }

    it.each([
      ["stays", 40, 460],
      [
        "is the frame's top when the next group had pushed it half out",
        -10,
        500,
      ],
    ])("%s", (_name, headerTop, scrollTop) => {
      const { body, place } = clickVeg(headerTop);
      place(500);
      nextFrame();
      expect(body.scrollTop).toBe(scrollTop);
    });

    it("holds while the rows above it take their real height", () => {
      // A chunk the browser skipped has an estimated height. It takes its real
      // one a frame after the scroll brings it into view.
      const { body, place } = clickVeg(40);
      place(500);
      nextFrame();
      place(300);
      nextFrame();
      expect(body.scrollTop).toBe(260);
      for (let frame = 0; frame < 10; frame += 1) {
        nextFrame();
      }
      expect(pending()).toBe(0);
    });

    it("holds nothing once the list has unmounted", () => {
      const { place, unmount } = clickVeg(40);
      place(500);
      nextFrame();
      unmount();
      nextFrame();
      expect(pending()).toBe(0);
    });

    it("gives way to a later scroll", () => {
      const { body, place } = clickVeg(40);
      place(500);
      nextFrame();
      fireEvent.keyDown(screen.getByRole("tree"), { key: "Home" });
      body.scrollTop = 0;
      nextFrame();
      expect(body.scrollTop).toBe(0);
    });
  });
});

function baseData(overrides: Partial<ListviewData> = {}): ListviewData {
  return makeData({
    label: "L",
    items: [
      { id: "apple", label: "Apple", group: "Fruit" },
      { id: "banana", label: "Banana", group: "Fruit" },
      { id: "carrot", label: "Carrot", group: "Veg" },
    ],
    ...overrides,
  });
}

beforeEach(() => {
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    cb(0);
    return 0;
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("search", () => {
  it("renders no search field when enable_search=false", () => {
    render(<Listview data={baseData()} setStateValue={vi.fn()} />);
    expect(screen.queryByTestId("stListviewSearch")).toBeNull();
  });

  it("filters items as the user types", async () => {
    const user = userEvent.setup();
    render(
      <Listview
        data={baseData({ enable_search: true })}
        setStateValue={vi.fn()}
      />,
    );
    await user.type(screen.getByTestId("stListviewSearch"), "car");
    expect(screen.getByText("Carrot")).toBeInTheDocument();
    expect(screen.queryByText("Apple")).toBeNull();
  });

  it("pin_search renders the field in a non-scrolling header strip", () => {
    const { container } = render(
      <Listview
        data={baseData({ enable_search: true, pin_search: true })}
        setStateValue={vi.fn()}
      />,
    );
    const header = container.querySelector(".listview-header");
    expect(header).not.toBeNull();
    expect(
      header!.querySelector('[data-testid="stListviewSearch"]'),
    ).not.toBeNull();
  });

  it("in-flow search (pin_search=false) places the field inside the scroll body, not the header", () => {
    const { container } = render(
      <Listview
        data={baseData({ enable_search: true, pin_search: false })}
        setStateValue={vi.fn()}
      />,
    );
    expect(container.querySelector(".listview-header")).toBeNull();
    expect(
      container.querySelector(
        '.listview-body [data-testid="stListviewSearch"]',
      ),
    ).not.toBeNull();
  });

  it('pressing "/" in the listbox focuses the search field', () => {
    render(
      <Listview
        data={baseData({ enable_search: true })}
        setStateValue={vi.fn()}
      />,
    );
    const listbox = screen.getByRole("listbox");
    const search = screen.getByTestId("stListviewSearch");
    expect(document.activeElement).not.toBe(search);
    fireEvent.keyDown(listbox, { key: "/" });
    expect(document.activeElement).toBe(search);
  });

  describe("when a rerun turns enable_search off", () => {
    // A keyed instance keeps its UI state across a parameter change, the
    // query included. Applied while the field is gone, that query filtered
    // the list with nothing on screen to show it or to clear it.
    function searchThenDisable(overrides: Partial<ListviewData> = {}) {
      const setStateValue = vi.fn();
      const { rerender } = render(
        <Listview
          data={baseData({ enable_search: true, ...overrides })}
          setStateValue={setStateValue}
        />,
      );
      fireEvent.change(screen.getByTestId("stListviewSearch"), {
        target: { value: "Banana" },
      });
      expect(screen.getAllByRole("option")).toHaveLength(1);
      const rerun = (enableSearch: boolean) =>
        rerender(
          <Listview
            data={baseData({ enable_search: enableSearch, ...overrides })}
            setStateValue={setStateValue}
          />,
        );
      rerun(false);
      return { setStateValue, rerun };
    }

    it("shows every row and writes no state", () => {
      const { setStateValue } = searchThenDisable();
      expect(screen.queryByTestId("stListviewSearch")).toBeNull();
      expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
        "Apple",
        "Banana",
        "Carrot",
      ]);
      expect(setStateValue).not.toHaveBeenCalled();
    });

    it("selects every row with Select all", () => {
      const { setStateValue } = searchThenDisable({
        selection_mode: "multi",
        select_all: true,
      });
      fireEvent.click(screen.getByTestId("stListviewSelectAllToggle"));
      expect(setStateValue).toHaveBeenLastCalledWith("selection", [
        "apple",
        "banana",
        "carrot",
      ]);
    });

    it("lets Escape clear the selection instead of the hidden query", () => {
      const { setStateValue } = searchThenDisable({
        selection_mode: "multi",
        default_ids: ["apple"],
      });
      fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
      expect(setStateValue).toHaveBeenLastCalledWith("selection", []);
    });

    it("brings the query back with the field when search returns", () => {
      const { rerun } = searchThenDisable();
      rerun(true);
      expect(screen.getByTestId("stListviewSearch")).toHaveValue("Banana");
      expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
        "Banana",
      ]);
    });
  });
});

describe("collapsible groups", () => {
  it("collapsing a group hides its items but keeps the header", async () => {
    const user = userEvent.setup();
    render(
      <Listview
        data={baseData({ collapsible_groups: true })}
        setStateValue={vi.fn()}
      />,
    );
    await user.click(groupHeader("Fruit"));
    expect(screen.queryByText("Apple")).toBeNull();
    expect(groupItem("Fruit")).toHaveAttribute("aria-expanded", "false");
    // sibling group untouched
    expect(screen.getByText("Carrot")).toBeInTheDocument();
  });

  it("collapsed_groups seeds the initial collapsed state", () => {
    render(
      <Listview
        data={baseData({
          collapsible_groups: true,
          collapsed_groups: ["Fruit"],
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.queryByText("Apple")).toBeNull();
    expect(screen.getByText("Carrot")).toBeInTheDocument();
  });

  it("search overrides collapse: a matching item in a collapsed group still shows", async () => {
    const user = userEvent.setup();
    render(
      <Listview
        data={baseData({
          enable_search: true,
          collapsible_groups: true,
          collapsed_groups: "all",
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.queryByText("Apple")).toBeNull(); // collapsed initially
    await user.type(screen.getByTestId("stListviewSearch"), "apple");
    expect(screen.getByText("Apple")).toBeInTheDocument();
  });

  it("reports a closed group as closed while a search shows its rows", async () => {
    // aria-expanded follows the group's own state, as the chevron does, not
    // whether a search shows the rows: clearing the search hides them again.
    const user = userEvent.setup();
    render(
      <Listview
        data={baseData({
          enable_search: true,
          collapsible_groups: true,
          collapsed_groups: "all",
        })}
        setStateValue={vi.fn()}
      />,
    );
    await user.type(screen.getByTestId("stListviewSearch"), "apple");
    expect(screen.getByText("Apple")).toBeInTheDocument();
    expect(groupItem("Fruit").getAttribute("aria-expanded")).toBe("false");
    await user.clear(screen.getByTestId("stListviewSearch"));
    expect(screen.queryByText("Apple")).toBeNull();
  });
});

describe("collapsible groups make a tree", () => {
  // A listbox may own only options and groups of options, so a toggle inside
  // it is invalid ARIA (axe-core's aria-required-children). With
  // collapsible_groups the list is a WAI-ARIA tree instead: each group is a
  // treeitem that carries its name and aria-expanded, and its rows are
  // selectable treeitems one level down, in the group's role="group".
  const tree = () => screen.getByRole("tree");
  const active = () => tree().getAttribute("aria-activedescendant");
  const press = (key: string) => fireEvent.keyDown(tree(), { key });
  const groupsOf = (root: HTMLElement) =>
    Array.from(root.querySelectorAll<HTMLElement>('[aria-level="1"]'));

  it("renders the groups as treeitems that own their rows", () => {
    render(
      <Listview
        data={makeData({ collapsible_groups: true, selection_mode: "multi" })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(screen.queryByRole("option")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(tree()).toHaveAccessibleName("Pick one");
    expect(tree()).toHaveAttribute("aria-multiselectable", "true");
    const groups = groupsOf(tree());
    expect(
      groups.map((g) => [
        g.getAttribute("role"),
        g.getAttribute("aria-label"),
        g.getAttribute("aria-expanded"),
        g.getAttribute("aria-posinset"),
        g.getAttribute("aria-setsize"),
      ]),
    ).toEqual([
      ["treeitem", "Fruit", "true", "1", "2"],
      ["treeitem", "Veg", "true", "2", "2"],
    ]);
    const rowsOf = (g: HTMLElement) =>
      within(within(g).getByRole("group"))
        .getAllByRole("treeitem")
        .map((r) => [
          r.textContent,
          r.getAttribute("aria-level"),
          r.getAttribute("aria-posinset"),
          r.getAttribute("aria-setsize"),
        ]);
    expect(rowsOf(groups[0]!)).toEqual([
      ["Apple", "2", "1", "2"],
      ["Banana", "2", "2", "2"],
    ]);
    expect(rowsOf(groups[1]!)).toEqual([
      ["Carrot", "2", "1", "2"],
      ["Disabled", "2", "2", "2"],
    ]);
    // the visible header is hidden from the tree: the treeitem carries the name
    for (const header of screen.getAllByTestId("stListviewGroup")) {
      expect(header).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("keeps the listbox when collapsible_groups finds no group to collapse", () => {
    render(
      <Listview
        data={baseData({
          collapsible_groups: true,
          items: [
            { id: "x", label: "Loose" },
            { id: "y", label: "Free" },
          ],
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.queryByRole("tree")).toBeNull();
    expect(
      within(screen.getByRole("listbox"))
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Loose", "Free"]);
  });

  it("wraps each block's chunks in a rows element, a role=group only in the tree", () => {
    const { container, rerender } = render(
      <Listview data={makeData()} setStateValue={vi.fn()} />,
    );
    const wrappers = () =>
      Array.from(container.querySelectorAll(".listview-group-rows")).map((w) =>
        w.getAttribute("role"),
      );
    // in a listbox the block itself is the group
    expect(wrappers()).toEqual(["none", "none"]);
    rerender(
      <Listview
        data={makeData({ collapsible_groups: true })}
        setStateValue={vi.fn()}
      />,
    );
    expect(wrappers()).toEqual(["group", "group"]);
    for (const row of screen.getAllByTestId(/^stListviewOption-/)) {
      expect(row.parentElement).toHaveClass("listview-chunk");
      expect(row.parentElement?.parentElement).toHaveClass(
        "listview-group-rows",
      );
    }
  });

  it("gives every header its own DOM id, the block without a group's included", () => {
    // A group named "" and the block without a group must not share an id, or
    // aria-activedescendant would point at either.
    const { container } = render(
      <Listview
        data={baseData({
          collapsible_groups: true,
          items: [
            { id: "e", label: "Empty", group: "" },
            { id: "x", label: "Loose" },
          ],
        })}
        setStateValue={vi.fn()}
      />,
    );
    const ids = groupsOf(tree()).map((g) => g.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    press("ArrowDown"); // the header of ""
    press("ArrowDown"); // Empty
    press("ArrowDown"); // the header of the block without a group
    expect(container.querySelector(`[id="${active()}"]`)).toBe(
      groupItem("Other"),
    );
  });

  it("walks headers and rows with the arrow keys and opens and closes groups", () => {
    render(
      <Listview
        data={baseData({ collapsible_groups: true })}
        setStateValue={vi.fn()}
      />,
    );
    const fruit = groupItem("Fruit").id;
    press("ArrowDown");
    expect(active()).toBe(fruit);
    expect(groupHeader("Fruit")).toHaveClass("listview-group-header--focused");
    press("ArrowLeft"); // closes Fruit
    expect(groupItem("Fruit")).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Apple")).toBeNull();
    press("ArrowDown"); // Fruit shows no rows: the next node is Veg
    expect(active()).toBe(groupItem("Veg").id);
    expect(groupHeader("Fruit")).not.toHaveClass(
      "listview-group-header--focused",
    );
    press("ArrowUp");
    press("ArrowRight"); // opens Fruit; the focus stays on its header
    expect(groupItem("Fruit")).toHaveAttribute("aria-expanded", "true");
    expect(active()).toBe(fruit);
    press("ArrowRight"); // into its first row
    expect(active()).toBe("listview-opt-apple");
    expect(rowFor("Apple")).toHaveClass("listview-item--focused");
    press("ArrowLeft"); // back to the header
    expect(active()).toBe(fruit);
    press("Enter"); // Enter on a header opens or closes it
    expect(groupItem("Fruit")).toHaveAttribute("aria-expanded", "false");
    press(" ");
    expect(groupItem("Fruit")).toHaveAttribute("aria-expanded", "true");
  });

  it("selects the focused row with Enter", () => {
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({ collapsible_groups: true })}
        setStateValue={setStateValue}
      />,
    );
    press("ArrowDown");
    press("ArrowDown");
    press("Enter");
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["apple"]);
    expect(rowFor("Apple")).toHaveAttribute("aria-selected", "true");
  });

  it("Shift+ArrowLeft closes every group and Shift+ArrowRight opens them", () => {
    const setStateValue = vi.fn();
    render(
      <Listview
        data={makeData({ collapsible_groups: true })}
        setStateValue={setStateValue}
      />,
    );
    fireEvent.keyDown(tree(), { key: "ArrowLeft", shiftKey: true });
    expect(rowTexts()).toEqual([]);
    fireEvent.keyDown(tree(), { key: "ArrowRight", shiftKey: true });
    expect(rowTexts()).toEqual(["Apple", "Banana", "Carrot", "Disabled"]);
    expect(setStateValue).not.toHaveBeenCalled();
  });

  it("Shift+ArrowLeft leaves the focus on a row that a search shows", () => {
    render(
      <Listview
        data={baseData({ collapsible_groups: true, enable_search: true })}
        setStateValue={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByTestId("stListviewSearch"), {
      target: { value: "carrot" },
    });
    press("End");
    fireEvent.keyDown(tree(), { key: "ArrowLeft", shiftKey: true });
    expect(groupItem("Veg")).toHaveAttribute("aria-expanded", "false");
    expect(active()).toBe("listview-opt-carrot");
  });

  it("Shift and an arrow key do nothing in a disabled list", () => {
    render(
      <Listview
        data={makeData({
          collapsible_groups: true,
          collapsed_groups: ["Veg"],
          disabled: true,
        })}
        setStateValue={vi.fn()}
      />,
    );
    for (const key of ["ArrowLeft", "ArrowRight"]) {
      fireEvent.keyDown(tree(), { key, shiftKey: true });
      expect(rowTexts()).toEqual(["Apple", "Banana"]);
    }
  });

  it("Shift and an arrow key do nothing in a list without groups", () => {
    render(
      <Listview
        data={makeData({
          collapsible_groups: true,
          items: [{ id: "a", label: "Apple" }],
        })}
        setStateValue={vi.fn()}
      />,
    );
    for (const key of ["ArrowLeft", "ArrowRight"]) {
      fireEvent.keyDown(screen.getByRole("listbox"), { key, shiftKey: true });
      expect(rowTexts()).toEqual(["Apple"]);
    }
  });

  it("puts the keyboard focus on a header a click toggles", async () => {
    const user = userEvent.setup();
    render(
      <Listview
        data={baseData({ collapsible_groups: true })}
        setStateValue={vi.fn()}
      />,
    );
    await user.click(groupHeader("Veg"));
    expect(groupItem("Veg")).toHaveAttribute("aria-expanded", "false");
    expect(document.activeElement).toBe(tree());
    expect(active()).toBe(groupItem("Veg").id);
    // the arrows resume from the header
    press("ArrowUp");
    expect(active()).toBe("listview-opt-banana");
  });

  it("numbers rows within their group and groups among the groups", async () => {
    // A tree counts each level on its own: a row's place in its group, a
    // header's among the headers. Both count the unfiltered list, so neither a
    // collapse nor a search changes a number.
    const user = userEvent.setup();
    render(
      <Listview
        data={makeData({ collapsible_groups: true, enable_search: true })}
        setStateValue={vi.fn()}
      />,
    );
    const places = () =>
      screen
        .getAllByRole("treeitem")
        .map((t) => [
          t.getAttribute("aria-label") ?? t.textContent,
          t.getAttribute("aria-level"),
          t.getAttribute("aria-posinset"),
          t.getAttribute("aria-setsize"),
        ]);
    await user.click(groupHeader("Fruit"));
    expect(places()).toEqual([
      ["Fruit", "1", "1", "2"],
      ["Veg", "1", "2", "2"],
      ["Carrot", "2", "1", "2"],
      ["Disabled", "2", "2", "2"],
    ]);
    fireEvent.change(screen.getByTestId("stListviewSearch"), {
      target: { value: "dis" },
    });
    expect(places()).toEqual([
      ["Veg", "1", "2", "2"],
      ["Disabled", "2", "2", "2"],
    ]);
  });
});

describe("accept_new_options", () => {
  it("renders the entry row only when accept_new_options=true", () => {
    const { rerender } = render(
      <Listview data={baseData()} setStateValue={vi.fn()} />,
    );
    expect(screen.queryByTestId("stListviewNewOption")).toBeNull();
    rerender(
      <Listview
        data={baseData({ accept_new_options: true })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.getByTestId("stListviewNewOption")).toBeInTheDocument();
  });

  it("puts the add field in a footer after the scroll frame, not inside it", () => {
    // Inside the frame the add field read as the last row of the last group,
    // and it scrolled away with the rows.
    const { container } = render(
      <Listview
        data={baseData({ accept_new_options: true })}
        setStateValue={vi.fn()}
      />,
    );
    const footer = container.querySelector(".listview-footer") as HTMLElement;
    expect(
      within(footer).getByTestId("stListviewNewOption"),
    ).toBeInTheDocument();
    expect(
      within(footer).getByTestId("stListviewNewOptionHint"),
    ).toBeInTheDocument();
    expect(
      footer.previousElementSibling?.classList.contains("listview-body"),
    ).toBe(true);
    expect(
      container.querySelector(
        '.listview-body [data-testid="stListviewNewOption"]',
      ),
    ).toBeNull();
  });

  it("renders no footer without accept_new_options", () => {
    const { container } = render(
      <Listview data={baseData()} setStateValue={vi.fn()} />,
    );
    expect(container.querySelector(".listview-footer")).toBeNull();
  });

  it("disables the add field with the rest of a disabled widget", () => {
    // The footer sits outside the body; its field takes the widget's disabled
    // state, and the stylesheet fades the footer too.
    render(
      <Listview
        data={baseData({ accept_new_options: true, disabled: true })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.getByTestId("stListviewNewOption")).toBeDisabled();
  });

  it("adding a new option selects it, renders it as a row, and writes state", async () => {
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({ accept_new_options: true, selection_mode: "multi" })}
        setStateValue={setStateValue}
      />,
    );
    await user.type(screen.getByTestId("stListviewNewOption"), "Mango");
    await user.keyboard("{Enter}");
    expect(screen.getByText("Mango")).toBeInTheDocument();
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["Mango"]);
  });

  it("adding the same new option twice yields a single row (dedup)", async () => {
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({ accept_new_options: true, selection_mode: "multi" })}
        setStateValue={setStateValue}
      />,
    );
    const input = screen.getByTestId("stListviewNewOption");
    await user.type(input, "Mango");
    await user.keyboard("{Enter}");
    await user.type(input, "Mango");
    await user.keyboard("{Enter}");
    // remembered once, selected once — exactly one synthetic row
    expect(screen.getAllByText("Mango")).toHaveLength(1);
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["Mango"]);
  });

  it("typing an existing numeric id selects that option, not a duplicate string row", async () => {
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({
          items: [
            { id: 1, label: "One" },
            { id: 2, label: "Two" },
          ],
          accept_new_options: true,
          selection_mode: "multi",
        })}
        setStateValue={setStateValue}
      />,
    );
    await user.type(screen.getByTestId("stListviewNewOption"), "1");
    await user.keyboard("{Enter}");
    // selects the existing numeric option (id 1), NOT a new string "1"
    expect(setStateValue).toHaveBeenLastCalledWith("selection", [1]);
    // no duplicate row was added
    expect(screen.getAllByRole("option")).toHaveLength(2);
  });

  it("typing the string form of a numeric synthetic id resolves to it, not a duplicate row", async () => {
    // A numeric default not in options seeds a synthetic row {id: 7, label "7"}.
    // Typing "7" must resolve to that existing id (number 7) rather than create a
    // second {id: "7"} row — which would collide on the React key and the DOM id
    // (both String(7) === "7").
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({
          items: [{ id: 1, label: "One" }],
          accept_new_options: true,
          selection_mode: "multi",
          default_ids: [7],
        })}
        setStateValue={setStateValue}
      />,
    );
    expect(screen.getByText("7")).toBeInTheDocument(); // synthetic numeric row
    await user.type(screen.getByTestId("stListviewNewOption"), "7");
    await user.keyboard("{Enter}");
    expect(screen.getAllByText("7")).toHaveLength(1); // no duplicate
    const sevenRows = screen
      .getAllByRole("option")
      .filter((o) => o.textContent === "7");
    expect(sevenRows).toHaveLength(1);
  });

  it("seeds a typed value carried in state_selection as a persistent added row", async () => {
    // Before a remount, the typed value lived in addedItems (frontend state
    // that the remount destroys). It comes back through state_selection, and
    // must re-seed addedItems — not just render while selected — so
    // deselecting it after the remount keeps the row, exactly as it would have
    // without the remount.
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({
          accept_new_options: true,
          selection_mode: "multi",
          default_ids: [],
          state_selection: ["Mango"],
        })}
        setStateValue={setStateValue}
      />,
    );
    const mango = screen.getByText("Mango").closest('[role="option"]')!;
    expect(mango.getAttribute("aria-selected")).toBe("true");
    expect(setStateValue).not.toHaveBeenCalled();
    await user.click(screen.getByText("Mango"));
    expect(setStateValue).toHaveBeenLastCalledWith("selection", []);
    // Deselected, but still in the list as a re-selectable row.
    expect(screen.getByText("Mango")).toBeInTheDocument();
  });

  it("seeds no synthetic row for a default that spells a known option's id differently", () => {
    // Python now ships a matched default in the option's own spelling, but the
    // seed can still arrive as "7" against the numeric option id 7 — a persisted
    // state_selection typed under accept_new_options before the caller promoted
    // the value into `options` as an int. That is ONE row, so the seeded
    // added-options list must recognise it by row identity: seeding it as
    // unknown would carry a phantom {id: "7"} entry alongside the real option.
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({
          items: [{ id: 7, label: "Seven" }],
          accept_new_options: true,
          selection_mode: "multi",
          default_ids: ["7"],
        })}
        setStateValue={setStateValue}
      />,
    );
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(screen.getByText("Seven")).toBeInTheDocument();
    // Reconciliation canonicalises the seeded "7" onto the option's id and
    // commits it, so what listview() returns is the option, not a bare string.
    expect(setStateValue).toHaveBeenLastCalledWith("selection", [7]);
  });

  it("drops a stale string-id added option once it is promoted into options with a numeric id", async () => {
    // The user adds "5" (string), then the caller promotes it into options with a
    // NUMERIC id 5. String(id) is the row-identity model, so only ONE "5" row must
    // show — not the stale string-id added row beside the numeric option's row.
    const user = userEvent.setup();
    const { rerender } = render(
      <Listview
        data={baseData({
          items: [{ id: "x", label: "X" }],
          accept_new_options: true,
          selection_mode: "multi",
        })}
        setStateValue={vi.fn()}
      />,
    );
    await user.type(screen.getByTestId("stListviewNewOption"), "5");
    await user.keyboard("{Enter}");
    expect(screen.getAllByText("5")).toHaveLength(1);
    rerender(
      <Listview
        data={baseData({
          items: [
            { id: "x", label: "X" },
            { id: 5, label: "5" },
          ],
          accept_new_options: true,
          selection_mode: "multi",
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.getAllByText("5")).toHaveLength(1); // no stale duplicate
  });

  it("typing an existing option's VISIBLE label selects that option instead of duplicating it", async () => {
    // The user only ever sees labels: Python applies format_func / label
    // server-side, so an option {"id": "apple", "label": "Apple"} shows no trace
    // of its id. Matching the typed text against ids alone produced two rows both
    // reading "Apple" and committed the bare string "Apple" beside the option
    // object for the same visible entry.
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({
          items: [
            { id: "apple", label: "Apple" },
            { id: "banana", label: "Banana" },
          ],
          accept_new_options: true,
          selection_mode: "multi",
        })}
        setStateValue={setStateValue}
      />,
    );
    await user.type(screen.getByTestId("stListviewNewOption"), "Apple");
    await user.keyboard("{Enter}");
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["apple"]);
    expect(screen.getAllByText("Apple")).toHaveLength(1); // no twin row
    expect(screen.getAllByRole("option")).toHaveLength(2);
  });

  it("matches a typed value against labels with the search fold (case + ß)", async () => {
    // Same fold as the search filter, so anything the user could FIND by typing it
    // into the search box also counts as "already in the list".
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({
          items: [
            { id: 1, label: "Bahnhofstraße" },
            { id: 2, label: "Apple" },
          ],
          accept_new_options: true,
          selection_mode: "multi",
        })}
        setStateValue={setStateValue}
      />,
    );
    const input = screen.getByTestId("stListviewNewOption");
    await user.type(input, "BAHNHOFSTRASSE");
    await user.keyboard("{Enter}");
    expect(setStateValue).toHaveBeenLastCalledWith("selection", [1]);
    await user.type(input, "apple");
    await user.keyboard("{Enter}");
    expect(setStateValue).toHaveBeenLastCalledWith("selection", [1, 2]);
    expect(screen.getAllByRole("option")).toHaveLength(2); // still no new rows
  });

  it("falls back to a folded match on the id when the label differs", async () => {
    // Plain (non-dict) options have id === label, but a dict option or a
    // format_func can give a row a label that no longer contains its id. A typed
    // value that spells the id still belongs to that row.
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({
          items: [{ id: "Apple", label: "Granny Smith" }],
          accept_new_options: true,
          selection_mode: "multi",
        })}
        setStateValue={setStateValue}
      />,
    );
    await user.type(screen.getByTestId("stListviewNewOption"), "apple");
    await user.keyboard("{Enter}");
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["Apple"]);
    expect(screen.getAllByRole("option")).toHaveLength(1); // no second row
  });

  it("a visible-label match on a later row beats an id match on an earlier one", async () => {
    // Labels are the only thing the user can see, so ALL labels are scanned
    // before any id (two passes, not one combined test per row). A single pass
    // let the first row's hidden id "berlin" shadow the second row's visible
    // label "Berlin" — typing exactly what a row says selected a different row.
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({
          items: [
            { id: "berlin", label: "München" },
            { id: "muenchen", label: "Berlin" },
          ],
          accept_new_options: true,
          selection_mode: "multi",
        })}
        setStateValue={setStateValue}
      />,
    );
    await user.type(screen.getByTestId("stListviewNewOption"), "BERLIN");
    await user.keyboard("{Enter}");
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["muenchen"]);
    expect(screen.getAllByRole("option")).toHaveLength(2); // no new row
  });

  it("an exact id match beats another row's visible label", async () => {
    // The first pass compares the text with each row's id exactly, before any
    // label: "Paris" selects the row whose id it is, which reads "Berlin",
    // although the other row reads "Paris". The README shows this example.
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({
          items: [
            { id: "Paris", label: "Berlin" },
            { id: "other", label: "Paris" },
          ],
          accept_new_options: true,
          selection_mode: "multi",
        })}
        setStateValue={setStateValue}
      />,
    );
    await user.type(screen.getByTestId("stListviewNewOption"), "Paris");
    await user.keyboard("{Enter}");
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["Paris"]);
    expect(screen.getAllByRole("option")).toHaveLength(2); // no new row
  });

  describe("two rows that match the typed text", () => {
    // The block without a group renders last wherever its rows stand in the
    // options, so the order on screen differs from the order of `options`.
    // The add takes the first match on screen, the row the user sees first.
    async function addTo(items: ListviewItem[], typed: string) {
      const user = userEvent.setup();
      const setStateValue = vi.fn();
      render(
        <Listview
          data={baseData({
            items,
            accept_new_options: true,
            selection_mode: "multi",
          })}
          setStateValue={setStateValue}
        />,
      );
      await user.type(screen.getByTestId("stListviewNewOption"), typed);
      await user.keyboard("{Enter}");
      return setStateValue;
    }

    it("selects the first of two equal labels on screen", async () => {
      const setStateValue = await addTo(
        [
          { id: "loose", label: "Match" },
          { id: "grouped", label: "Match", group: "G" },
        ],
        "match",
      );
      expect(
        screen
          .getAllByTestId(/^stListviewOption-/)
          .map((row) => row.getAttribute("data-testid")),
      ).toEqual(["stListviewOption-grouped", "stListviewOption-loose"]);
      expect(setStateValue).toHaveBeenLastCalledWith("selection", ["grouped"]);
    });

    it("selects the first of two ids that fold alike on screen", async () => {
      const setStateValue = await addTo(
        [
          { id: "MATCH", label: "Upper" },
          { id: "match", label: "Lower", group: "G" },
        ],
        "Match",
      );
      expect(rowTexts()).toEqual(["Lower", "Upper"]);
      expect(setStateValue).toHaveBeenLastCalledWith("selection", ["match"]);
    });
  });

  it("still adds a value that only PARTIALLY matches an existing label", async () => {
    // Resolution is by whole (folded) label, not by substring — "App" is a new
    // option even though "Apple" contains it.
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({
          items: [{ id: "apple", label: "Apple" }],
          accept_new_options: true,
          selection_mode: "multi",
        })}
        setStateValue={setStateValue}
      />,
    );
    await user.type(screen.getByTestId("stListviewNewOption"), "App");
    await user.keyboard("{Enter}");
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["App"]);
    expect(screen.getAllByRole("option")).toHaveLength(2);
  });

  it("at the cap, adding a new option neither selects it nor leaves a phantom row", async () => {
    // multi mode at max_selections: selection.add() is a no-op, so the typed
    // value must NOT be persisted as an unselected/muted row the user can't
    // remove and never actually selected.
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({
          accept_new_options: true,
          selection_mode: "multi",
          max_selections: 1,
          default_ids: ["apple"], // already at the cap
        })}
        setStateValue={setStateValue}
      />,
    );
    setStateValue.mockClear();
    await user.type(screen.getByTestId("stListviewNewOption"), "Mango");
    await user.keyboard("{Enter}");
    expect(screen.queryByText("Mango")).toBeNull(); // no phantom row
    expect(setStateValue).not.toHaveBeenCalled(); // no selection change
  });

  describe("an add that selects nothing keeps the text and says why", () => {
    // Refused like a value the int options reject: the field keeps the text
    // and the hint below it explains. Cleared without a word, the text was
    // simply gone. The cap message is st.multiselect's; Python builds it, so a
    // cap of 1 takes the sentence that _texts.payload_texts ships for it.
    const CAP_ONE =
      "You can only select up to 1 option. Remove an option first.";
    const CAP_ONE_TEXTS = { ...ENGLISH_TEXTS, max_selections_hint: CAP_ONE };

    function renderAdd(overrides: Partial<ListviewData>) {
      const setStateValue = vi.fn();
      render(
        <Listview
          data={baseData({
            accept_new_options: true,
            selection_mode: "multi",
            ...overrides,
          })}
          setStateValue={setStateValue}
        />,
      );
      setStateValue.mockClear();
      const input = screen.getByTestId("stListviewNewOption");
      const add = (value: string) => {
        fireEvent.change(input, { target: { value } });
        fireEvent.keyDown(input, { key: "Enter" });
      };
      return { setStateValue, input, add };
    }

    it("refuses a new entry at the cap", () => {
      const { setStateValue, input, add } = renderAdd({
        max_selections: 1,
        texts: CAP_ONE_TEXTS,
        default_ids: ["apple"],
      });
      add("Mango");
      expect(input).toHaveValue("Mango");
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(screen.getByTestId("stListviewNewOptionHint")).toHaveTextContent(
        CAP_ONE,
      );
      expect(screen.queryByText("Mango")).toBeNull();
      expect(setStateValue).not.toHaveBeenCalled();
    });

    it("shows the cap hint as Python ships it", () => {
      const { add } = renderAdd({
        max_selections: 2,
        default_ids: ["apple", "banana"],
      });
      add("Mango");
      expect(screen.getByTestId("stListviewNewOptionHint")).toHaveTextContent(
        ENGLISH_TEXTS.max_selections_hint,
      );
    });

    it("refuses an unselected row's label at the cap", () => {
      const { setStateValue, input, add } = renderAdd({
        max_selections: 1,
        texts: CAP_ONE_TEXTS,
        default_ids: ["apple"],
      });
      add("banana");
      expect(input).toHaveValue("banana");
      expect(screen.getByTestId("stListviewNewOptionHint")).toHaveTextContent(
        CAP_ONE,
      );
      expect(
        screen.getByText("Banana").closest('[role="option"]'),
      ).toHaveAttribute("aria-selected", "false");
      expect(setStateValue).not.toHaveBeenCalled();
    });

    it("takes a selected row's label at the cap without a word", () => {
      const { setStateValue, input, add } = renderAdd({
        max_selections: 1,
        texts: CAP_ONE_TEXTS,
        default_ids: ["apple"],
      });
      add("apple");
      expect(input).toHaveValue("");
      expect(
        screen.getByTestId("stListviewNewOptionHint"),
      ).toBeEmptyDOMElement();
      expect(setStateValue).not.toHaveBeenCalled();
    });

    it("refuses a disabled row's label", () => {
      const { setStateValue, input, add } = renderAdd({
        items: [
          { id: "apple", label: "Apple" },
          { id: "kiwi", label: "Kiwi", disabled: true },
        ],
      });
      add("Kiwi");
      expect(input).toHaveValue("Kiwi");
      expect(screen.getByTestId("stListviewNewOptionHint")).toHaveTextContent(
        "That option is disabled",
      );
      expect(setStateValue).not.toHaveBeenCalled();
    });

    it("takes a disabled row's label when the row is already selected", () => {
      const { input, add } = renderAdd({
        items: [
          { id: "apple", label: "Apple" },
          { id: "kiwi", label: "Kiwi", disabled: true },
        ],
        default_ids: ["kiwi"],
      });
      add("Kiwi");
      expect(input).toHaveValue("");
      expect(
        screen.getByTestId("stListviewNewOptionHint"),
      ).toBeEmptyDOMElement();
    });
  });

  it("keeps an added option as a re-selectable row after another option is picked (single mode)", async () => {
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({ accept_new_options: true, selection_mode: "single" })}
        setStateValue={setStateValue}
      />,
    );
    // Add a new option: in single mode it becomes the sole selection and a row.
    await user.type(screen.getByTestId("stListviewNewOption"), "Mango");
    await user.keyboard("{Enter}");
    expect(screen.getByText("Mango")).toBeInTheDocument();

    // Picking a different existing option replaces the selection ...
    await user.click(screen.getByText("Apple"));
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["apple"]);

    // ... but the added option must STAY in the list, unselected and re-selectable.
    const mango = screen.getByText("Mango").closest('[role="option"]')!;
    expect(mango).toBeInTheDocument();
    expect(mango.getAttribute("aria-selected")).toBe("false");
    await user.click(screen.getByText("Mango"));
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["Mango"]);
  });

  it("swaps the synthetic block when an equal-sized rebuild spells different rows", async () => {
    // Branch partner of the identity test (Listview.identity.test.tsx): the
    // synthetic-rows memo keeps the previous ARRAY when a rebuild is
    // element-wise identical, so a rebuild of the SAME SIZE naming different
    // rows must not be mistaken for one — the new rows have to render.
    const user = userEvent.setup();
    const items = [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
      { id: "c", label: "C" },
    ];
    const rows = () => screen.getAllByRole("option").map((o) => o.textContent);
    const { rerender } = render(
      <Listview
        data={baseData({
          items,
          accept_new_options: true,
          selection_mode: "multi",
        })}
        setStateValue={vi.fn()}
      />,
    );
    await user.click(screen.getByText("B"));
    await user.click(screen.getByText("C"));
    // Drop b from options: the selected "b" survives as ONE synthetic row
    // (labelled by its idKey, hence lowercase).
    rerender(
      <Listview
        data={baseData({
          items: [items[0]!, items[2]!],
          accept_new_options: true,
          selection_mode: "multi",
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(rows()).toEqual(["A", "C", "b"]);
    // Restore b, drop c: still one synthetic row, but a DIFFERENT one.
    rerender(
      <Listview
        data={baseData({
          items: [items[0]!, items[1]!],
          accept_new_options: true,
          selection_mode: "multi",
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(rows()).toEqual(["A", "B", "c"]);
  });

  it.each([{ kind: "dict" as const }, { kind: "str" as const }])(
    "with new_option_kind $kind, any text is a new entry",
    async ({ kind }) => {
      const user = userEvent.setup();
      const setStateValue = vi.fn();
      render(
        <Listview
          data={baseData({
            accept_new_options: true,
            new_option_kind: kind,
            selection_mode: "multi",
          })}
          setStateValue={setStateValue}
        />,
      );
      await user.type(screen.getByTestId("stListviewNewOption"), "abc");
      await user.keyboard("{Enter}");
      expect(setStateValue).toHaveBeenLastCalledWith("selection", ["abc"]);
      expect(
        screen.getByTestId("stListviewNewOptionHint"),
      ).toBeEmptyDOMElement();
    },
  );

  it("a payload without new_option_kind accepts any text, as before", async () => {
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    const data = baseData({
      accept_new_options: true,
      selection_mode: "multi",
    });
    delete (data as Partial<ListviewData>).new_option_kind;
    render(<Listview data={data} setStateValue={setStateValue} />);
    await user.type(screen.getByTestId("stListviewNewOption"), "abc");
    await user.keyboard("{Enter}");
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["abc"]);
  });

  describe("with int options", () => {
    // Anchored: toHaveTextContent with a string only checks a substring.
    const HINT = /^Enter a whole number$/;
    const intData = (overrides: Partial<ListviewData> = {}) =>
      baseData({
        items: [
          { id: 1, label: "1" },
          { id: 2, label: "2" },
        ],
        accept_new_options: true,
        new_option_kind: "int",
        selection_mode: "multi",
        ...overrides,
      });

    it("adds a new whole number as a number, so Python returns an int", async () => {
      const user = userEvent.setup();
      const setStateValue = vi.fn();
      render(<Listview data={intData()} setStateValue={setStateValue} />);
      await user.type(screen.getByTestId("stListviewNewOption"), "42");
      await user.keyboard("{Enter}");
      expect(setStateValue).toHaveBeenLastCalledWith("selection", [42]);
      expect(screen.getByTestId("stListviewOption-42")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      expect(
        screen.getByTestId("stListviewNewOptionHint"),
      ).toBeEmptyDOMElement();
    });

    it("adds a negative whole number as a number too", async () => {
      const user = userEvent.setup();
      const setStateValue = vi.fn();
      render(<Listview data={intData()} setStateValue={setStateValue} />);
      await user.type(screen.getByTestId("stListviewNewOption"), "-5");
      await user.keyboard("{Enter}");
      expect(setStateValue).toHaveBeenLastCalledWith("selection", [-5]);
      expect(screen.getByTestId("stListviewOption--5")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      expect(
        screen.getByTestId("stListviewNewOptionHint"),
      ).toBeEmptyDOMElement();
    });

    it("refuses text that is not a whole number, keeps it, and shows the hint", async () => {
      const user = userEvent.setup();
      const setStateValue = vi.fn();
      render(<Listview data={intData()} setStateValue={setStateValue} />);
      const input = screen.getByTestId("stListviewNewOption");
      await user.type(input, "abc");
      await user.keyboard("{Enter}");
      expect(setStateValue).not.toHaveBeenCalled();
      expect(screen.getAllByRole("option")).toHaveLength(2); // no row added
      expect(input).toHaveValue("abc");
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(screen.getByTestId("stListviewNewOptionHint")).toHaveTextContent(
        HINT,
      );
    });

    it("still selects an existing row by its visible label", async () => {
      // format_func can label int options with names. Resolving against the rows
      // runs before the whole-number rule, so typing a name still works.
      const user = userEvent.setup();
      const setStateValue = vi.fn();
      render(
        <Listview
          data={intData({
            items: [
              { id: 1, label: "Apple" },
              { id: 2, label: "Banana" },
            ],
          })}
          setStateValue={setStateValue}
        />,
      );
      await user.type(screen.getByTestId("stListviewNewOption"), "apple");
      await user.keyboard("{Enter}");
      expect(setStateValue).toHaveBeenLastCalledWith("selection", [1]);
      expect(
        screen.getByTestId("stListviewNewOptionHint"),
      ).toBeEmptyDOMElement();
    });

    it("explains a refused value even at the cap", async () => {
      const user = userEvent.setup();
      const setStateValue = vi.fn();
      render(
        <Listview
          data={intData({ max_selections: 1, default_ids: [1] })}
          setStateValue={setStateValue}
        />,
      );
      setStateValue.mockClear();
      await user.type(screen.getByTestId("stListviewNewOption"), "abc");
      await user.keyboard("{Enter}");
      expect(setStateValue).not.toHaveBeenCalled();
      expect(screen.getByTestId("stListviewNewOptionHint")).toHaveTextContent(
        HINT,
      );
    });

    it("shows the hint in the footer and leaves the list where it is", async () => {
      // The hint sits in the footer below the scroll frame, always in view, so a
      // refusal moves neither the list nor the page.
      const user = userEvent.setup();
      const intoView = vi.spyOn(Element.prototype, "scrollIntoView");
      const { container } = render(
        <Listview data={intData()} setStateValue={vi.fn()} />,
      );
      const body = container.querySelector(".listview-body") as HTMLElement;
      body.scrollTop = 7;
      await user.type(screen.getByTestId("stListviewNewOption"), "abc");
      await user.keyboard("{Enter}");
      const footer = container.querySelector(".listview-footer") as HTMLElement;
      expect(
        within(footer).getByTestId("stListviewNewOptionHint"),
      ).toHaveTextContent(HINT);
      expect(body.scrollTop).toBe(7);
      expect(intoView).not.toHaveBeenCalled();
      intoView.mockRestore();
    });

    it("trims a pasted value and adds it without a hint", async () => {
      // The pasted value is trimmed before it is checked and added.
      const user = userEvent.setup();
      const setStateValue = vi.fn();
      render(<Listview data={intData()} setStateValue={setStateValue} />);
      await user.type(screen.getByTestId("stListviewNewOption"), "  42  ");
      await user.keyboard("{Enter}");
      expect(setStateValue).toHaveBeenLastCalledWith("selection", [42]);
      expect(
        screen.getByTestId("stListviewNewOptionHint"),
      ).toBeEmptyDOMElement();
    });

    it("clears the hint once the text changes, then adds the corrected number", async () => {
      // The hint belongs to the typed text and goes when the text changes.
      const user = userEvent.setup();
      const setStateValue = vi.fn();
      render(<Listview data={intData()} setStateValue={setStateValue} />);
      const input = screen.getByTestId("stListviewNewOption");
      await user.type(input, "007");
      await user.keyboard("{Enter}");
      expect(screen.getByTestId("stListviewNewOptionHint")).toHaveTextContent(
        HINT,
      );
      await user.clear(input);
      expect(
        screen.getByTestId("stListviewNewOptionHint"),
      ).toBeEmptyDOMElement();
      expect(input).not.toHaveAttribute("aria-invalid");
      await user.type(input, "7");
      await user.keyboard("{Enter}");
      expect(setStateValue).toHaveBeenLastCalledWith("selection", [7]);
    });
  });
});

describe("texts", () => {
  const GERMAN: ListviewTexts = {
    add_option: "Option hinzufügen",
    remove_option: "Entfernen (Entf-Taste)",
    select_all: "Alles auswählen",
    deselect_all: "Auswahl aufheben",
    whole_number_hint: "Nur ganze Zahlen eingeben",
    disabled_option_hint: "Diese Option steht nicht zur Wahl",
    max_selections_hint: "Höchstens 2 auswählbar. Zuerst eine Option abwählen.",
  };
  const germanData = (overrides: Partial<ListviewData> = {}) =>
    baseData({
      selection_mode: "multi",
      select_all: true,
      accept_new_options: true,
      texts: GERMAN,
      ...overrides,
    });

  it("shows the toggle's two texts", () => {
    render(<Listview data={germanData()} setStateValue={vi.fn()} />);
    const toggle = screen.getByTestId("stListviewSelectAllToggle");
    expect(toggle).toHaveTextContent(GERMAN.select_all);
    fireEvent.click(toggle);
    expect(toggle).toHaveTextContent(GERMAN.deselect_all);
  });

  it("names the add field", () => {
    render(<Listview data={germanData()} setStateValue={vi.fn()} />);
    expect(screen.getByRole("textbox", { name: GERMAN.add_option })).toBe(
      screen.getByTestId("stListviewNewOption"),
    );
  });

  it.each<[keyof ListviewTexts, string, Partial<ListviewData>]>([
    ["whole_number_hint", "abc", { new_option_kind: "int" }],
    [
      "disabled_option_hint",
      "Kiwi",
      { items: [{ id: "kiwi", label: "Kiwi", disabled: true }] },
    ],
    [
      "max_selections_hint",
      "Mango",
      { max_selections: 2, default_ids: ["apple", "banana"] },
    ],
  ])("shows %s when the field refuses %s", (key, value, overrides) => {
    render(<Listview data={germanData(overrides)} setStateValue={vi.fn()} />);
    const input = screen.getByTestId("stListviewNewOption");
    fireEvent.change(input, { target: { value } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByTestId("stListviewNewOptionHint").textContent).toBe(
      GERMAN[key],
    );
  });

  it("shows Markdown and HTML in a text as typed", () => {
    const raw = "**Neu** <b>x</b>";
    const texts = { ...GERMAN, add_option: raw, select_all: raw };
    render(<Listview data={germanData({ texts })} setStateValue={vi.fn()} />);
    expect(screen.getByTestId("stListviewNewOption")).toHaveAttribute(
      "placeholder",
      raw,
    );
    expect(screen.getByTestId("stListviewSelectAllToggle").textContent).toBe(
      raw,
    );
  });

  it("keeps the selection when the texts change", () => {
    // An app that lets its users switch the language reruns with other texts.
    // The selection stays, and no write-back runs on_change.
    const setStateValue = vi.fn();
    const apple = () => screen.getByText("Apple").closest('[role="option"]');
    const { rerender } = render(
      <Listview
        data={germanData({ texts: ENGLISH_TEXTS })}
        setStateValue={setStateValue}
      />,
    );
    fireEvent.click(apple()!);
    rerender(<Listview data={germanData()} setStateValue={setStateValue} />);
    expect(screen.getByTestId("stListviewSelectAllToggle")).toHaveTextContent(
      GERMAN.select_all,
    );
    expect(apple()).toHaveAttribute("aria-selected", "true");
    expect(setStateValue).toHaveBeenCalledTimes(1);
    expect(setStateValue).toHaveBeenCalledWith("selection", ["apple"]);
  });
});

describe("Escape", () => {
  it("clears the query first, then the selection", async () => {
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({ enable_search: true, default_ids: ["apple"] })}
        setStateValue={setStateValue}
      />,
    );
    const search = screen.getByTestId("stListviewSearch");
    await user.type(search, "car");
    // first Escape clears the query (selection untouched)
    fireEvent.keyDown(search, { key: "Escape" });
    expect((search as HTMLInputElement).value).toBe("");
    expect(setStateValue).not.toHaveBeenCalled();
    // focus the listbox and Escape again → clears selection
    const listbox = screen.getByRole("listbox");
    fireEvent.keyDown(listbox, { key: "Escape" });
    expect(setStateValue).toHaveBeenLastCalledWith("selection", []);
  });

  it("clears a whitespace-only query before touching the selection", async () => {
    // Regression: the branch keyed off `isFiltering`, which folds (trims) the
    // query — so a box holding only spaces counted as "not filtering", and
    // Escape wiped the selection (a state write + on_change) while the spaces
    // and the × clear button stayed visible. Escape must agree with the box.
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    render(
      <Listview
        data={baseData({ enable_search: true, default_ids: ["apple"] })}
        setStateValue={setStateValue}
      />,
    );
    const search = screen.getByTestId("stListviewSearch") as HTMLInputElement;
    await user.type(search, "   ");
    expect(
      screen.getByRole("button", { name: "Clear search" }),
    ).toBeInTheDocument();
    fireEvent.keyDown(search, { key: "Escape" });
    expect(search.value).toBe("");
    expect(setStateValue).not.toHaveBeenCalled();
    // The box is empty now, so the next Escape is for the selection.
    fireEvent.keyDown(search, { key: "Escape" });
    expect(setStateValue).toHaveBeenLastCalledWith("selection", []);
  });
});

/**
 * Give the scroll frame and one row a fake geometry, since jsdom does no layout:
 * the frame sits at viewport y=0 and is `frame` px tall; the row sits `top` px
 * below the frame's top edge (i.e. in unscrolled content coordinates) and is
 * `height` px tall. `scrollTop` is made a real read/write property so the
 * container's scroll math is observable. `header` is the height of the row's
 * sticky group header, when the row has one (jsdom otherwise reports 0).
 */
function stubGeometry(
  body: HTMLElement,
  row: HTMLElement,
  { frame = 100, top = 0, height = 20, scrollTop = 0, header = 0 } = {},
): void {
  Object.defineProperty(body, "clientHeight", {
    value: frame,
    configurable: true,
  });
  // listview.css makes the body a scroll container, and scrollToId waits until
  // it is one; jsdom applies no stylesheet (vitest's css: false).
  body.style.overflowY = "auto";
  body.scrollTop = scrollTop; // jsdom stores the assignment
  body.getBoundingClientRect = () => ({ top: 0, height: frame }) as DOMRect;
  row.getBoundingClientRect = () =>
    ({ top: top - body.scrollTop, height }) as DOMRect;
  // The row's parent is its render chunk; the header sits on the group block.
  const headerEl = row
    .closest(".listview-group")
    ?.querySelector(".listview-group-header");
  if (headerEl) {
    headerEl.getBoundingClientRect = () =>
      ({ top: 0, height: header }) as DOMRect;
  }
}

function rowFor(label: string): HTMLElement {
  return screen
    .getByText(label)
    .closest('[data-testid^="stListviewOption-"]') as HTMLElement;
}

/** The labels of the rendered rows, options or treeitems, in DOM order. */
function rowTexts(): (string | null)[] {
  return screen
    .queryAllByTestId(/^stListviewOption-/)
    .map((row) => row.textContent);
}

/** The clickable header of a group, found by the name it shows. */
function groupHeader(name: string): HTMLElement {
  const header = screen
    .getAllByTestId("stListviewGroup")
    .find(
      (h) =>
        h.querySelector(".listview-group-header__name")?.textContent === name,
    );
  expect(header).toBeDefined();
  return header as HTMLElement;
}

/**
 * A group's treeitem in the tree that collapsible_groups makes of the list: it
 * carries the group name and aria-expanded.
 */
function groupItem(name: string): HTMLElement {
  return screen.getByRole("treeitem", { name });
}

/**
 * Hold requestAnimationFrame callbacks until the test runs the next frame, for
 * the tests that step through scrollToId's waits. `settle` runs the frames for
 * which a scroll repeats, and fails when callbacks remain after them. Call it
 * inside a describe: it installs the queue before each test there.
 */
function queueFrames(): {
  nextFrame: () => void;
  pending: () => number;
  settle: () => void;
} {
  let frames: FrameRequestCallback[] = [];
  beforeEach(() => {
    frames = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
  });
  const nextFrame = () => {
    const due = frames;
    frames = [];
    for (const callback of due) {
      callback(0);
    }
  };
  return {
    nextFrame,
    pending: () => frames.length,
    settle: () => {
      for (let frame = 0; frame < 10; frame += 1) {
        nextFrame();
      }
      expect(frames).toHaveLength(0);
    },
  };
}

describe("jump to default", () => {
  it("centers the first default id in the LIST BODY without scrolling the page", () => {
    // Element.scrollIntoView() would scroll every scrollable ancestor, including
    // the Streamlit page — a listview below the fold would yank the host page's
    // scroll position away from whatever the user was reading. Only
    // .listview-body may move.
    const scrollSpy = vi
      .spyOn(Element.prototype, "scrollIntoView")
      .mockImplementation(() => {});
    const setStateValue = vi.fn();
    const { container, rerender } = render(
      <Listview
        data={baseData({ default_ids: ["apple"] })}
        setStateValue={setStateValue}
      />,
    );
    const body = container.querySelector(".listview-body") as HTMLElement;
    stubGeometry(body, rowFor("Carrot"), { frame: 100, top: 260, height: 20 });
    // A default_ids change by value re-triggers the jump.
    rerender(
      <Listview
        data={baseData({ default_ids: ["carrot"] })}
        setStateValue={setStateValue}
      />,
    );
    // centered: row top 260, frame 100, row 20 tall -> 260 - (100-20)/2
    expect(body.scrollTop).toBe(220);
    expect(scrollSpy).not.toHaveBeenCalled();
    scrollSpy.mockRestore();
  });

  it("measures the default against the row height the rows have now", () => {
    // Regression: on a key-change remount the new instance's stylesheet applies
    // after its first commit, so useRowHeight measured an unstyled row (25.6 px
    // instead of 35.4 px). On the first frame with the sheet the browser skips
    // every render chunk, so the ResizeObserver never saw the styled row. The
    // skipped chunks above a far default kept the unstyled estimate, the scroll
    // range came out short, and the jump left the default 800 px below the
    // frame. The jump measures the first row again before it measures its own.
    const setStateValue = vi.fn();
    const { container, rerender } = render(
      <Listview
        data={baseData({ default_ids: ["apple"] })}
        setStateValue={setStateValue}
      />,
    );
    const body = container.querySelector(".listview-body") as HTMLElement;
    const listbox = screen.getByRole("listbox");
    const carrot = rowFor("Carrot");
    stubGeometry(body, carrot, { frame: 100, top: 260, height: 20 });
    // The first row is styled now, and no ResizeObserver reported it.
    rowFor("Apple").getBoundingClientRect = () =>
      ({ top: 0, height: 35.5 }) as DOMRect;
    const measureCarrot = carrot.getBoundingClientRect;
    let estimate = "";
    carrot.getBoundingClientRect = () => {
      estimate = listbox.style.getPropertyValue(ROW_HEIGHT_PROPERTY);
      return measureCarrot();
    };
    rerender(
      <Listview
        data={baseData({ default_ids: ["carrot"] })}
        setStateValue={setStateValue}
      />,
    );
    expect(estimate).toBe("35.5px");
    expect(body.scrollTop).toBe(220); // 260 - (100 - 20)/2
  });

  it("does not scroll when the target row is not rendered", () => {
    // The jump resolves its target against the (unfiltered) items, so an active
    // search can hide the very row it wants to scroll to.
    const setStateValue = vi.fn();
    const { container, rerender } = render(
      <Listview
        data={baseData({ enable_search: true, default_ids: ["apple"] })}
        setStateValue={setStateValue}
      />,
    );
    const body = container.querySelector(".listview-body") as HTMLElement;
    fireEvent.change(screen.getByTestId("stListviewSearch"), {
      target: { value: "apple" },
    });
    stubGeometry(body, rowFor("Apple"), { frame: 100, top: 260, height: 20 });
    body.scrollTop = 7;
    rerender(
      <Listview
        data={baseData({ enable_search: true, default_ids: ["carrot"] })}
        setStateValue={setStateValue}
      />,
    );
    expect(screen.queryByText("Carrot")).toBeNull(); // filtered out
    expect(body.scrollTop).toBe(7); // untouched
  });

  it("scrolls to a default id containing CSS-selector metacharacters without throwing", () => {
    // An id like `a"]` terminates a naive `[id="…"]` attribute selector, and a
    // newline cannot appear raw in a CSS string at all — querySelector then threw
    // SyntaxError from inside the rAF callback, where no React error boundary can
    // catch it. The row lookup compares id properties, so none of these is special.
    for (const trickyId of ['a"]', "line1\nline2", "back\\slash", "12start"]) {
      const items = [
        { id: "other", label: "Other" },
        { id: trickyId, label: "Tricky" },
      ];
      const { container, rerender, unmount } = render(
        <Listview
          data={baseData({ items, default_ids: ["other"] })}
          setStateValue={vi.fn()}
        />,
      );
      const body = container.querySelector(".listview-body") as HTMLElement;
      stubGeometry(body, rowFor("Tricky"), {
        frame: 100,
        top: 300,
        height: 20,
      });
      rerender(
        <Listview
          data={baseData({ items, default_ids: [trickyId] })}
          setStateValue={vi.fn()}
        />,
      );
      expect(body.scrollTop).toBe(260); // centered: 300 - (100 - 20)/2
      unmount();
    }
  });
});

describe("jump to default before the stylesheet applies", () => {
  // The body is a scroll container only once listview.css applies
  // (overflow-y: auto). A remounted instance gets a new shadow root, which
  // fetches the stylesheet again, so on a slow connection the sheet arrives
  // frames after the first commit. A scrollTop written before then is lost and
  // the default stays out of view, so the jump waits for the sheet.
  const { nextFrame, pending, settle } = queueFrames();

  function jumpBeforeTheSheet() {
    const setStateValue = vi.fn();
    const view = render(
      <Listview data={baseData()} setStateValue={setStateValue} />,
    );
    const body = view.container.querySelector(".listview-body") as HTMLElement;
    stubGeometry(body, rowFor("Carrot"), { frame: 100, top: 260, height: 20 });
    body.style.overflowY = ""; // computed `visible`: the sheet has not applied
    view.rerender(
      <Listview
        data={baseData({ default_ids: ["carrot"] })}
        setStateValue={setStateValue}
      />,
    );
    return { body, unmount: view.unmount };
  }

  it("waits until the body scrolls before it measures the default", () => {
    const { body } = jumpBeforeTheSheet();
    nextFrame();
    expect(body.scrollTop).toBe(0);
    nextFrame();
    expect(body.scrollTop).toBe(0);
    body.style.overflowY = "auto"; // the stylesheet applied
    nextFrame();
    expect(body.scrollTop).toBe(220); // 260 - (100 - 20)/2
  });

  it("gives up waiting after 600 frames and measures anyway", () => {
    // A stylesheet that never loads must not keep a callback running on every
    // frame for as long as the list is mounted.
    const { body } = jumpBeforeTheSheet();
    for (let frame = 1; frame <= 600; frame += 1) {
      nextFrame();
    }
    expect(body.scrollTop).toBe(0);
    nextFrame();
    expect(body.scrollTop).toBe(220);
  });

  it("stops waiting when the list unmounts", () => {
    const { unmount } = jumpBeforeTheSheet();
    nextFrame();
    unmount();
    nextFrame();
    expect(pending()).toBe(0);
  });

  it("stops waiting when a key moves the focus first", () => {
    // The jump waits for the sheet; Home asks for another row meanwhile. The
    // older request gives up, so only the newer one keeps a frame queued.
    const { body } = jumpBeforeTheSheet();
    nextFrame();
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Home" });
    expect(pending()).toBe(2);
    nextFrame();
    expect(pending()).toBe(1);
    body.style.overflowY = "auto";
    nextFrame();
    expect(body.scrollTop).toBe(0); // Apple, the focused row, stays in view
    settle();
  });
});

describe("a scroll holds its target in view", () => {
  // The browser skips the rows out of view at an estimated height and gives
  // them their real one a frame after the scroll brings them into view, which
  // moves the target again.
  const { nextFrame, pending, settle } = queueFrames();
  const press = (key: string, shiftKey = false) =>
    fireEvent.keyDown(screen.getByRole("tree"), { key, shiftKey });

  it.each<[string, Partial<ListviewData>, () => void, () => HTMLElement]>([
    ["End on a row", {}, () => press("End"), () => rowFor("Carrot")],
    [
      "End on a header",
      { collapsed_groups: ["Veg"] },
      () => press("End"),
      () => groupItem("Veg"),
    ],
    [
      "an arrow key",
      { default_ids: ["carrot"] },
      () => {
        fireEvent.click(rowFor("Carrot"));
        press("ArrowUp"); // Veg's header
        press("ArrowUp");
      },
      () => rowFor("Banana"),
    ],
    [
      "Shift+ArrowRight on a header",
      { collapsed_groups: ["Fruit", "Veg"] },
      () => {
        press("End");
        press("ArrowRight", true);
      },
      () => groupItem("Veg"),
    ],
    [
      "Shift+ArrowRight on a row",
      { collapsed_groups: ["Fruit"] },
      () => {
        press("End");
        press("ArrowRight", true);
      },
      () => rowFor("Carrot"),
    ],
    [
      "the jump to a default",
      { default_ids: ["carrot"] },
      () => {},
      () => rowFor("Carrot"),
    ],
    [
      "the reveal of an added row",
      { accept_new_options: true, selection_mode: "multi" },
      () => {
        const input = screen.getByTestId("stListviewNewOption");
        fireEvent.change(input, { target: { value: "Mango" } });
        fireEvent.keyDown(input, { key: "Enter" });
      },
      () => rowFor("Mango"),
    ],
  ])("after %s", (_name, overrides, act, target) => {
    const { container } = render(
      <Listview
        data={baseData({ collapsible_groups: true, ...overrides })}
        setStateValue={vi.fn()}
      />,
    );
    const body = container.querySelector(".listview-body") as HTMLElement;
    const place = (top: number) =>
      stubGeometry(body, target(), { frame: 100, top, height: 20 });
    act();
    place(500);
    nextFrame();
    const estimated = body.scrollTop;
    place(900);
    nextFrame();
    expect(body.scrollTop - estimated).toBe(400);
    settle();
  });

  it("stops once the list has unmounted", () => {
    const { container, unmount } = render(
      <Listview
        data={baseData({ collapsible_groups: true })}
        setStateValue={vi.fn()}
      />,
    );
    const body = container.querySelector(".listview-body") as HTMLElement;
    press("End"); // Carrot
    stubGeometry(body, rowFor("Carrot"), { frame: 100, top: 500, height: 20 });
    nextFrame();
    unmount();
    nextFrame();
    expect(pending()).toBe(0);
  });

  it("leaves a row taller than the frame where the scroll put it", () => {
    // Only one of its edges fits. Each repeat would otherwise bring in the
    // edge that the one before pushed out, and the row would flicker.
    const { container } = render(
      <Listview
        data={baseData({ collapsible_groups: true })}
        setStateValue={vi.fn()}
      />,
    );
    const body = container.querySelector(".listview-body") as HTMLElement;
    press("End"); // Carrot
    stubGeometry(body, rowFor("Carrot"), { frame: 100, top: 500, height: 150 });
    nextFrame();
    expect(body.scrollTop).toBe(550); // 500 + 150 - 100
    nextFrame();
    expect(body.scrollTop).toBe(550); // not 500, its top edge
    settle();
  });
});

describe("a scroll in a list that does not show yet", () => {
  // Below the fold, in a closed expander or in a tab that is not open, the
  // browser renders no row, so the scroll finds estimated heights or no
  // geometry at all. The list scrolls again once it shows.
  const { nextFrame, settle } = queueFrames();
  let observers: { fire: (isIntersecting: boolean) => void; live: boolean }[];

  beforeEach(() => {
    observers = [];
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        private readonly state;
        constructor(callback: IntersectionObserverCallback) {
          this.state = {
            live: false,
            fire: (isIntersecting: boolean) =>
              callback(
                [{ isIntersecting } as IntersectionObserverEntry],
                this as unknown as IntersectionObserver,
              ),
          };
          observers.push(this.state);
        }
        observe() {
          this.state.live = true;
        }
        disconnect() {
          this.state.live = false;
        }
      },
    );
  });

  /** Jumps to Carrot, whose row the browser renders only if `rendered`. */
  function jump(rendered: boolean) {
    const { container, unmount } = render(
      <Listview
        data={baseData({ default_ids: ["carrot"] })}
        setStateValue={vi.fn()}
      />,
    );
    const body = container.querySelector(".listview-body") as HTMLElement;
    const carrot = rowFor("Carrot");
    const place = (top: number) =>
      stubGeometry(body, carrot, { frame: 100, top, height: 20 });
    const show = (visible: boolean) => {
      carrot.checkVisibility = () => visible;
    };
    show(rendered);
    place(500);
    settle();
    return { body, place, show, unmount };
  }

  it("scrolls again when the list shows, until the row renders", () => {
    const { body, place, show } = jump(false);
    expect(body.scrollTop).toBe(460); // 500 - (100 - 20)/2
    expect(observers).toHaveLength(1);

    place(900);
    observers[0]?.fire(false); // the observer reports once at the start
    settle();
    expect(body.scrollTop).toBe(0);

    observers[0]?.fire(true); // the list's first px show, the row does not
    settle();
    expect(body.scrollTop).toBe(860);
    expect(observers).toHaveLength(1);
    expect(observers[0]?.live).toBe(true);

    show(true);
    place(1200);
    observers[0]?.fire(true);
    settle();
    expect(body.scrollTop).toBe(1160);
    expect(observers[0]?.live).toBe(false);
  });

  it("waits for nothing when the row has rendered", () => {
    jump(true);
    expect(observers).toHaveLength(0);
  });

  it("gives way to a later scroll", () => {
    const { body, place, show } = jump(false);
    show(true);
    fireEvent.click(rowFor("Apple"));
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Home" });
    settle();
    place(900);
    observers[0]?.fire(true);
    nextFrame();
    expect(body.scrollTop).toBe(0);
    expect(observers[0]?.live).toBe(false);
  });

  it("stops once the list has unmounted", () => {
    const { unmount } = jump(false);
    unmount();
    observers[0]?.fire(true);
    settle();
    expect(observers[0]?.live).toBe(false);
  });
});

describe("only the latest scroll request moves the list", () => {
  // Each scroll waits a frame, and a row whose chunk forgets its height waits
  // up to four more. A request made in the meantime must win: an older one
  // that scrolled after it moved the list away from the focused node.
  const { nextFrame, settle } = queueFrames();
  const FORGET = "listview-chunk--forget";

  /** Apple at the top of the content, Carrot at 260, scrolled to 200. */
  function setup(data: ListviewData) {
    const { container } = render(
      <Listview data={data} setStateValue={vi.fn()} />,
    );
    const body = container.querySelector(".listview-body") as HTMLElement;
    stubGeometry(body, rowFor("Carrot"), { top: 260, scrollTop: 200 });
    rowFor("Apple").getBoundingClientRect = () =>
      ({ top: 0 - body.scrollTop, height: 20 }) as DOMRect;
    const carrotChunk = rowFor("Carrot").parentElement as HTMLElement;
    carrotChunk.classList.add(FORGET);
    return { body, carrotChunk };
  }

  it("lets a newer row request win over an older one that waits for its chunk", () => {
    const { body, carrotChunk } = setup(baseData());
    const listbox = screen.getByRole("listbox");
    fireEvent.keyDown(listbox, { key: "End" }); // Carrot, in a forgetting chunk
    nextFrame();
    fireEvent.keyDown(listbox, { key: "Home" }); // Apple
    nextFrame();
    expect(body.scrollTop).toBe(0);
    carrotChunk.classList.remove(FORGET);
    nextFrame();
    expect(body.scrollTop).toBe(0); // not 180, Carrot's place
    expect(listbox.getAttribute("aria-activedescendant")).toBe(
      "listview-opt-apple",
    );
    settle();
  });

  it("lets a header the keyboard lands on win over an older row request", () => {
    const { body, carrotChunk } = setup(baseData({ collapsible_groups: true }));
    const tree = screen.getByRole("tree");
    // Fruit's block: content top 0, 90 px tall, under a 30 px header.
    groupItem("Fruit").getBoundingClientRect = () =>
      ({ top: 0 - body.scrollTop, height: 90 }) as DOMRect;
    groupHeader("Fruit").getBoundingClientRect = () =>
      ({ top: 0, height: 30 }) as DOMRect;
    fireEvent.keyDown(tree, { key: "End" }); // Carrot, in a forgetting chunk
    nextFrame();
    fireEvent.keyDown(tree, { key: "Home" }); // the Fruit header
    nextFrame();
    expect(body.scrollTop).toBe(0);
    carrotChunk.classList.remove(FORGET);
    nextFrame();
    expect(body.scrollTop).toBe(0);
    settle();
  });
});

describe("an add reveals its row", () => {
  // The add field sits in the footer, below the scroll frame, so the row an
  // add resolves to can lie outside the frame or inside a collapsed group.
  // The list opens the row's block and scrolls the row in by the "nearest"
  // rule of keyboard focus, once the row has rendered.
  const { nextFrame, pending } = queueFrames();

  function addTyped(value: string) {
    const input = screen.getByTestId("stListviewNewOption");
    fireEvent.change(input, { target: { value } });
    fireEvent.keyDown(input, { key: "Enter" });
  }

  it("scrolls a new entry in by its bottom edge", () => {
    const { container } = render(
      <Listview
        data={baseData({ accept_new_options: true, selection_mode: "multi" })}
        setStateValue={vi.fn()}
      />,
    );
    addTyped("Mango");
    const body = container.querySelector(".listview-body") as HTMLElement;
    stubGeometry(body, rowFor("Mango"), { frame: 100, top: 260, height: 20 });
    nextFrame();
    expect(body.scrollTop).toBe(180); // 260 + 20 - 100
  });

  it("opens a collapsed group to scroll to the row a typed label names", () => {
    const { container } = render(
      <Listview
        data={baseData({
          accept_new_options: true,
          selection_mode: "multi",
          collapsible_groups: true,
          collapsed_groups: ["Veg"],
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.queryByText("Carrot")).toBeNull();
    addTyped("carrot");
    expect(groupItem("Veg")).toHaveAttribute("aria-expanded", "true");
    const body = container.querySelector(".listview-body") as HTMLElement;
    stubGeometry(body, rowFor("Carrot"), { frame: 100, top: 260, height: 20 });
    nextFrame();
    expect(body.scrollTop).toBe(180);
  });

  it('keeps a new entry in view under collapsed_groups="all"', () => {
    // The add brings the block without a group in; the "all" seed for a first
    // sighting must not close it over the row just added.
    render(
      <Listview
        data={baseData({
          accept_new_options: true,
          selection_mode: "multi",
          collapsible_groups: true,
          collapsed_groups: "all",
        })}
        setStateValue={vi.fn()}
      />,
    );
    addTyped("Mango");
    expect(screen.getByText("Mango")).toBeInTheDocument();
    expect(groupItem("Other")).toHaveAttribute("aria-expanded", "true");
  });

  it("leaves the list alone when the search hides the new entry", () => {
    // The entry exists but the query hides it, so there is no row to scroll
    // to; it shows once the search clears.
    const { container } = render(
      <Listview
        data={baseData({
          accept_new_options: true,
          selection_mode: "multi",
          enable_search: true,
        })}
        setStateValue={vi.fn()}
      />,
    );
    const body = container.querySelector(".listview-body") as HTMLElement;
    body.style.overflowY = "auto"; // styled, so the scroll does not wait
    fireEvent.change(screen.getByTestId("stListviewSearch"), {
      target: { value: "apple" },
    });
    body.scrollTop = 7;
    addTyped("Mango");
    nextFrame();
    expect(screen.queryByText("Mango")).toBeNull();
    expect(body.scrollTop).toBe(7);
    fireEvent.change(screen.getByTestId("stListviewSearch"), {
      target: { value: "" },
    });
    expect(screen.getByText("Mango")).toBeInTheDocument();
  });

  it("requests no scroll for a value the int options refuse", () => {
    render(
      <Listview
        data={baseData({
          items: [{ id: 1, label: "1", group: "G" }],
          accept_new_options: true,
          new_option_kind: "int",
          selection_mode: "multi",
        })}
        setStateValue={vi.fn()}
      />,
    );
    nextFrame(); // whatever the mount queued
    addTyped("abc");
    expect(pending()).toBe(0);
  });

  it("requests no scroll for a new entry the cap refuses", () => {
    render(
      <Listview
        data={baseData({
          accept_new_options: true,
          selection_mode: "multi",
          max_selections: 1,
          state_selection: ["apple"], // at the cap; state, so no jump to it
        })}
        setStateValue={vi.fn()}
      />,
    );
    nextFrame();
    addTyped("Mango");
    expect(screen.queryByText("Mango")).toBeNull();
    expect(pending()).toBe(0);
  });

  it("scrolls again when the same label is added twice", () => {
    // Each request is a fresh object, so a repeat for a row that is already
    // selected and in view still commits and queues a scroll, though nothing
    // else in the list changed.
    const { container } = render(
      <Listview
        data={baseData({
          accept_new_options: true,
          selection_mode: "multi",
          state_selection: ["apple"], // selected from the start, no jump to it
        })}
        setStateValue={vi.fn()}
      />,
    );
    const body = container.querySelector(".listview-body") as HTMLElement;
    body.style.overflowY = "auto"; // styled, so a scroll completes in one frame
    const settle = () => {
      for (let round = 0; round < 10 && pending() > 0; round += 1) {
        nextFrame();
      }
    };
    settle();
    expect(pending()).toBe(0);
    addTyped("Apple");
    expect(pending()).toBeGreaterThan(0);
    settle();
    expect(pending()).toBe(0);
    addTyped("Apple");
    expect(pending()).toBeGreaterThan(0);
  });

  it("opens the block of an existing row whose selection is refused", () => {
    // The disabled row cannot be selected, but the typed label still names it:
    // the list shows where it is, as it does for any existing row, and the
    // hint says why it stays unselected.
    const setStateValue = vi.fn();
    const { container } = render(
      <Listview
        data={makeData({
          accept_new_options: true,
          selection_mode: "multi",
          collapsible_groups: true,
          collapsed_groups: ["Veg"],
        })}
        setStateValue={setStateValue}
      />,
    );
    expect(screen.queryByText("Disabled")).toBeNull();
    addTyped("Disabled");
    expect(groupItem("Veg")).toHaveAttribute("aria-expanded", "true");
    expect(rowFor("Disabled")).toHaveAttribute("aria-selected", "false");
    expect(setStateValue).not.toHaveBeenCalled();
    expect(screen.getByTestId("stListviewNewOptionHint")).toHaveTextContent(
      "That option is disabled",
    );
    const body = container.querySelector(".listview-body") as HTMLElement;
    stubGeometry(body, rowFor("Disabled"), {
      frame: 100,
      top: 260,
      height: 20,
    });
    nextFrame();
    expect(body.scrollTop).toBe(180);
  });

  it("keeps the focus in the add field after an add", () => {
    // The list reveals the row without moving the focus, so the user can type
    // the next entry at once.
    render(
      <Listview
        data={baseData({ accept_new_options: true, selection_mode: "multi" })}
        setStateValue={vi.fn()}
      />,
    );
    const input = screen.getByTestId("stListviewNewOption");
    input.focus();
    addTyped("Mango");
    nextFrame(); // the scroll to the new row
    expect(input).toHaveFocus();
    addTyped("banana"); // a row that exists
    nextFrame();
    expect(input).toHaveFocus();
  });
});

describe("group item counts", () => {
  it("shows each group's item count in its header", () => {
    render(<Listview data={baseData()} setStateValue={vi.fn()} />);
    const fruit = screen
      .getByText("Fruit")
      .closest('[data-testid="stListviewGroup"]')!;
    const veg = screen
      .getByText("Veg")
      .closest('[data-testid="stListviewGroup"]')!;
    expect(fruit).toHaveTextContent("(2)");
    expect(veg).toHaveTextContent("(1)");
  });

  it("counts only the matching items while a search filter is active", async () => {
    const user = userEvent.setup();
    render(
      <Listview
        data={baseData({ enable_search: true })}
        setStateValue={vi.fn()}
      />,
    );
    await user.type(screen.getByTestId("stListviewSearch"), "apple");
    const fruit = screen
      .getByText("Fruit")
      .closest('[data-testid="stListviewGroup"]')!;
    expect(fruit).toHaveTextContent("(1)"); // only Apple matches
    expect(screen.queryByText("Veg")).toBeNull(); // no matches → group not rendered
  });

  it("shows the full count for a collapsed group", () => {
    render(
      <Listview
        data={baseData({
          collapsible_groups: true,
          collapsed_groups: ["Fruit"],
        })}
        setStateValue={vi.fn()}
      />,
    );
    const fruit = groupHeader("Fruit");
    expect(screen.queryByText("Apple")).toBeNull(); // rows hidden
    expect(fruit).toHaveTextContent("(2)"); // full count still shown
  });
});

describe("Listview select_all toggle", () => {
  it("renders no toggle when select_all is off", () => {
    render(
      <Listview
        data={makeData({ selection_mode: "multi" })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.queryByTestId("stListviewSelectAllToggle")).toBeNull();
  });

  it("renders the toggle in a header (no pinned search) and the seam flattens the body top radius", () => {
    const { container } = render(
      <Listview
        data={makeData({ selection_mode: "multi", select_all: true })}
        setStateValue={vi.fn()}
      />,
    );
    const header = container.querySelector(".listview-header") as HTMLElement;
    expect(header).not.toBeNull();
    expect(
      within(header).getByTestId("stListviewSelectAllToggle"),
    ).toBeInTheDocument();
    // seam: header is immediately followed by the body (the
    // `.listview-header + .listview-body` CSS rule flattens the body top radius).
    const body = header.nextElementSibling as HTMLElement;
    expect(body.classList.contains("listview-body")).toBe(true);
  });

  it("renders SearchField first then SelectAllToggle when pinned search + select_all are both on", () => {
    const { container } = render(
      <Listview
        data={makeData({
          selection_mode: "multi",
          select_all: true,
          enable_search: true,
          pin_search: true,
        })}
        setStateValue={vi.fn()}
      />,
    );
    const header = container.querySelector(".listview-header") as HTMLElement;
    const search = within(header).getByTestId("stListviewSearch");
    const toggle = within(header).getByTestId("stListviewSelectAllToggle");
    // SearchField appears before the toggle in DOM order (Tab reaches search first).
    expect(
      search.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("Select all selects collapsed-group rows and excludes disabled rows (scope = visibleItems)", async () => {
    const setStateValue = vi.fn();
    const user = userEvent.setup();
    render(
      <Listview
        data={makeData({
          selection_mode: "multi",
          select_all: true,
          collapsible_groups: true,
          collapsed_groups: "all",
        })}
        setStateValue={setStateValue}
      />,
    );
    await user.click(screen.getByTestId("stListviewSelectAllToggle"));
    // a,b,c selectable; d disabled excluded; collapsed groups still in scope.
    expect(setStateValue).toHaveBeenLastCalledWith("selection", [
      "a",
      "b",
      "c",
    ]);
  });

  it("targetIds includes accept_new_options synthetic rows in scope", async () => {
    const setStateValue = vi.fn();
    const user = userEvent.setup();
    render(
      <Listview
        data={makeData({
          selection_mode: "multi",
          select_all: true,
          accept_new_options: true,
          // a synthetic selected-but-unknown id surfaces as a visible row
          default_ids: ["zeta"],
        })}
        setStateValue={setStateValue}
      />,
    );
    await user.click(screen.getByTestId("stListviewSelectAllToggle"));
    // the synthetic 'zeta' row is part of the visible scope and stays selected
    // alongside the known selectable rows.
    expect(setStateValue).toHaveBeenLastCalledWith("selection", [
      "zeta",
      "a",
      "b",
      "c",
    ]);
  });

  it("label flips to Deselect all when all visible selectable rows are selected", () => {
    render(
      <Listview
        data={makeData({
          selection_mode: "multi",
          select_all: true,
          default_ids: ["a", "b", "c"],
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.getByTestId("stListviewSelectAllToggle")).toHaveTextContent(
      "Deselect all",
    );
  });

  it("label flips to Deselect all when selection.length >= max_selections", () => {
    render(
      <Listview
        data={makeData({
          selection_mode: "multi",
          select_all: true,
          max_selections: 2,
          default_ids: ["a", "b"],
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.getByTestId("stListviewSelectAllToggle")).toHaveTextContent(
      "Deselect all",
    );
  });

  it("toggle is disabled and reads Select all when the widget is disabled", () => {
    render(
      <Listview
        data={makeData({
          selection_mode: "multi",
          select_all: true,
          disabled: true,
        })}
        setStateValue={vi.fn()}
      />,
    );
    const toggle = screen.getByTestId("stListviewSelectAllToggle");
    expect(toggle).toBeDisabled();
    expect(toggle).toHaveTextContent("Select all");
  });

  it("toggle is disabled and reads Select all when the visible scope is empty (search matches nothing)", async () => {
    const user = userEvent.setup();
    render(
      <Listview
        data={makeData({
          selection_mode: "multi",
          select_all: true,
          enable_search: true,
        })}
        setStateValue={vi.fn()}
      />,
    );
    await user.type(screen.getByTestId("stListviewSearch"), "zzzzz");
    const toggle = screen.getByTestId("stListviewSelectAllToggle");
    expect(toggle).toBeDisabled();
    expect(toggle).toHaveTextContent("Select all");
  });

  it("Deselect all removes matching rows but preserves out-of-view selections", async () => {
    const setStateValue = vi.fn();
    const user = userEvent.setup();
    render(
      <Listview
        data={makeData({
          selection_mode: "multi",
          select_all: true,
          enable_search: true,
          default_ids: ["a", "b", "c"],
        })}
        setStateValue={setStateValue}
      />,
    );
    // Filter to just "Apple" (id a); b and c are out of view.
    await user.type(screen.getByTestId("stListviewSearch"), "Apple");
    const toggle = screen.getByTestId("stListviewSelectAllToggle");
    expect(toggle).toHaveTextContent("Deselect all"); // the only visible row is selected
    await user.click(toggle);
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["b", "c"]);
  });

  it("does not show an actionable 'Deselect all' when the cap was reached by out-of-view rows", async () => {
    // Regression: at the cap, the toggle used to flip to "Deselect all" purely
    // because selection.length >= max_selections — even when the search filters
    // OUT the selected rows. deselectVisible(targetIds) then removed nothing, so
    // the enabled "Deselect all" was a dead button. With nothing visible to
    // deselect and no room to select more, the toggle must be disabled and read
    // "Select all".
    const setStateValue = vi.fn();
    const user = userEvent.setup();
    render(
      <Listview
        data={makeData({
          selection_mode: "multi",
          select_all: true,
          enable_search: true,
          max_selections: 2,
          default_ids: ["b", "c"], // at the cap; both selectable, both off-view once filtered
        })}
        setStateValue={setStateValue}
      />,
    );
    // Filter to "Apple" (id a) — NOT one of the selected rows.
    await user.type(screen.getByTestId("stListviewSearch"), "Apple");
    const toggle = screen.getByTestId("stListviewSelectAllToggle");
    expect(toggle).toHaveTextContent("Select all"); // not a misleading "Deselect all"
    expect(toggle).toBeDisabled(); // cap blocks selecting; nothing visible to deselect
  });

  it("at the cap with the selected rows visible, 'Deselect all' is actionable and clears them", async () => {
    const setStateValue = vi.fn();
    const user = userEvent.setup();
    render(
      <Listview
        data={makeData({
          selection_mode: "multi",
          select_all: true,
          max_selections: 2,
          default_ids: ["a", "b"], // at the cap; both visible (no search)
        })}
        setStateValue={setStateValue}
      />,
    );
    const toggle = screen.getByTestId("stListviewSelectAllToggle");
    expect(toggle).toHaveTextContent("Deselect all");
    expect(toggle).not.toBeDisabled();
    await user.click(toggle);
    expect(setStateValue).toHaveBeenLastCalledWith("selection", []);
  });

  it("with room under the cap, 'Select all' is enabled and fills up to max_selections", async () => {
    const setStateValue = vi.fn();
    const user = userEvent.setup();
    render(
      <Listview
        data={makeData({
          selection_mode: "multi",
          select_all: true,
          max_selections: 2, // below cap initially (nothing selected)
        })}
        setStateValue={setStateValue}
      />,
    );
    const toggle = screen.getByTestId("stListviewSelectAllToggle");
    expect(toggle).toHaveTextContent("Select all");
    expect(toggle).not.toBeDisabled();
    await user.click(toggle);
    // a, b selectable in list order; capped at 2.
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["a", "b"]);
  });

  it("fills a max_selections cap in render order, not option order", async () => {
    // The block without a group renders last, so the leading option "Loose"
    // shows after the grouped rows. Select all takes rows from the top of the
    // list as shown.
    const setStateValue = vi.fn();
    const user = userEvent.setup();
    render(
      <Listview
        data={makeData({
          selection_mode: "multi",
          select_all: true,
          max_selections: 2,
          items: [
            { id: "x", label: "Loose" },
            { id: "a", label: "Apple", group: "Fruit" },
            { id: "b", label: "Banana", group: "Fruit" },
          ],
        })}
        setStateValue={setStateValue}
      />,
    );
    await user.click(screen.getByTestId("stListviewSelectAllToggle"));
    expect(setStateValue).toHaveBeenLastCalledWith("selection", ["a", "b"]);
  });
});

// ── Group blocks: React keys + ARIA structure ────────────────────────────────

describe("group blocks", () => {
  it("keeps sibling blocks distinct when a real group is named like the ungrouped sentinel", () => {
    // Regression: the ungrouped block was keyed with the literal string
    // "__ungrouped__", which Python happily accepts as a group name. Two sibling
    // blocks then shared ONE React key, and the corrupted reconciliation leaked
    // blocks, grew phantom rows across successive filter changes, repeated an
    // option DOM id, and left rows on screen that did not match the query.
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const items = [
      { id: "z", label: "Zulu", group: "__ungrouped__" },
      { id: "a", label: "Alpha" }, // genuinely ungrouped
      { id: "b", label: "Bravo", group: "X" },
    ];
    render(
      <Listview
        data={baseData({ items, enable_search: true })}
        setStateValue={vi.fn()}
      />,
    );
    const search = screen.getByTestId("stListviewSearch");
    const rows = () => screen.getAllByRole("option").map((o) => o.textContent);
    // The block without a group renders last, after the group "X".
    expect(rows()).toEqual(["Zulu", "Bravo", "Alpha"]);
    // walk the filter through several states; every step must match the query
    for (const [query, expected] of [
      ["a", ["Bravo", "Alpha"]],
      ["al", ["Alpha"]],
      ["", ["Zulu", "Bravo", "Alpha"]],
      ["brav", ["Bravo"]],
    ] as const) {
      fireEvent.change(search, { target: { value: query } });
      expect(rows()).toEqual([...expected]);
      // no phantom / duplicated DOM ids
      const ids = screen.getAllByRole("option").map((o) => o.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    // no "two children with the same key" warning anywhere along the way
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it("keeps a surviving row's DOM node when the blocks before it drop out and return", () => {
    // Keyed by position, the block that moved up took the key of the block
    // that dropped out, and React rebuilt every row of every later block on
    // each such keystroke. Interleaved options, a group spelled like a block
    // key and the block without a group cover every kind of block.
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const items = [
      { id: "a", label: "Apple", group: "Fruit" },
      { id: "u", label: "Loose" }, // the block without a group
      { id: "b", label: "Beet", group: "Veg" },
      { id: "s", label: "Sentinel", group: "listview-ungrouped" },
      { id: "c", label: "Cherry", group: "Fruit" },
      { id: "g", label: "Grape", group: "listview-grp-Fruit" },
    ];
    render(
      <Listview
        data={baseData({ items, enable_search: true })}
        setStateValue={vi.fn()}
      />,
    );
    const search = screen.getByTestId("stListviewSearch");
    // Each row on screen, by its label: a row the filter hides and brings
    // back is a new node, so only rows shown before AND after a step count.
    const shownNodes = () =>
      new Map(screen.getAllByRole("option").map((o) => [o.textContent, o]));
    let before = shownNodes();
    // "ee" leaves Veg alone (Fruit drops out before it), "tine" the group
    // spelled like the ungrouped block's key (Veg drops out before it),
    // "loose" only the block without a group.
    for (const query of ["e", "ee", "", "t", "tine", "", "loose", ""]) {
      fireEvent.change(search, { target: { value: query } });
      const after = shownNodes();
      const survivors = [...after].filter(([label]) => before.has(label));
      expect(survivors.length).toBeGreaterThan(0);
      for (const [label, node] of survivors) {
        expect(node).toBe(before.get(label));
      }
      const ids = [...after.values()].map((o) => o.id);
      expect(new Set(ids).size).toBe(ids.length);
      before = after;
    }
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Apple",
      "Cherry",
      "Beet",
      "Sentinel",
      "Grape",
      "Loose",
    ]);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it("exposes each named group as a role=group inside the listbox, with the header hidden", () => {
    // A flat option list hid the grouping from AT entirely; the header text was
    // also non-option content inside the listbox, which AT may read as an item.
    render(<Listview data={makeData()} setStateValue={vi.fn()} />);
    const listbox = screen.getByRole("listbox");
    const groups = within(listbox).getAllByRole("group");
    expect(groups.map((g) => g.getAttribute("aria-label"))).toEqual([
      "Fruit",
      "Veg",
    ]);
    expect(
      within(groups[0]!)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Apple", "Banana"]);
    // the visible header is hidden from the tree — the group's name carries it
    for (const header of screen.getAllByTestId("stListviewGroup")) {
      expect(header.getAttribute("aria-hidden")).toBe("true");
    }
  });

  describe("rows beyond one render chunk", () => {
    // A block renders its rows in chunks of 100 (the cure for React's quadratic
    // sibling search when thousands of rows enter one parent at once, and the
    // unit the browser skips while it is off-screen). 250 rows span three
    // chunks, the last one partial: the same rows, in the same order, inside
    // one block — also while the filter moves rows across chunk boundaries.
    const rowLabel = (i: number) => `Row ${String(i).padStart(3, "0")}`;
    const rowLabels = (from: number, to: number) =>
      Array.from({ length: to - from }, (_, k) => rowLabel(from + k));
    const rows = (group?: string) =>
      Array.from({ length: 250 }, (_, i) => ({
        id: `r${i}`,
        label: rowLabel(i),
        ...(group === undefined ? {} : { group }),
      }));
    const shown = () =>
      screen.queryAllByRole("option").map((o) => o.textContent);

    it("renders a block's rows in chunk elements of 100 that assistive technology skips", () => {
      const { container } = render(
        <Listview data={baseData({ items: rows() })} setStateValue={vi.fn()} />,
      );
      const options = screen.getAllByRole("option");
      expect(options.map((o) => o.textContent)).toEqual(rowLabels(0, 250));
      const chunks = Array.from(
        container.querySelectorAll<HTMLElement>(".listview-chunk"),
      );
      expect(chunks.map((c) => c.children.length)).toEqual([100, 100, 50]);
      for (const chunk of chunks) {
        // role="none": the options stay children of the block's group (or
        // of the listbox) for assistive technology
        expect(chunk.getAttribute("role")).toBe("none");
        // one block holds every chunk
        expect(chunk.parentElement).toBe(chunks[0]!.parentElement);
        // the row count the skipped chunk's size estimate multiplies by
        expect(chunk.style.getPropertyValue("--listview-chunk-rows")).toBe(
          String(chunk.children.length),
        );
      }
      for (const option of options) {
        expect(option.parentElement?.classList.contains("listview-chunk")).toBe(
          true,
        );
      }
    });

    it("sizes each chunk's estimate by the rows it shows while a filter narrows it", () => {
      // "Row 24" matches Row 240..249: ten rows, all in the third chunk. The
      // chunk must estimate ten rows, not a hundred, or a skipped chunk would
      // reserve the scroll height of rows the filter removed.
      const { container } = render(
        <Listview
          data={baseData({ items: rows(), enable_search: true })}
          setStateValue={vi.fn()}
        />,
      );
      fireEvent.change(screen.getByTestId("stListviewSearch"), {
        target: { value: "Row 24" },
      });
      const chunks = Array.from(
        container.querySelectorAll<HTMLElement>(".listview-chunk"),
      );
      expect(
        chunks.map((c) => c.style.getPropertyValue("--listview-chunk-rows")),
      ).toEqual(["10"]);
    });

    it("keeps every row once and in order as the filter crosses chunk boundaries", () => {
      const errors = vi.spyOn(console, "error").mockImplementation(() => {});
      render(
        <Listview
          data={baseData({ items: rows(), enable_search: true })}
          setStateValue={vi.fn()}
        />,
      );
      const search = screen.getByTestId("stListviewSearch");
      for (const [query, expected] of [
        ["Row 1", rowLabels(100, 200)],
        ["", rowLabels(0, 250)],
        ["Row 24", rowLabels(240, 250)],
        ["Row 2", rowLabels(200, 250)],
        ["", rowLabels(0, 250)],
      ] as const) {
        fireEvent.change(search, { target: { value: query } });
        expect(shown()).toEqual(expected);
        const ids = screen.getAllByRole("option").map((o) => o.id);
        expect(new Set(ids).size).toBe(ids.length);
      }
      expect(errors).not.toHaveBeenCalled();
      errors.mockRestore();
    });

    it("keeps each surviving row's DOM node while the filter narrows and clears", () => {
      // A row's chunk is fixed by its place in the UNFILTERED list. Were it
      // derived from the filtered rows, narrowing would move survivors into
      // other chunks, and React would destroy and rebuild every one of them on
      // each keystroke instead of keeping them.
      render(
        <Listview
          data={baseData({ items: rows(), enable_search: true })}
          setStateValue={vi.fn()}
        />,
      );
      const search = screen.getByTestId("stListviewSearch");
      const row150 = () =>
        screen.getByText("Row 150").closest('[role="option"]');
      const node = row150();
      for (const query of ["5", "Row 15", "Row 150", ""]) {
        fireEvent.change(search, { target: { value: query } });
        expect(row150()).toBe(node);
      }
    });

    it("brings every row of a long group back in order when it is expanded", async () => {
      const user = userEvent.setup();
      render(
        <Listview
          data={baseData({ items: rows("G"), collapsible_groups: true })}
          setStateValue={vi.fn()}
        />,
      );
      const header = groupHeader("G");
      await user.click(header);
      expect(rowTexts()).toEqual([]);
      await user.click(header);
      expect(rowTexts()).toEqual(rowLabels(0, 250));
      // the rows are treeitems of the group's own role="group"
      const group = within(groupItem("G")).getByRole("group");
      const treeRows = within(group).getAllByRole("treeitem");
      expect(treeRows).toHaveLength(250);
      for (const row of treeRows) {
        expect(row.closest('[role="group"]')).toBe(group);
      }
    });
  });
});

// ── Rows without a group ─────────────────────────────────────────────────────

describe("rows without a group", () => {
  // Options of which only some carry a group. The rows without one render in
  // ONE block, after every group, under the ungrouped_label header: rendered
  // where the first of them stood, without a header, they read as members of
  // the group above them.
  const mixed = (overrides: Partial<ListviewData> = {}) =>
    baseData({
      items: [
        { id: "x", label: "Loose" },
        { id: "a", label: "Apple", group: "Fruit" },
        { id: "c", label: "Carrot", group: "Veg" },
      ],
      ...overrides,
    });
  const headers = () =>
    screen.getAllByTestId("stListviewGroup").map((h) => h.textContent);
  const rows = () => screen.getAllByRole("option").map((o) => o.textContent);

  it("render last, under an Other header, in a grouped list", () => {
    render(<Listview data={mixed()} setStateValue={vi.fn()} />);
    expect(rows()).toEqual(["Apple", "Carrot", "Loose"]);
    expect(headers()).toEqual(["Fruit(1)", "Veg(1)", "Other(1)"]);
  });

  it("take the header text from ungrouped_label", () => {
    render(
      <Listview
        data={mixed({ ungrouped_label: "Sonstige" })}
        setStateValue={vi.fn()}
      />,
    );
    expect(headers()).toEqual(["Fruit(1)", "Veg(1)", "Sonstige(1)"]);
  });

  it("show only the count under an empty ungrouped_label", () => {
    // "" is a str, so Python passes it on.
    render(
      <Listview
        data={mixed({ ungrouped_label: "" })}
        setStateValue={vi.fn()}
      />,
    );
    expect(headers()).toEqual(["Fruit(1)", "Veg(1)", "(1)"]);
  });

  it("form a group named by the header for assistive technology", () => {
    render(<Listview data={mixed()} setStateValue={vi.fn()} />);
    const groups = within(screen.getByRole("listbox")).getAllByRole("group");
    expect(groups.map((g) => g.getAttribute("aria-label"))).toEqual([
      "Fruit",
      "Veg",
      "Other",
    ]);
    expect(
      within(groups[2]!)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Loose"]);
  });

  it("get no header and no group role in a list without groups", () => {
    render(
      <Listview
        data={baseData({
          items: [
            { id: "x", label: "Loose" },
            { id: "y", label: "Free" },
          ],
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.queryAllByTestId("stListviewGroup")).toHaveLength(0);
    expect(screen.queryAllByRole("group")).toHaveLength(0);
    expect(rows()).toEqual(["Loose", "Free"]);
  });

  it("keep their header while a search leaves only them", () => {
    render(
      <Listview
        data={mixed({ enable_search: true })}
        setStateValue={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByTestId("stListviewSearch"), {
      target: { value: "loose" },
    });
    expect(rows()).toEqual(["Loose"]);
    expect(headers()).toEqual(["Other(1)"]);
  });

  it("drop their block while a search matches none of them", () => {
    render(
      <Listview
        data={mixed({ enable_search: true })}
        setStateValue={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByTestId("stListviewSearch"), {
      target: { value: "apple" },
    });
    expect(headers()).toEqual(["Fruit(1)"]);
  });

  it("take added entries into the same block, at the very bottom", async () => {
    const user = userEvent.setup();
    render(
      <Listview
        data={mixed({ accept_new_options: true, selection_mode: "multi" })}
        setStateValue={vi.fn()}
      />,
    );
    await user.type(screen.getByTestId("stListviewNewOption"), "new");
    await user.keyboard("{Enter}");
    expect(rows()).toEqual(["Apple", "Carrot", "Loose", "new"]);
    expect(headers()).toEqual(["Fruit(1)", "Veg(1)", "Other(2)"]);
    // keyboard order follows the rendered order: End lands on the added row
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "End" });
    expect(
      screen.getByRole("listbox").getAttribute("aria-activedescendant"),
    ).toBe("listview-opt-new");
  });

  it("get an Other header with the first entry added to a fully grouped list", async () => {
    const user = userEvent.setup();
    render(
      <Listview
        data={baseData({ accept_new_options: true, selection_mode: "multi" })}
        setStateValue={vi.fn()}
      />,
    );
    expect(headers()).toEqual(["Fruit(2)", "Veg(1)"]);
    await user.type(screen.getByTestId("stListviewNewOption"), "Mango");
    await user.keyboard("{Enter}");
    expect(headers()).toEqual(["Fruit(2)", "Veg(1)", "Other(1)"]);
  });

  it("collapse under a toggle of their own", async () => {
    const user = userEvent.setup();
    render(
      <Listview
        data={mixed({ collapsible_groups: true })}
        setStateValue={vi.fn()}
      />,
    );
    await user.click(groupHeader("Other"));
    expect(groupItem("Other")).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Loose")).toBeNull();
    expect(screen.getByText("Apple")).toBeInTheDocument();
  });

  it('start collapsed under collapsed_groups="all"', () => {
    render(
      <Listview
        data={mixed({ collapsible_groups: true, collapsed_groups: "all" })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.queryByText("Loose")).toBeNull();
  });

  it("collapse under a collapsed_groups list that names their header", () => {
    // A list names headers, and ungrouped_label names this one.
    render(
      <Listview
        data={mixed({
          collapsible_groups: true,
          collapsed_groups: ["Other"],
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.queryByText("Loose")).toBeNull();
    expect(screen.getByText("Apple")).toBeInTheDocument();
  });

  it("open for a jump to a default among them", () => {
    render(
      <Listview
        data={mixed({
          collapsible_groups: true,
          collapsed_groups: "all",
          default_ids: ["x"],
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.getByText("Loose")).toBeInTheDocument();
    expect(screen.queryByText("Apple")).toBeNull(); // the other groups stay shut
  });

  it("show at once when a rerun takes away every group while they were collapsed", () => {
    // useCollapse drops the `null` key in an effect, after the render. The
    // render before it must not draw the flat list's one block collapsed: it
    // has no header to open it with, and the browser could paint the empty
    // frame. The probe reads the DOM in the commit of the rerun itself.
    let shown: boolean | undefined;
    const Probe = () => {
      useLayoutEffect(() => {
        shown = screen.queryByText("Loose") !== null;
      });
      return null;
    };
    const { rerender } = render(
      <>
        <Listview
          data={mixed({ collapsible_groups: true })}
          setStateValue={vi.fn()}
        />
        <Probe />
      </>,
    );
    fireEvent.click(groupHeader("Other"));
    expect(screen.queryByText("Loose")).toBeNull();
    rerender(
      <>
        <Listview
          data={baseData({
            collapsible_groups: true,
            items: [{ id: "x", label: "Loose" }],
          })}
          setStateValue={vi.fn()}
        />
        <Probe />
      </>,
    );
    expect(shown).toBe(true);
  });

  it('start collapsed under "all" when a rerun brings in the first group', () => {
    // In a list without groups the block has no header, so the jump to a
    // default among its rows has nothing to open and must not count as a
    // sighting of the block: the "all" seed applies to it only once a rerun
    // gives it a header.
    const flat = baseData({
      collapsible_groups: true,
      collapsed_groups: "all",
      default_ids: ["x"],
      items: [
        { id: "x", label: "Loose" },
        { id: "y", label: "Free" },
      ],
    });
    const setStateValue = vi.fn();
    const { rerender } = render(
      <Listview data={flat} setStateValue={setStateValue} />,
    );
    expect(screen.getByText("Loose")).toBeInTheDocument();
    rerender(
      <Listview
        data={{
          ...flat,
          items: [...flat.items, { id: "a", label: "Apple", group: "Fruit" }],
        }}
        setStateValue={setStateValue}
      />,
    );
    expect(screen.queryByText("Loose")).toBeNull();
    expect(screen.queryByText("Free")).toBeNull();
    expect(screen.queryByText("Apple")).toBeNull();
  });

  it("stay collapsed across a rerun that changes the groups when only an added entry fills them", async () => {
    // Nothing among the caller's options lacks a group, so the added row alone
    // gives the block its header. useCollapse must still track that block, or
    // the rerun that changes the group set prunes its collapsed state and
    // reopens it.
    const user = userEvent.setup();
    const setStateValue = vi.fn();
    const data = baseData({
      accept_new_options: true,
      selection_mode: "multi",
      collapsible_groups: true,
    });
    const { rerender } = render(
      <Listview data={data} setStateValue={setStateValue} />,
    );
    await user.type(screen.getByTestId("stListviewNewOption"), "Mango");
    await user.keyboard("{Enter}");
    await user.click(groupHeader("Other"));
    expect(screen.queryByText("Mango")).toBeNull();
    rerender(
      <Listview
        data={{
          ...data,
          items: [...data.items, { id: "g", label: "Bread", group: "Grain" }],
        }}
        setStateValue={setStateValue}
      />,
    );
    expect(groupItem("Other")).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Mango")).toBeNull();
  });
});

// ── A group named like ungrouped_label ──────────────────────────────────────

describe("a group named like ungrouped_label", () => {
  // Its options and the options without a group share ONE block under that
  // header: two headers with the same text could not be told apart.
  const headers = () =>
    screen.getAllByTestId("stListviewGroup").map((h) => h.textContent);
  const rows = () => screen.getAllByRole("option").map((o) => o.textContent);
  const sharing = (overrides: Partial<ListviewData> = {}) =>
    baseData({
      items: [
        { id: "o", label: "Odd", group: "Other" },
        { id: "a", label: "Apple", group: "Fruit" },
        { id: "x", label: "Loose" },
      ],
      ...overrides,
    });

  it("shares one block with the options without a group, last", () => {
    render(<Listview data={sharing()} setStateValue={vi.fn()} />);
    expect(headers()).toEqual(["Fruit(1)", "Other(2)"]);
    expect(rows()).toEqual(["Apple", "Odd", "Loose"]);
    const groups = within(screen.getByRole("listbox")).getAllByRole("group");
    expect(groups.map((g) => g.getAttribute("aria-label"))).toEqual([
      "Fruit",
      "Other",
    ]);
  });

  it("stays apart under another ungrouped_label", () => {
    render(
      <Listview
        data={sharing({ ungrouped_label: "N/A" })}
        setStateValue={vi.fn()}
      />,
    );
    expect(headers()).toEqual(["Other(1)", "Fruit(1)", "N/A(1)"]);
  });

  it("takes added entries into the shared block", async () => {
    const user = userEvent.setup();
    render(
      <Listview
        data={sharing({ accept_new_options: true, selection_mode: "multi" })}
        setStateValue={vi.fn()}
      />,
    );
    await user.type(screen.getByTestId("stListviewNewOption"), "new");
    await user.keyboard("{Enter}");
    expect(headers()).toEqual(["Fruit(1)", "Other(3)"]);
    expect(rows()).toEqual(["Apple", "Odd", "Loose", "new"]);
  });

  it('heads a list whose only group it is, and collapses under "all"', () => {
    render(
      <Listview
        data={baseData({
          collapsible_groups: true,
          collapsed_groups: "all",
          items: [
            { id: "o", label: "Odd", group: "Other" },
            { id: "p", label: "Pear", group: "Other" },
          ],
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(headers()).toEqual(["Other(2)"]);
    expect(screen.queryByText("Odd")).toBeNull();
  });

  it("opens the shared block for a typed label among its rows", () => {
    render(
      <Listview
        data={sharing({
          accept_new_options: true,
          selection_mode: "multi",
          collapsible_groups: true,
          collapsed_groups: "all",
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.queryByText("Odd")).toBeNull();
    const input = screen.getByTestId("stListviewNewOption");
    fireEvent.change(input, { target: { value: "odd" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(groupItem("Other")).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Odd")).toBeInTheDocument();
  });

  it("opens the shared block for a jump to a default among its rows", () => {
    render(
      <Listview
        data={sharing({
          collapsible_groups: true,
          collapsed_groups: "all",
          default_ids: ["o"],
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.getByText("Odd")).toBeInTheDocument();
    expect(screen.getByText("Loose")).toBeInTheDocument(); // same block
    expect(screen.queryByText("Apple")).toBeNull();
  });
});

// ── Position in the set (aria-posinset / aria-setsize) ──────────────────────

describe("position in the set", () => {
  // The browser leaves the rows of a skipped render chunk out of the
  // accessibility tree, so every row reports its place in the WHOLE list and
  // the row count itself. Both depend on the items only: a search or a click
  // must not change them (or re-render the rows).
  const positions = () =>
    screen
      .getAllByRole("option")
      .map((o) => [
        o.textContent,
        o.getAttribute("aria-posinset"),
        o.getAttribute("aria-setsize"),
      ]);

  it("numbers the rows in render order and counts every row, disabled ones too", () => {
    render(<Listview data={makeData()} setStateValue={vi.fn()} />);
    expect(positions()).toEqual([
      ["Apple", "1", "4"],
      ["Banana", "2", "4"],
      ["Carrot", "3", "4"],
      ["Disabled", "4", "4"],
    ]);
  });

  it("follows the rendered order when groups interleave in options", () => {
    // Grouping renders Fruit's rows together, so Banana is shown second
    // although it is the third option.
    render(
      <Listview
        data={baseData({
          items: [
            { id: "a", label: "Apple", group: "Fruit" },
            { id: "c", label: "Carrot", group: "Veg" },
            { id: "b", label: "Banana", group: "Fruit" },
          ],
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(positions()).toEqual([
      ["Apple", "1", "3"],
      ["Banana", "2", "3"],
      ["Carrot", "3", "3"],
    ]);
  });

  it("numbers an option without a group after the groups it renders below", () => {
    render(
      <Listview
        data={baseData({
          items: [
            { id: "x", label: "Loose" },
            { id: "a", label: "Apple", group: "Fruit" },
          ],
        })}
        setStateValue={vi.fn()}
      />,
    );
    expect(positions()).toEqual([
      ["Apple", "1", "2"],
      ["Loose", "2", "2"],
    ]);
  });

  it("keeps each row's place in the whole list while a search narrows it", () => {
    render(
      <Listview
        data={makeData({ enable_search: true })}
        setStateValue={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByTestId("stListviewSearch"), {
      target: { value: "car" },
    });
    expect(positions()).toEqual([["Carrot", "3", "4"]]);
  });

  it("keeps the numbers when a click selects a row", async () => {
    const user = userEvent.setup();
    render(<Listview data={makeData()} setStateValue={vi.fn()} />);
    await user.click(screen.getByText("Banana"));
    expect(
      screen.getByText("Banana").closest('[role="option"]'),
    ).toHaveAttribute("aria-selected", "true");
    expect(positions()).toEqual([
      ["Apple", "1", "4"],
      ["Banana", "2", "4"],
      ["Carrot", "3", "4"],
      ["Disabled", "4", "4"],
    ]);
  });

  it("puts an added option last and counts it", async () => {
    const user = userEvent.setup();
    render(
      <Listview
        data={makeData({
          accept_new_options: true,
          new_option_kind: "str",
          selection_mode: "multi",
        })}
        setStateValue={vi.fn()}
      />,
    );
    await user.type(screen.getByTestId("stListviewNewOption"), "Mango");
    await user.keyboard("{Enter}");
    expect(positions()).toEqual([
      ["Apple", "1", "5"],
      ["Banana", "2", "5"],
      ["Carrot", "3", "5"],
      ["Disabled", "4", "5"],
      ["Mango", "5", "5"],
    ]);
  });
});

describe("row height for the skipped chunks' size estimate", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("publishes the first row's height on the listbox and keeps it across a rerun", () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
      height: 35.5,
    } as DOMRect);
    const { rerender } = render(
      <Listview data={makeData()} setStateValue={vi.fn()} />,
    );
    const listbox = screen.getByRole("listbox");
    expect(listbox.style.getPropertyValue("--listview-row-height")).toBe(
      "35.5px",
    );
    // a rerun that restyles the container root leaves the listbox alone
    rerender(
      <Listview
        data={makeData({ height: 480, item_height: 44 })}
        setStateValue={vi.fn()}
      />,
    );
    expect(listbox.style.getPropertyValue("--listview-row-height")).toBe(
      "35.5px",
    );
  });

  it("measures a row of a tree too", () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
      height: 35.5,
    } as DOMRect);
    render(
      <Listview
        data={makeData({ collapsible_groups: true })}
        setStateValue={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("tree").style.getPropertyValue("--listview-row-height"),
    ).toBe("35.5px");
  });
});

// ── Accessible name (WCAG 4.1.2) ─────────────────────────────────────────────

describe("listbox accessible name", () => {
  it("names the listbox from the widget label in every label_visibility", () => {
    // The visible label is deliberately aria-hidden, and the help trigger names
    // only itself (and is absent without help / outside "visible"), so without
    // aria-labelledby a screen reader announced just "list box, 4 items".
    for (const visibility of ["visible", "hidden", "collapsed"] as const) {
      for (const help of [null, "Some help"]) {
        const { unmount } = render(
          <Listview
            data={makeData({ label_visibility: visibility, help })}
            setStateValue={vi.fn()}
          />,
        );
        expect(screen.getByRole("listbox")).toHaveAccessibleName("Pick one");
        unmount();
      }
    }
  });

  it("uses the RENDERED markdown of the label, not its source", () => {
    render(
      <Listview
        data={makeData({ label: "**Pick** a :red[fruit]" })}
        setStateValue={vi.fn()}
      />,
    );
    expect(screen.getByRole("listbox")).toHaveAccessibleName("Pick a fruit");
  });

  it("names the listbox by the literal text of a code label", () => {
    // The label renders "*" in a code chip; stripping the code span's
    // markers took the "*" with them and left the widget unnamed.
    for (const visibility of ["visible", "hidden", "collapsed"] as const) {
      const { unmount } = render(
        <Listview
          data={makeData({ label: "`*`", label_visibility: visibility })}
          setStateValue={vi.fn()}
        />,
      );
      expect(screen.getByRole("listbox")).toHaveAccessibleName("*");
      unmount();
    }
  });

  it("names the help trigger by the literal text of a code label", () => {
    render(
      <Listview
        data={makeData({ label: "`*`", help: "Some help" })}
        setStateValue={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Help for *" }),
    ).toBeInTheDocument();
  });

  it("points at the label's screen-reader copy, which is aria-hidden", () => {
    const { container } = render(
      <Listview data={makeData()} setStateValue={vi.fn()} />,
    );
    const labelledBy = screen
      .getByRole("listbox")
      .getAttribute("aria-labelledby") as string;
    const span = container.querySelector(`#${labelledBy}`) as HTMLElement;
    expect(span.className).toContain("listview-widget-label__a11y-name");
    // aria-hidden, so the name is announced once (as the listbox's), not twice —
    // and the visible copy is aria-hidden too, so neither is loose text.
    expect(span.getAttribute("aria-hidden")).toBe("true");
    expect(
      (
        container.querySelector(".listview-widget-label__text") as HTMLElement
      ).getAttribute("aria-hidden"),
    ).toBe("true");
  });
});

// ── Scroll containment: the list body only ───────────────────────────────────

describe("keyboard scroll stays inside the list body", () => {
  function setup(
    scrollTop: number,
    row: string,
    top: number,
    { header = 0, data = baseData() } = {},
  ) {
    const { container } = render(
      <Listview data={data} setStateValue={vi.fn()} />,
    );
    const body = container.querySelector(".listview-body") as HTMLElement;
    stubGeometry(body, rowFor(row), {
      frame: 100,
      top,
      height: 20,
      scrollTop,
      header,
    });
    return body;
  }

  it("brings a row above the frame in beneath its sticky group header", () => {
    // Regression: .listview-group-header is position: sticky; top: 0, so it
    // paints over the top of the scrollport. Scrolling a row's top edge to the
    // frame's top edge parked the focused row exactly under that header —
    // ArrowUp / Home focused a row the user could not see. The row must land
    // just below the header instead.
    const body = setup(200, "Apple", 50, { header: 30 });
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Home" });
    expect(body.scrollTop).toBe(20); // 50 - 30
  });

  it("treats a row hidden under the sticky header as out of view", () => {
    // Inside the frame by the numbers (top 110 vs scrollTop 100), but the first
    // 30px of the frame are the stuck header, so the row is covered.
    const body = setup(100, "Apple", 110, { header: 30 });
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Home" });
    expect(body.scrollTop).toBe(80); // 110 - 30
  });

  it("uses the plain frame edge for an ungrouped row (no sticky header)", () => {
    const data = baseData({
      items: [
        { id: "apple", label: "Apple" },
        { id: "banana", label: "Banana" },
        { id: "carrot", label: "Carrot" },
      ],
    });
    const body = setup(200, "Apple", 50, { header: 30, data });
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Home" });
    expect(body.scrollTop).toBe(50);
  });

  it("scrolls THIS instance's row when a sibling instance in the document shares the id", () => {
    // The row lookup goes through the tree scope's id map. In production each
    // instance owns a ShadowRoot, so that is per-instance; in a light-DOM mount
    // (this test tree, or isolate_styles=False) two same-id rows share one
    // document and getElementById answers with the FIRST instance's row. The
    // lookup must notice that hit is outside this body and fall back to this
    // body's own rows, rather than measuring — or skipping — the wrong widget.
    const first = render(
      <Listview data={baseData()} setStateValue={vi.fn()} />,
    );
    const second = render(
      <Listview data={baseData()} setStateValue={vi.fn()} />,
    );
    const firstBody = first.container.querySelector(
      ".listview-body",
    ) as HTMLElement;
    const secondBody = second.container.querySelector(
      ".listview-body",
    ) as HTMLElement;
    const secondRow = within(second.container)
      .getByText("Carrot")
      .closest('[role="option"]') as HTMLElement;
    stubGeometry(secondBody, secondRow, { frame: 100, top: 260, height: 20 });
    fireEvent.keyDown(within(second.container).getByRole("listbox"), {
      key: "End",
    });
    expect(secondBody.scrollTop).toBe(180); // 260 + 20 - 100
    expect(firstBody.scrollTop).toBe(0);
  });

  it("finds the row in a list that is not attached to a document", () => {
    // The renderer can be invoked on a detached host. A detached subtree's root
    // node is its topmost element, which has no getElementById, so the lookup
    // scans the body's own rows.
    const container = document.createElement("div");
    render(<Listview data={baseData()} setStateValue={vi.fn()} />, {
      container,
    });
    const body = container.querySelector(".listview-body") as HTMLElement;
    const carrot = within(container)
      .getByText("Carrot")
      .closest('[role="option"]') as HTMLElement;
    stubGeometry(body, carrot, { frame: 100, top: 260, height: 20 });
    fireEvent.keyDown(within(container).getByRole("listbox"), { key: "End" });
    expect(body.scrollTop).toBe(180); // 260 + 20 - 100
  });

  it("brings a row below the frame in by its bottom edge", () => {
    const body = setup(0, "Carrot", 260);
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "End" });
    expect(body.scrollTop).toBe(180); // 260 + 20 - 100
  });

  describe("while the row's chunk is forgetting its remembered height", () => {
    // useResetChunkHeights hides a skipped chunk whose rows changed for two
    // frames (content-visibility: hidden, class listview-chunk--forget), and a
    // row inside hidden content reports no geometry. A jump to a new default
    // inside such a chunk, on the rerun that changed it, therefore has to wait
    // until the class is gone before it measures the row, or it scrolls to
    // wherever a zero rect puts it.
    const { nextFrame } = queueFrames();
    const FORGET = "listview-chunk--forget";

    it("measures the row only once its chunk has forgotten", () => {
      const body = setup(0, "Carrot", 260);
      const chunk = rowFor("Carrot").parentElement as HTMLElement;
      chunk.classList.add(FORGET);
      fireEvent.keyDown(screen.getByRole("listbox"), { key: "End" });
      nextFrame();
      expect(body.scrollTop).toBe(0); // hidden: not measured
      nextFrame();
      expect(body.scrollTop).toBe(0); // still hidden
      chunk.classList.remove(FORGET);
      nextFrame();
      expect(body.scrollTop).toBe(180); // 260 + 20 - 100
    });

    it("gives up waiting after four frames and measures anyway", () => {
      // The class never stays longer than two frames; the bound only keeps a
      // stuck class from parking the scroll forever.
      const body = setup(0, "Carrot", 260);
      (rowFor("Carrot").parentElement as HTMLElement).classList.add(FORGET);
      fireEvent.keyDown(screen.getByRole("listbox"), { key: "End" });
      for (let frame = 1; frame <= 4; frame += 1) {
        nextFrame();
        expect(body.scrollTop).toBe(0);
      }
      nextFrame();
      expect(body.scrollTop).toBe(180);
    });

    it("scrolls at once when the chunk is not forgetting", () => {
      const body = setup(0, "Carrot", 260);
      fireEvent.keyDown(screen.getByRole("listbox"), { key: "End" });
      nextFrame();
      expect(body.scrollTop).toBe(180);
    });
  });

  it("brings a row above the frame in by its top edge", () => {
    const body = setup(200, "Apple", 50);
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Home" });
    expect(body.scrollTop).toBe(50);
  });

  it("leaves an already-visible row exactly where it is", () => {
    const body = setup(100, "Apple", 110);
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Home" });
    expect(body.scrollTop).toBe(100);
  });

  it("never calls scrollIntoView (which would scroll the Streamlit page too)", () => {
    const scrollSpy = vi
      .spyOn(Element.prototype, "scrollIntoView")
      .mockImplementation(() => {});
    const body = setup(0, "Carrot", 260);
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "End" });
    expect(body.scrollTop).toBe(180);
    expect(scrollSpy).not.toHaveBeenCalled();
    scrollSpy.mockRestore();
  });
});

describe("keyboard scroll to a group header", () => {
  // A header is sticky: it shows at the top of the frame while any row of its
  // group does. A key that lands on a header therefore scrolls only when the
  // header's group lies wholly outside the frame. The frame is 100 px, the
  // header 30 px.
  function setup(scrollTop: number) {
    const { container, rerender } = render(
      <Listview
        data={baseData({ collapsible_groups: true })}
        setStateValue={vi.fn()}
      />,
    );
    const body = container.querySelector(".listview-body") as HTMLElement;
    Object.defineProperty(body, "clientHeight", {
      value: 100,
      configurable: true,
    });
    body.style.overflowY = "auto";
    body.scrollTop = scrollTop;
    body.getBoundingClientRect = () => ({ top: 0, height: 100 }) as DOMRect;
    // The group's block at `top` (content coordinates), `height` px tall.
    const place = (group: string, top: number, height: number) => {
      groupItem(group).getBoundingClientRect = () =>
        ({ top: top - body.scrollTop, height }) as DOMRect;
      groupHeader(group).getBoundingClientRect = () =>
        ({ top: 0, height: 30 }) as DOMRect;
    };
    const press = (key: string) =>
      fireEvent.keyDown(screen.getByRole("tree"), { key });
    return { body, place, press, rerender };
  }

  it("brings a header below the frame in by its bottom edge", () => {
    const { body, place, press } = setup(0);
    press("End"); // Carrot, the last row
    place("Veg", 260, 50);
    press("ArrowUp"); // Veg's header
    expect(body.scrollTop).toBe(190); // 260 + 30 - 100
  });

  it("brings a group scrolled away above back to the frame's top", () => {
    const { body, place, press } = setup(200);
    place("Fruit", 0, 80);
    press("Home");
    expect(body.scrollTop).toBe(0);
  });

  it("leaves a header alone while its group shows in the frame", () => {
    // Veg starts above the frame's top edge, but its rows reach into the
    // frame, so its header is stuck at the top.
    const { body, place, press } = setup(100);
    press("End");
    place("Veg", 60, 200);
    press("ArrowUp");
    expect(body.scrollTop).toBe(100);
  });

  describe("when a rerun takes the header away before the frame", () => {
    const { nextFrame } = queueFrames();

    it("scrolls nothing", () => {
      const { body, press, rerender } = setup(40);
      press("ArrowDown"); // Fruit's header; the scroll waits for a frame
      rerender(
        <Listview
          data={baseData({
            collapsible_groups: true,
            items: [{ id: "carrot", label: "Carrot", group: "Veg" }],
          })}
          setStateValue={vi.fn()}
        />,
      );
      nextFrame();
      expect(body.scrollTop).toBe(40);
    });
  });

  it("finds a row in a tree that is not attached to a document", () => {
    // The fallback scan looks for rows by class, so it finds a treeitem as it
    // finds an option.
    const container = document.createElement("div");
    render(
      <Listview
        data={baseData({ collapsible_groups: true })}
        setStateValue={vi.fn()}
      />,
      { container },
    );
    const body = container.querySelector(".listview-body") as HTMLElement;
    const carrot = within(container)
      .getByText("Carrot")
      .closest('[role="treeitem"]') as HTMLElement;
    stubGeometry(body, carrot, { frame: 100, top: 260, height: 20 });
    fireEvent.keyDown(within(container).getByRole("tree"), { key: "End" });
    expect(body.scrollTop).toBe(180); // 260 + 20 - 100
  });
});

describe("a click in the frame's empty space", () => {
  // A list shorter than `height` leaves empty space below its last row. That
  // space is .listview-body itself, which is not focusable, so a click there
  // moved focus nowhere and the frame never lit up in the primary color —
  // st.text_area focuses on the very same click. The body forwards it.
  const bodyOf = (container: HTMLElement) =>
    container.querySelector(".listview-body") as HTMLElement;

  it("focuses the listbox", () => {
    const { container } = render(
      <Listview data={makeData()} setStateValue={vi.fn()} />,
    );
    fireEvent.click(bodyOf(container));
    expect(document.activeElement).toBe(screen.getByRole("listbox"));
  });

  it("leaves a click on a child alone, so the search field keeps its caret", () => {
    // The in-flow search box sits INSIDE the body: forwarding every click that
    // bubbles up would pull focus out of the input the user just clicked into.
    render(
      <Listview
        data={makeData({ enable_search: true })}
        setStateValue={vi.fn()}
      />,
    );
    const input = screen.getByRole("searchbox");
    input.focus();
    fireEvent.click(input);
    expect(document.activeElement).toBe(input);
  });

  it("does not focus a disabled widget", () => {
    const { container } = render(
      <Listview data={makeData({ disabled: true })} setStateValue={vi.fn()} />,
    );
    fireEvent.click(bodyOf(container));
    expect(document.activeElement).not.toBe(screen.getByRole("listbox"));
  });
});

describe("removing an added entry", () => {
  function setup(overrides: Partial<ListviewData> = {}) {
    const setStateValue = vi.fn();
    const dataFor = (more: Partial<ListviewData> = {}) =>
      baseData({
        accept_new_options: true,
        selection_mode: "multi",
        ...overrides,
        ...more,
      });
    const view = render(
      <Listview data={dataFor()} setStateValue={setStateValue} />,
    );
    /** A Streamlit rerun with other parameters. */
    const rerun = (more: Partial<ListviewData>) =>
      view.rerender(
        <Listview data={dataFor(more)} setStateValue={setStateValue} />,
      );
    return { ...view, setStateValue, rerun };
  }
  function add(text: string) {
    const field = screen.getByTestId("stListviewNewOption");
    fireEvent.change(field, { target: { value: text } });
    fireEvent.keyDown(field, { key: "Enter" });
  }
  const listbox = () => screen.getByRole("listbox");
  /** Keys on the list. End focuses the last row, the newest added entry. */
  function press(...keys: string[]) {
    for (const key of keys) {
      fireEvent.keyDown(listbox(), { key });
    }
  }
  const row = (id: string) => screen.queryByTestId(`stListviewOption-${id}`);

  it("removes a selected entry and deselects it once", () => {
    const { setStateValue } = setup();
    add("Manog");
    press("End", "Delete");
    expect(row("Manog")).toBeNull();
    expect(setStateValue.mock.calls).toEqual([
      ["selection", ["Manog"]],
      ["selection", []],
    ]);
  });

  it("keeps the rest of the selection in order", () => {
    const { setStateValue } = setup();
    fireEvent.click(row("banana")!);
    add("Manog");
    fireEvent.click(row("apple")!);
    press("End", "Delete");
    expect(setStateValue).toHaveBeenLastCalledWith("selection", [
      "banana",
      "apple",
    ]);
  });

  it("removes a deselected entry without a rerun", () => {
    const { setStateValue } = setup();
    add("Manog");
    fireEvent.click(row("Manog")!); // focuses and deselects it
    setStateValue.mockClear();
    press("Delete");
    expect(row("Manog")).toBeNull();
    expect(setStateValue).not.toHaveBeenCalled();
  });

  it("removes an entry that only default names", () => {
    const { setStateValue } = setup({ default_ids: ["Kiwi"] });
    press("End", "Delete");
    expect(row("Kiwi")).toBeNull();
    expect(setStateValue.mock.calls).toEqual([["selection", []]]);
  });

  it("removes a selected option that left options", () => {
    const { setStateValue, rerun } = setup();
    fireEvent.click(row("apple")!);
    rerun({ items: [{ id: "banana", label: "Banana", group: "Fruit" }] });
    expect(row("apple")).toHaveTextContent("apple"); // now an added entry
    press("End", "Delete");
    expect(row("apple")).toBeNull();
    expect(setStateValue).toHaveBeenLastCalledWith("selection", []);
  });

  it("does not bring the entry back on a rerun", () => {
    const { rerun } = setup();
    add("Manog");
    rerun({ state_selection: ["Manog"] });
    press("End", "Delete");
    rerun({ state_selection: [] });
    expect(row("Manog")).toBeNull();
  });

  it("adds a removed entry again", () => {
    setup();
    add("Mango");
    press("End", "Delete");
    expect(row("Mango")).toBeNull();
    add("Mango");
    expect(row("Mango")).toHaveAttribute("aria-selected", "true");
  });

  it("stays away once the app stored the entry and deleted it again", () => {
    // Its row became the app's option, so the app decides about it.
    const { rerun } = setup();
    add("Kiwi");
    rerun({ items: [{ id: "Kiwi", label: "Kiwi" }] });
    fireEvent.click(row("Kiwi")!); // deselects it
    rerun({});
    expect(row("Kiwi")).toBeNull();
  });

  it("keeps the search and moves to a matching row", () => {
    setup({ enable_search: true });
    add("Mango");
    add("Pear");
    add("Mandarin");
    const field = screen.getByTestId("stListviewSearch");
    fireEvent.change(field, { target: { value: "an" } });
    press("End", "ArrowUp", "Delete");
    expect(field).toHaveValue("an");
    expect(rowTexts()).toEqual(["Banana", "Mandarin"]);
    expect(listbox()).toHaveAttribute(
      "aria-activedescendant",
      row("Mandarin")!.id,
    );
  });

  it("leaves a row alone when Backspace edits the search", () => {
    setup({ enable_search: true });
    add("Mango");
    press("End");
    const field = screen.getByTestId("stListviewSearch");
    fireEvent.keyDown(field, { key: "Backspace" });
    expect(row("Mango")).toBeInTheDocument();
  });

  it("shows the placeholder after the only row", () => {
    setup({ items: [], placeholder: "Nothing here" });
    add("Mango");
    press("End", "Delete");
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    press("ArrowDown", "Delete");
    expect(listbox()).not.toHaveAttribute("aria-activedescendant");
  });

  it("leaves an option alone", () => {
    const { setStateValue } = setup();
    press("Home", "Delete", "Backspace");
    expect(row("apple")).toBeInTheDocument();
    expect(setStateValue).not.toHaveBeenCalled();
  });

  it("ignores the keys while the listview is disabled", () => {
    const { rerun } = setup();
    add("Mango");
    press("End");
    rerun({ disabled: true });
    press("Delete");
    expect(row("Mango")).toBeInTheDocument();
  });

  describe("with the × on the row", () => {
    const removeOf = (id: string) =>
      screen.queryByTestId(`stListviewRemoveOption-${id}`);
    /** A press and a click with the click count the browser gives both. */
    function click(target: Element, detail = 1) {
      fireEvent.mouseDown(target, { detail });
      fireEvent.click(target, { detail });
    }

    it("shows a × on the rows that are not in options only", () => {
      setup({ default_ids: ["Kiwi"] });
      add("Manog");
      expect(
        screen
          .getAllByTestId(/^stListviewRemoveOption-/)
          .map((remove) => remove.dataset["testid"]),
      ).toEqual([
        "stListviewRemoveOption-Kiwi",
        "stListviewRemoveOption-Manog",
      ]);
    });

    it("drops the × once the entry is an option", () => {
      const { rerun } = setup();
      add("Manog");
      rerun({ items: [{ id: "Manog", label: "Manog" }] });
      expect(row("Manog")).toBeInTheDocument();
      expect(removeOf("Manog")).toBeNull();
    });

    it("describes the row with the text", () => {
      const { rerun } = setup();
      add("Manog");
      expect(row("Manog")).toHaveAccessibleDescription("Remove (Delete key)");
      expect(row("apple")).not.toHaveAttribute("aria-describedby");
      rerun({
        texts: { ...ENGLISH_TEXTS, remove_option: "Entfernen (Entf-Taste)" },
      });
      expect(row("Manog")).toHaveAccessibleDescription(
        "Entfernen (Entf-Taste)",
      );
      expect(removeOf("Manog")).toHaveAttribute(
        "title",
        "Entfernen (Entf-Taste)",
      );
    });

    it("keeps the footer right below the list", () => {
      // listview.css drops the list's bottom border by this adjacency.
      const { container } = setup();
      add("Manog");
      expect(
        container.querySelector(".listview-body")!.nextElementSibling,
      ).toHaveClass("listview-footer");
    });

    it("a click on the × removes the row and focuses its neighbor", () => {
      const { setStateValue } = setup();
      add("Manog");
      add("Pear");
      click(removeOf("Manog")!);
      expect(row("Manog")).toBeNull();
      expect(setStateValue).toHaveBeenLastCalledWith("selection", ["Pear"]);
      expect(listbox()).toHaveAttribute(
        "aria-activedescendant",
        row("Pear")!.id,
      );
    });

    it("a press on the × that slides off does nothing", () => {
      // The browser sends the click to the element around both places.
      const { setStateValue } = setup();
      add("Manog");
      setStateValue.mockClear();
      fireEvent.mouseDown(removeOf("Manog")!, { detail: 1 });
      fireEvent.click(row("Manog")!, { detail: 1 });
      expect(row("Manog")).toHaveAttribute("aria-selected", "true");
      expect(setStateValue).not.toHaveBeenCalled();
      click(row("Manog")!); // the next click counts again
      expect(row("Manog")).toHaveAttribute("aria-selected", "false");
    });

    it("a click without a press counts after a press that left the list", () => {
      // Assistive technology clicks without a press: element.click().
      setup();
      add("Manog");
      fireEvent.mouseDown(removeOf("Manog")!, { detail: 1 });
      fireEvent.click(row("Manog")!, { detail: 0 });
      expect(row("Manog")).toHaveAttribute("aria-selected", "false");
    });

    it("the second press after a click on the × marks no text", () => {
      setup();
      add("Manog");
      click(removeOf("Manog")!);
      // fireEvent returns false once a handler prevented the default.
      expect(fireEvent.mouseDown(row("apple")!, { detail: 2 })).toBe(false);
    });

    it("the second click of a double-click removes nothing", () => {
      // The next row moves under the pointer once the first one is gone.
      setup();
      add("Manog");
      add("Pear");
      click(removeOf("Manog")!);
      click(removeOf("Pear")!, 2);
      expect(row("Pear")).toBeInTheDocument();
    });

    it("the second click selects no row", () => {
      setup();
      add("Manog");
      click(removeOf("Manog")!);
      click(row("apple")!, 2);
      expect(row("apple")).toHaveAttribute("aria-selected", "false");
    });

    it("the second click on a header after a × toggles no group", () => {
      const { container } = setup({ collapsible_groups: true });
      add("Manog");
      click(removeOf("Manog")!);
      click(container.querySelector(".listview-group-header")!, 2);
      expect(row("apple")).toBeInTheDocument();
      expect(row("carrot")).toBeInTheDocument();
    });

    it("a third click removes again", () => {
      setup();
      add("Manog");
      add("Pear");
      click(removeOf("Manog")!);
      click(removeOf("Pear")!, 2);
      click(removeOf("Pear")!, 3);
      expect(row("Pear")).toBeNull();
    });

    it("removes a muted entry at the cap", () => {
      const { setStateValue } = setup({ max_selections: 1 });
      add("Manog");
      click(row("Manog")!); // deselects it
      click(row("apple")!);
      expect(row("Manog")).toHaveClass("listview-item--muted");
      setStateValue.mockClear();
      click(removeOf("Manog")!);
      expect(row("Manog")).toBeNull();
      expect(setStateValue).not.toHaveBeenCalled();
    });

    it("shows no × while the listview is disabled", () => {
      const { rerun } = setup();
      add("Manog");
      rerun({ disabled: true });
      expect(row("Manog")).toBeInTheDocument();
      expect(removeOf("Manog")).toBeNull();
      expect(row("Manog")).not.toHaveAttribute("aria-describedby");
    });
  });
});

describe("row icons", () => {
  const table = { kind: "material", value: "table" } as const;

  function setup(overrides: Partial<ListviewData> = {}) {
    render(
      <Listview
        data={makeData({
          items: [
            { id: "orders", label: "Orders", icon: "t" },
            { id: "notes", label: "Notes" },
          ],
          icons: { t: table },
          ...overrides,
        })}
        setStateValue={vi.fn()}
      />,
    );
    return screen.getByTestId("stListview");
  }

  it("draws the icon that the option names", () => {
    setup();
    expect(screen.getByTestId("stListviewOptionIcon-orders")).toHaveTextContent(
      "table",
    );
    expect(screen.queryByTestId("stListviewOptionIcon-notes")).toBeNull();
  });

  it("keeps the space for an icon once any option has one", async () => {
    const root = setup({ enable_search: true });
    expect(root).toHaveClass("listview--icons");
    await userEvent
      .setup()
      .type(screen.getByTestId("stListviewSearch"), "notes");
    expect(screen.queryByText("Orders")).toBeNull();
    expect(root).toHaveClass("listview--icons");
  });

  it("keeps no space in a list without icons", () => {
    const root = setup({ items: [{ id: "a", label: "Apple" }], icons: {} });
    expect(root).not.toHaveClass("listview--icons");
  });

  it("shows no icon on an added entry", async () => {
    setup({ accept_new_options: true });
    const user = userEvent.setup();
    await user.type(screen.getByTestId("stListviewNewOption"), "Mango{Enter}");
    expect(screen.getByTestId("stListviewOption-Mango")).toBeInTheDocument();
    expect(screen.queryByTestId("stListviewOptionIcon-Mango")).toBeNull();
  });
});
