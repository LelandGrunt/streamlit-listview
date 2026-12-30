# Toggle All Groups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A double-click on a group header opens or closes every group of the list, and Shift+← and Shift+→ do the same on the keyboard.

**Architecture:** `useCollapse` gets `setAll`, which sets the state of all groups at once. `useKeyboardNav` calls it for the two keys. A new hook, `useHeaderClicks`, remembers the header that the first click toggled and catches the second click in the capture phase of the scroll frame, before a row, another header or the search field can take it.

**Tech Stack:** React 19, TypeScript, vitest with Testing Library, Playwright e2e on Streamlit 1.69.

**Spec:** `docs/superpowers/specs/2026-12-29-toggle-all-groups-design.md`

## Global Constraints

- Commands run from the repository root. Python commands go through `uv run --extra devel` and take `LISTVIEW_SKIP_NPM_BUILD=1` after a fresh `npm --prefix streamlit_listview/frontend run build`.
- `npm test` enforces 100 % statements, branches, functions and lines. It needs a built bundle, so build first.
- No new parameter, no new text, no change to `listview.css` and no change to the payload.
- A double-click selects no row, calls no `on_change` and starts no Streamlit rerun. A single click toggles its group without a delay.
- A function stays at a cyclomatic complexity of 10 or below.
- Never pass `--no-verify`. Fix what a pre-commit hook reports.
- Docs follow the repository's writing rule (Strunk & White). The changelog addresses a Python user.

## Review Focus

- A click without a click count (`event.detail` 0, as `element.click()` and some assistive technology send): two of them toggle one group twice and leave the others alone.
- Two separate clicks on one header (`event.detail` 1 twice): the group closes and opens again, and the others keep their state.
- A rerun that removes the clicked group between the two clicks: the remaining groups take the state, and nothing throws.
- A header half pushed out of the frame by the next group: after the double-click it shows in full at the frame's top.
- `collapsible_groups=True` with options that name no group: the list stays a listbox, and Shift+← and Shift+→ do nothing.

---

### Task 1: Open or close all groups with Shift and an arrow key

**Files:**

- Modify: `streamlit_listview/frontend/src/hooks/useCollapse.ts`
- Modify: `streamlit_listview/frontend/src/hooks/useKeyboardNav.ts`
- Modify: `streamlit_listview/frontend/src/Listview.tsx` (the `useKeyboardNav` call)
- Modify: `README.md` (*Keyboard*), `streamlit_listview/frontend/CLAUDE.md` (*Collapsible groups make a tree*)
- Test: `useCollapse.test.ts` and `useKeyboardNav.test.ts` in `src/hooks/`, `src/Listview.test.tsx`

**Interfaces:**

- Produces: `UseCollapseResult.setAll: (collapsed: boolean) => void`. `true` closes every key in `groupKeys`, `null` included; `false` opens them all.
- Produces: two optional fields of `UseKeyboardNavArgs`:
  - `onSetAllGroups?: ((collapsed: boolean) => void) | undefined`
  - `searching?: boolean`, true while a search shows the rows of closed groups too.

- [ ] **Step 1: Record the visual baseline before any change**

```sh
npm --prefix streamlit_listview/frontend run build
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel python scripts/gif/generate.py --all --record bench-results/visual/before
```

Expected: `bench-results/visual/before/meta.json` exists.

- [ ] **Step 2: Write the failing `useCollapse` tests**

```ts
it("setAll closes and opens every group, the block without one included", () => {
  const { result } = renderHook(() =>
    useCollapse({
      collapsibleGroups: true,
      collapsedGroups: ["Fruit"],
      groupKeys: KEYS, // a module constant: ["Fruit", "Vegetable", null]
    }),
  );
  act(() => result.current.setAll(true));
  expect(KEYS.map(result.current.isCollapsed)).toEqual([true, true, true]);
  act(() => result.current.setAll(false));
  expect(KEYS.map(result.current.isCollapsed)).toEqual([false, false, false]);
});

it("a group that arrives after setAll takes its state from collapsedGroups", () => {
  const { result, rerender } = renderHook(
    ({ groupKeys }) =>
      useCollapse({ collapsibleGroups: true, collapsedGroups: null, groupKeys }),
    { initialProps: { groupKeys: ["Fruit"] as GroupKey[] } },
  );
  act(() => result.current.setAll(true));
  rerender({ groupKeys: ["Fruit", "Fish"] });
  expect(result.current.isCollapsed("Fruit")).toBe(true);
  expect(result.current.isCollapsed("Fish")).toBe(false);
});
```

- [ ] **Step 3: Write the failing `useKeyboardNav` tests**

In `describe("group headers in a tree")`, give `keyEvent` and `press` a second parameter `shiftKey = false`, and add `onSetAllGroups = vi.fn()` to `setup`. The `nodes` there hold Fruit (open), Veg (closed) and the block without a group.

| Test | Start and key | Expected |
|---|---|---|
| Shift+← on a row closes all groups and moves to its header | focus `cherry` | `onSetAllGroups(true)`, focus `header("Fruit")`, `scrollToGroup("Fruit")` |
| Shift+← on a header keeps the focus | focus header `Fruit` | `onSetAllGroups(true)`, focus unchanged, `scrollToGroup("Fruit")` |
| Shift+→ opens all groups and keeps the focus | focus `cherry` | `onSetAllGroups(false)`, focus `cherry`, `scrollToId("cherry")` |
| Shift+← keeps the focus on a row that a search shows | `searching: true`, focus `cherry` | `onSetAllGroups(true)`, focus `cherry`, `scrollToId("cherry")` |
| Shift+← with nothing focused moves nothing | no focus | `onSetAllGroups(true)`, no focus, no scroll |
| Shift+← without a handler acts as ← | `onSetAllGroups: undefined`, focus `cherry` | focus `header("Fruit")` |

Every row but the last also asserts that `preventDefault` ran and that `onToggleGroup` and `onSelect` did not.

- [ ] **Step 4: Write the failing container tests** in `Listview.test.tsx`, `describe("collapsible groups make a tree")`

```tsx
it("Shift+ArrowLeft closes every group and Shift+ArrowRight opens them", () => {
  const setStateValue = vi.fn();
  render(
    <Listview
      data={makeData({ collapsible_groups: true })}
      setStateValue={setStateValue}
    />,
  );
  const tree = screen.getByRole("tree");
  fireEvent.keyDown(tree, { key: "ArrowLeft", shiftKey: true });
  expect(rowTexts()).toEqual([]);
  fireEvent.keyDown(tree, { key: "ArrowRight", shiftKey: true });
  expect(rowTexts()).toEqual(["Apple", "Banana", "Carrot", "Disabled"]);
  expect(setStateValue).not.toHaveBeenCalled();
});
```

A second test, "Shift and an arrow key do nothing in a list without groups", renders `collapsible_groups: true` with `items: [{ id: "a", label: "Apple" }]`, presses both keys on the `listbox` and expects `rowTexts()` to stay `["Apple"]`.

- [ ] **Step 5: Run the tests to see them fail**

Run in `streamlit_listview/frontend/`: `npx vitest run src/hooks/useCollapse.test.ts src/hooks/useKeyboardNav.test.ts src/Listview.test.tsx`
Expected: the new tests FAIL, except the two that pin today's behavior (no handler, no groups).

- [ ] **Step 6: Implement `setAll` in `useCollapse.ts`**

It replaces the collapsed set with `groupKeys` or with an empty set. Add it to the memoized result object.

- [ ] **Step 7: Implement the two keys in `useKeyboardNav.ts`**

`onKeyDown` handles `event.shiftKey` with ArrowLeft or ArrowRight after the check for an empty `focusable`, and only when `onSetAllGroups` is given. It calls the handler first, then settles the focus. Reuse the `move` action that `arrowLeft` returns for a row: it already moves the focus to the header and scrolls there. Extend the docstring of the hook with both keys.

- [ ] **Step 8: Wire `Listview.tsx`**

Pass `onSetAllGroups: asTree ? collapse.setAll : undefined` and `searching: isFiltering`.

- [ ] **Step 9: Document the keys**

- README, *Keyboard* table, below the row for ←:
  - `Shift` + →: "With `collapsible_groups=True`: opens all groups."
  - `Shift` + ←: "With `collapsible_groups=True`: closes all groups; from a row, moves to the row's group header."
- `frontend/CLAUDE.md`, the bullet on the header as an `aria-hidden` div: name both keys, `onSetAllGroups`, and the rule that the focus stays on a row while a search shows it.

- [ ] **Step 10: Run all frontend checks**

```sh
npm --prefix streamlit_listview/frontend run build
npm --prefix streamlit_listview/frontend test
npm --prefix streamlit_listview/frontend run lint
```

Expected: all pass, 100 % coverage.

- [ ] **Step 11: Commit**

```sh
git add README.md streamlit_listview/frontend
git commit -m "feat(frontend): open or close all groups with Shift and an arrow"
```

### Task 2: Open or close all groups with a double-click

**Files:**

- Create: `streamlit_listview/frontend/src/hooks/useHeaderClicks.ts`
- Modify: `src/hooks/useScrollToId.ts` (`useScrollToGroup`), `src/Listview.tsx`, `src/components/ListviewBody.tsx`, `src/components/GroupBlock.tsx`, `src/components/GroupHeader.tsx`
- Modify: `e2e/app_features.py`, `e2e/conftest.py` (`LISTVIEW_COUNTS["app_features.py"]`: 19 → 20)
- Modify: `README.md`, `CHANGELOG.md`, `streamlit_listview/__init__.py` (docstring), `demo/app.py`, `streamlit_listview/frontend/CLAUDE.md`
- Test: `src/Listview.test.tsx`, `src/components/GroupHeader.test.tsx`, `e2e/test_features.py`

**Interfaces:**

- Consumes: `UseCollapseResult.setAll(collapsed: boolean)` from Task 1.
- Changes: `useScrollToGroup` returns `(group: GroupKey, offset?: number) => void`. With `offset`, it sets `scrollTop` so that the group's block starts `offset` px below the frame's top. Without it, it works as today.
- Changes: `GroupHeaderProps.onToggle?: (event: MouseEvent<HTMLDivElement>) => void` and `GroupBlockProps.onHeaderClick: (group: GroupKey, header: HTMLElement) => void`. `GroupBlock` passes `event.currentTarget`.
- Produces: two props of `ListviewBody`, `onMouseDownCapture` and `onClickCapture`, both `(event: MouseEvent<HTMLDivElement>) => void`. The body attaches neither while the widget is disabled.
- Produces:

```ts
export function useHeaderClicks(args: {
  bodyRef: RefObject<HTMLDivElement | null>;
  collapse: UseCollapseResult;
  setFocusToGroup: (group: GroupKey) => void;
  scrollToGroup: (group: GroupKey, offset?: number) => void;
}): {
  onHeaderClick: (group: GroupKey, header: HTMLElement) => void;
  onMouseDownCapture: (event: MouseEvent<HTMLDivElement>) => void;
  onClickCapture: (event: MouseEvent<HTMLDivElement>) => void;
};
```

- [ ] **Step 1: Write the failing unit tests** in `Listview.test.tsx`, a new `describe("a double-click on a header")`

```tsx
/** Both clicks of a double-click; the second may hit something else. */
function doubleClick(first: Element, second: Element = first): void {
  for (const [detail, target] of [
    [1, first],
    [2, second],
  ] as const) {
    fireEvent.mouseDown(target, { detail });
    fireEvent.click(target, { detail });
  }
}
const expanded = () =>
  screen
    .getAllByTestId("stListviewGroup")
    .map((h) => h.closest('[role="treeitem"]')?.getAttribute("aria-expanded"));
```

The tests render `makeData({ collapsible_groups: true, selection_mode: "multi", … })`. In the table, Fruit and Veg stand for `groupHeader("Fruit")` and `groupHeader("Veg")`, and a list of strings is the value of `expanded()`:

| Test | Action | Expected |
|---|---|---|
| closes every group and opens them again | `doubleClick(Fruit)`, twice | `["false", "false"]`, then `["true", "true"]` |
| gives the others the state of the clicked group | `collapsed_groups: ["Fruit"]`, `doubleClick(Fruit)` | `["true", "true"]` |
| closes the block without a group too | an extra item without a group, `doubleClick(Fruit)` | three times `"false"` |
| belongs to the first header when the second click hits another | `doubleClick(Fruit, Veg)` | `["false", "false"]` |
| selects no row when the second click hits one | `doubleClick(Fruit, rowFor("Carrot"))` | `["false", "false"]`, `setStateValue` not called |
| keeps the search field from taking the second click | `enable_search: true`, second target `stListviewSearch` | `["false", "false"]` |
| suppresses the second press only | `fireEvent.mouseDown` on the header with `detail` 1, a click, then 2 | returns `true`, then `false` |
| starts a new pair with the third click | clicks on Fruit with `detail` 1, 2, 3 | `["true", "false"]` |
| changes the groups that a search hides | type "apple", `doubleClick(Fruit)`, clear the search | `["false", "false"]` |
| treats two separate clicks as two toggles | clicks on Fruit with `detail` 1, 1 | `["true", "true"]` |
| treats clicks without a count as single clicks | clicks on Fruit with `detail` 0, 0 | `["true", "true"]` |
| survives a rerun that removes the clicked group | an extra item in a group Fish; click Fruit with `detail` 1, rerender without the Fruit items, click Veg with `detail` 2 | `["false", "false"]` |
| moves the keyboard focus to the first header | `doubleClick(Fruit, Veg)` | the tree's `aria-activedescendant` is `groupItem("Fruit").id` |

Two more tests stub the geometry as `describe("keyboard scroll to a group header")` does. Veg's header shows at `top: 40` during the first click, and its block lies at 500 px of the content during the second: `scrollTop` becomes 460. With the header at `top: -10`, `scrollTop` becomes 500.

- [ ] **Step 2: Run them to see them fail**

Run in `streamlit_listview/frontend/`: `npx vitest run src/Listview.test.tsx -t "a double-click on a header"`
Expected: FAIL, except the two tests of separate clicks.

- [ ] **Step 3: Implement `offset` in `useScrollToGroup`**

- [ ] **Step 4: Implement `useHeaderClicks`**

A ref holds the first click: `{ group, collapsed, offset }` or `null`.

- `onHeaderClick` reads `collapsed` (the state the toggle leads to) and `offset` (the header's top below the frame's top edge inside the border, at least 0) before it toggles. It then focuses the header and toggles the group, as `Listview.tsx` does today.
- An event is the second click when the ref is set and `event.detail` is even and above 0.
- `onMouseDownCapture` calls `preventDefault()` for the second press. That keeps the browser from marking a word and from moving the focus into the search field; it was checked in Chromium, Firefox and WebKit.
- `onClickCapture` takes the second click: `stopPropagation()`, `collapse.setAll(collapsed)`, `scrollToGroup(group, offset)`. Every click that reaches it clears the ref, so only a click on a header right before counts.

The hook's docstring says why the frame catches the click: the first click can move another header, a row or the search field under the pointer.

- [ ] **Step 5: Wire the hook** through `Listview.tsx` (it replaces the inline `onHeaderClick`), `ListviewBody`, `GroupBlock` and `GroupHeader`. Adapt `GroupHeader.test.tsx` only where the new type of `onToggle` requires it.

- [ ] **Step 6: Run the frontend checks**

```sh
npm --prefix streamlit_listview/frontend run build
npm --prefix streamlit_listview/frontend test
npm --prefix streamlit_listview/frontend run lint
```

Expected: all pass, 100 % coverage.

- [ ] **Step 7: Write the e2e test**

Append to `e2e/app_features.py`, with `st.text(f"toggle_all_echo={toggled!r}")` below it:

```python
st.subheader("Toggle all groups")
toggled = listview(
    "Toggle all groups",
    [
        {"id": f"{group}-{row}", "label": f"Row {row}", "group": f"Group {group:02}"}
        for group in range(1, 13)
        for row in range(4)
    ],
    selection_mode="multi",
    collapsible_groups=True,
    height=300,
    key="toggle_all",
)
```

Add `"toggle_all": "Toggle all groups"` to `_INSTANCE_NAME` and raise the count in `conftest.py`. In `test_features.py`:

```python
@pytest.mark.parametrize(
    ("group", "place"),
    [("Group 01", "top"), ("Group 03", "stuck"), ("Group 12", "end")],
)
def test_a_double_click_on_a_header_toggles_all_groups(
    page: Page, group: str, place: str
):
```

- Setup: scroll the listview into the page's view, then its body. `top` leaves it alone, `stuck` puts the group's block 60 px above the frame's top, and `end` scrolls to `scrollHeight`.
- Double-click: `page.mouse.dblclick` at the center of the header's bounding box, then wait two animation frames.
- After the first double-click: all 12 level-1 treeitems have `aria-expanded="false"`, and the header is in the viewport. For `top` and `stuck`, its `y` equals the one before within 2 px. For `end`, the closed list is too short to hold the place.
- After a second double-click on the header, wherever it is now: all 12 have `aria-expanded="true"`, and its `y` equals the one before this double-click within 2 px.
- At the end: `echo(page, "toggle_all")` reads `toggle_all_echo=[]`, and no text is selected. Read the selection from the shadow root's `getSelection` where it exists, else from the document's.

- [ ] **Step 8: Run it in all three browsers**

```sh
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel pytest e2e/test_features.py -k double_click --browser chromium --browser firefox --browser webkit
```

Expected: 9 passed.

- [ ] **Step 9: Document the double-click**

- `README.md`, *Collapsible groups*, a new second paragraph: a double-click on a header opens or closes all groups; the first click toggles its group, and the second gives every other group the same state, also the groups that a search hides. Shift+← and Shift+→ do the same on the keyboard. Nothing in the widget shows this, so mention it in `help` where your users have many groups.
- `README.md`, parameter table, `collapsible_groups`: "Makes every group header a collapse/expand toggle; a double-click toggles all groups."
- `streamlit_listview/__init__.py`, `collapsible_groups`: add "A double-click on a header, or Shift with the right or left arrow key, opens or closes all groups."
- `demo/app.py`: the `help` of the *Collapsible groups* toggle becomes "Let users collapse and expand each group header. A double-click on a header toggles all groups."
- `CHANGELOG.md`, *Unreleased*, *Added*: "**A double-click on a group header opens or closes all groups.** With `collapsible_groups=True`, the first click toggles its group as before, and the second gives every other group the same state. On the keyboard, Shift+← closes all groups and Shift+→ opens them. Before, the second click could hit another header, or select a row that had moved under the pointer. See [Collapsible groups](../../../README.md#collapsible-groups)."
- `frontend/CLAUDE.md`: add `useHeaderClicks` to the list of hooks, and a bullet to *Collapsible groups make a tree* that says why the second click is caught in the capture phase of the body.

- [ ] **Step 10: Compare the look and regenerate the hero GIF**

```sh
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel python scripts/gif/generate.py --all --record bench-results/visual/after
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel python scripts/gif/compare.py bench-results/visual/before bench-results/visual/after
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel python scripts/gif/generate.py
git status --short assets
```

Expected: `compare.py` exits 0, and `git status` prints nothing. This change paints nothing new, so find the cause of any frame that differs before you go on.

- [ ] **Step 11: Run the Python suite and the whole e2e suite**

```sh
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel pytest tests/ --cov --cov-report=term-missing
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel pytest e2e/
```

Expected: both pass, the first with 100 % coverage.

- [ ] **Step 12: Commit**

```sh
git add README.md CHANGELOG.md demo e2e streamlit_listview
git commit -m "feat: open or close all groups with a double-click on a header"
```
