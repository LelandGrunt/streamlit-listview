# Remove Added Entries Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A user can remove a row that is not in `options` with a × on the row, or with Delete or Backspace.

**Architecture:** The removal stays in the browser. `useNewOptionRows` forgets the entry, and `deselectVisible` of `useSelection` deselects it, which is all that Python sees. `useKeyboardNav` owns the removal of a row for both the key and the click, because it also moves the focus. `useHeaderClicks` already catches the second click of a double-click in the scroll frame, so it catches the one on a × too.

**Tech Stack:** Python 3.11+, React 19, TypeScript, vitest with Testing Library, Playwright e2e on Streamlit 1.69.

**Spec:** `docs/superpowers/specs/2026-12-30-remove-added-entries-design.md`

## Global Constraints

- Commands run from the root of the worktree. Python commands go through `uv run --extra devel` and take `LISTVIEW_SKIP_NPM_BUILD=1` after a fresh `npm --prefix streamlit_listview/frontend run build`.
- `npm test` needs a built bundle and enforces 100 % statements, branches, functions, and lines. `pytest tests/ --cov` enforces 100 % too.
- Slow suites that do not depend on each other run at the same time.
- No new parameter of `listview()`, and no change to `useSelection.ts`, `_options.py`, or `testing.py`.
- The one new text is `remove_option`: "Remove (Delete key)", German "Entfernen (Entf-Taste)", French "Supprimer (touche Suppr)".
- A row is removable when it is one of `newOptionItems` and the listview is enabled. Nothing else decides it.
- A click on one row re-renders no other row, so every prop that all rows share keeps its identity.
- Read `.claude/rules/frontend-theming.md` before you edit `listview.css`.
- A function stays at a cyclomatic complexity of 10 or below. Never pass `--no-verify`.
- Docs follow the repository's writing rule (Strunk & White). The changelog addresses a Python user.

## Review Focus

- A user removes "Mango" and types "Mango" again: the row comes back, selected (Task 2).
- Backspace in the search field while an added row has the list's focus: it edits the text and removes nothing (Task 2).
- The removed row was the only one under the "Other" header of a tree: the header goes too, so the focus moves to the row above it (Task 2).
- The removed row was the only row of the list: the placeholder shows, nothing has the focus, and the next key does not throw (Task 2).
- A removal while a search is active: the search text stays, and the focus moves to a row that matches (Task 2).

---

### Task 1: The text `remove_option`

**Files:**

- Modify: `streamlit_listview/_texts.py`, `streamlit_listview/__init__.py` (docstring of `texts`)
- Modify: `streamlit_listview/frontend/src/types.ts`, `src/test/makeData.ts`
- Modify: `demo/translations.py`, `demo/app.py` (description of `texts`), `e2e/app_features.py` (`GERMAN`)
- Modify: `README.md` (*Texts and languages*), `CHANGELOG.md`
- Test: `tests/test_texts.py`, `src/__tests__/types.test.ts`, `src/Listview.test.tsx` (`GERMAN`)

**Interfaces:**

- Produces: the key `remove_option` in `ENGLISH_TEXTS`, `ListviewTexts` (Python and TypeScript), and `PAYLOAD_KEYS`, right after `add_option` in each. The frontend reads it as `data.texts.remove_option`.

- [ ] **Step 1: Prepare the worktree and record the visual baseline**

```sh
npm --prefix streamlit_listview/frontend ci
npm --prefix streamlit_listview/frontend run build
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel python scripts/gif/generate.py --all --record bench-results/visual/before
```

Expected: `bench-results/visual/before/meta.json` exists.

- [ ] **Step 2: Write the failing test**

In `tests/test_texts.py`, rename `test_the_payload_always_holds_the_six_texts` to `test_the_payload_always_holds_the_seven_texts` and add:

```python
assert len(texts) == 7
assert texts["remove_option"] == "Remove (Delete key)"
```

- [ ] **Step 3: Run it**

Run: `LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel pytest tests/test_texts.py -q`
Expected: FAIL, `assert 6 == 7`.

- [ ] **Step 4: Add the key everywhere the texts are listed**

- The Python and TypeScript definitions above, and the four test and harness dicts: `makeData.ts`, `types.test.ts`, and both `GERMAN`.
- `demo/translations.py`: the German and the French text from *Global Constraints*. `tests/test_demo.py` checks the order of the keys.
- The README table: `remove_option`, "Remove (Delete key)", "As the tooltip of the × on an added entry. A screen reader speaks it as the description of the row." Add the German text to the `de-DE` example too.
- The docstring of `texts` and its description in `demo/app.py`, after `add_option`.
- Two counts change from nine to ten: "names the nine keys" in the README, and "It covers nine texts" in `CHANGELOG.md`.

- [ ] **Step 5: Run the tests**

Run at the same time: `LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel pytest tests/ -q` and `npm --prefix streamlit_listview/frontend run build && npm --prefix streamlit_listview/frontend test`
Expected: PASS, both.

- [ ] **Step 6: Commit**

```sh
git add -A && git commit -m "feat: add the text remove_option"
```

---

### Task 2: Remove a row with Delete or Backspace

**Files:**

- Modify: `src/hooks/useNewOptionRows.ts`, `src/hooks/useKeyboardNav.ts`, `src/Listview.tsx`
- Test: `src/hooks/useKeyboardNav.test.ts`, `src/Listview.test.tsx`

Paths start at `streamlit_listview/frontend/`.

**Interfaces:**

- Produces: `UseNewOptionRowsResult.forgetAdded: (id: Id) => void`, with a stable identity. It drops the added row with that `idKey`.
- Produces: two optional fields of `UseKeyboardNavArgs`:
  - `removableRows?: ReadonlySet<ListviewItem>`, the rows that Delete and Backspace remove, by item object, as `rowPosition` keys them;
  - `onRemove?: (id: Id) => void`, called once per removal.
- Produces: `UseKeyboardNavResult.removeRow: (id: Id) => void`. It moves the focus to the neighbor, then calls `onRemove`. Task 3 calls it on a click.
- Produces, in `Listview.tsx`: `removableRows`, a memo over `[widgetDisabled, newOptionItems]`; empty while the listview is disabled.

- [ ] **Step 1: Write the failing hook tests**

In `useKeyboardNav.test.ts`. `keyEvent` gets a third parameter, `repeat = false`.

```ts
describe("removing a row", () => {
  const mango: ListviewItem = { id: "Mango", label: "Mango" };
  const pear: ListviewItem = { id: "Pear", label: "Pear" };
  function setup(nodes: NavNode[], focused: Id) {
    const onRemove = vi.fn();
    const scrollToId = vi.fn();
    const removableRows = new Set([mango, pear]);
    const { result } = renderHook(() =>
      useKeyboardNav({
        nodes,
        onSelect: vi.fn(),
        removableRows,
        onRemove,
        scrollToId,
      }),
    );
    act(() => result.current.setFocusToId(focused));
    return { result, onRemove, scrollToId };
  }

  it.each(["Delete", "Backspace"])("%s removes the focused row", (key) => {
    const { result, onRemove, scrollToId } = setup(
      [...items, mango, pear],
      "Mango",
    );
    const event = keyEvent(key);
    act(() => result.current.onKeyDown(event));
    expect(onRemove.mock.calls).toEqual([["Mango"]]);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(result.current.focusedId).toBe("Pear"); // the row below
    expect(scrollToId).toHaveBeenLastCalledWith("Pear");
  });

  it("moves the focus up from the last row", () => {
    const { result } = setup([...items, mango], "Mango");
    act(() => result.current.onKeyDown(keyEvent("Delete")));
    expect(result.current.focusedId).toBe(4);
  });

  it("ignores a held key and a row that is an option", () => {
    const { result, onRemove } = setup([...items, mango], "Mango");
    act(() => result.current.onKeyDown(keyEvent("Delete", false, true)));
    act(() => result.current.setFocusToId("a"));
    act(() => result.current.onKeyDown(keyEvent("Delete")));
    expect(onRemove).not.toHaveBeenCalled();
    expect(result.current.focusedId).toBe("a");
  });

  it("skips the header that disappears with its only row", () => {
    const tree = [new GroupNode("Fruit", true), items[0]!];
    const { result } = setup(
      [...tree, new GroupNode(null, true), mango],
      "Mango",
    );
    act(() => result.current.removeRow("Mango"));
    expect(result.current.focusedId).toBe("a");
    expect(result.current.focusedGroup).toBeUndefined();
  });

  it("moves to the header while a disabled row stays under it", () => {
    const { result } = setup(
      [new GroupNode(null, true), items[1]!, mango], // "b" is disabled
      "Mango",
    );
    act(() => result.current.removeRow("Mango"));
    expect(result.current.focusedGroup).toBeNull();
  });

  it("leaves nothing focused after the only row", () => {
    const { result } = setup([mango], "Mango");
    act(() => result.current.removeRow("Mango"));
    expect(result.current.focusedId).toBeNull();
    expect(result.current.focusedGroup).toBeUndefined();
  });
});
```

- [ ] **Step 2: Write the failing container tests**

In `Listview.test.tsx`, a new `describe("removing an added entry")` with a helper `add(text)` that fills the add field and presses Enter. All tests use `baseData({ accept_new_options: true, selection_mode: "multi" })`. End focuses the last row, which is the newest added entry, and ArrowUp the one before it. A click also focuses a row, but it toggles its selection.

| Test | Assertions |
|---|---|
| `removes a selected entry and deselects it once` | after `add("Manog")`, End, Delete: no "Manog"; `setStateValue` called twice, last with `("selection", [])` |
| `keeps the rest of the selection in order` | with "banana", "Manog", "apple" selected, Delete on Manog commits `["banana", "apple"]` |
| `removes a deselected entry without a rerun` | the number of `setStateValue` calls stays the same |
| `removes an entry that only default names` | `default_ids: ["Kiwi"]`: the row goes, and the commit is `[]` |
| `removes a selected option that left options` | rerender without "apple" while it is selected: Delete removes the row and commits `[]` |
| `does not bring the entry back on a rerun` | rerender with `state_selection: []`: still no "Manog" |
| `adds a removed entry again` | after the removal, `add("Manog")` shows it with `aria-selected="true"` |
| `keeps the search and moves to a matching row` | search "an" matches Banana, Mango, Mandarin; Delete on Mango: the field still holds "an", and the focus is on Mandarin |
| `leaves a row alone when Backspace edits the search` | Backspace in the search field: the row stays |
| `shows the placeholder after the only row` | `items: []`: the placeholder shows, and ArrowDown does not throw |
| `ignores the keys while the listview is disabled` | rerender with `disabled: true`: the row stays |

- [ ] **Step 3: Run them**

Run: `cd streamlit_listview/frontend && npx vitest run src/hooks/useKeyboardNav.test.ts src/Listview.test.tsx`
Expected: FAIL. `removeRow` is not a function, and the rows stay.

- [ ] **Step 4: Implement `forgetAdded` in `useNewOptionRows.ts`**

- [ ] **Step 5: Implement `removeRow` and the two keys in `useKeyboardNav.ts`**

The neighbor comes from the nodes before the removal:

```ts
/** The index in `focusable` that takes the focus when the row at `index` goes, or below 0. */
function neighborOf(nodes: NavNode[], focusable: NavNode[], index: number): number {
  if (index + 1 < focusable.length) {
    return index + 1;
  }
  // The header above goes too when this row is the only one under it. `nodes`
  // holds the disabled rows, which keep their header.
  const at = nodes.indexOf(elementAt(focusable, index));
  const isOnlyRow = nodes[at - 1] instanceof GroupNode && at === nodes.length - 1;
  return index - (isOnlyRow ? 2 : 1);
}
```

Below 0, set the focus to `{ row: null, group: undefined }`. Otherwise use `moveFocusTo`, which also scrolls. A held key (`event.repeat`) on a removable row does nothing.

- [ ] **Step 6: Wire both in `Listview.tsx`**

`onRemove` calls `selection.deselectVisible([id])` and `forgetAdded(id)` in one event, so React commits both together.

- [ ] **Step 7: Run the frontend suite**

Run: `npm --prefix streamlit_listview/frontend run build && npm --prefix streamlit_listview/frontend test`
Expected: PASS at 100 % coverage.

- [ ] **Step 8: Commit**

```sh
git add -A && git commit -m "feat(frontend): remove an added entry with Delete"
```

---

### Task 3: The × on the row

**Files:**

- Modify: `src/components/ListItem.tsx`, `src/components/GroupBlock.tsx`, `src/hooks/useHeaderClicks.ts`, `src/Listview.tsx`, `src/listview.css`
- Test: `src/components/ListItem.test.tsx`, `src/Listview.test.tsx`, `src/__tests__/listview-css.test.ts`

Paths start at `streamlit_listview/frontend/`.

**Interfaces:**

- Consumes: `nav.removeRow` and `removableRows` from Task 2, and `data.texts.remove_option` from Task 1.
- Produces, exported from `ListItem.tsx`:

```ts
/** What a removable row needs; one object for all rows, with a stable identity. */
export interface RowRemoval {
  /** The tooltip of the × (`remove_option`). */
  text: string;
  /** The DOM id of the hidden element that describes the row to a screen reader. */
  textId: string;
  onRemove: (id: Id) => void;
}
```

- Produces: `ListItemProps.removal?: RowRemoval | undefined`; `GroupBlockProps.removableRows: ReadonlySet<ListviewItem>` and `GroupBlockProps.removal: RowRemoval`.
- Produces: `UseHeaderClicksResult.onRemoveClick: () => void`. After it, the frame swallows the second click of the pair. A third click starts a new pair, as on a header.
- Produces: the class `listview-item__remove` and the test id `stListviewRemoveOption-<idKey>`.

- [ ] **Step 1: Write the failing `ListItem` tests**

`setup` renders the row "Mango" with the given `removal` and an `onSelect` mock.

```tsx
it("draws a × that removes the row and does not select it", () => {
  const removal = { text: "Remove (Delete key)", textId: "t", onRemove: vi.fn() };
  const { onSelect } = setup({ removal });
  const row = screen.getByRole("option", { name: "Mango" }); // the × adds no name
  const remove = screen.getByTestId("stListviewRemoveOption-Mango");
  expect(remove).toHaveAttribute("title", "Remove (Delete key)");
  expect(remove).toHaveAttribute("aria-hidden", "true");
  expect(row).toHaveAttribute("aria-describedby", "t");
  fireEvent.click(remove);
  expect(removal.onRemove.mock.calls).toEqual([["Mango"]]);
  expect(onSelect).not.toHaveBeenCalled();
});

it("draws no × without removal", () => {
  setup({});
  expect(screen.queryByTestId("stListviewRemoveOption-Mango")).toBeNull();
  expect(screen.getByRole("option")).not.toHaveAttribute("aria-describedby");
});
```

- [ ] **Step 2: Write the failing container tests**

In the `describe` of Task 2. `click(target, detail)` sends a mousedown and a click with that count, as in "a double-click on a header".

| Test | Assertions |
|---|---|
| `shows a × on the rows that are not in options only` | with "Manog" added and `default_ids: ["Kiwi"]`: a × on both, none on Apple |
| `describes the row with the text` | the element that `aria-describedby` names holds "Remove (Delete key)"; with `GERMAN` texts it holds the German text |
| `a click on the × removes the row and focuses its neighbor` | Manog and Pear added: after the click on Manog, `aria-activedescendant` names Pear |
| `the second click of a double-click removes nothing` | click Manog's × with detail 1, then Pear's × with detail 2: Pear stays |
| `the second click selects no row` | click Manog's × with detail 1, then the row Apple with detail 2: Apple stays unselected |
| `a third click removes again` | details 1, 2, 3 on Manog, Pear, Pear: both rows are gone |
| `removes a muted entry at the cap` | `max_selections: 1`, Manog deselected, Apple selected: the × removes Manog |
| `shows no × while the listview is disabled` | `disabled: true`: no `stListviewRemoveOption-` element |

- [ ] **Step 3: Write the failing stylesheet test**

`draws the × in the search field's clear color, without adding height`: the rule `.listview-item__remove` holds `position: absolute`, `top: 0`, `bottom: 0`, `cursor: pointer`, and `color: var(--listview-faded-text-60)`.

- [ ] **Step 4: Run them**

Run: `cd streamlit_listview/frontend && npx vitest run src/components/ListItem.test.tsx src/Listview.test.tsx src/__tests__/listview-css.test.ts`
Expected: FAIL. No element has the test id, and the sheet has no such rule.

- [ ] **Step 5: Draw the × in `ListItem.tsx` and pass it through `GroupBlock.tsx`**

- The × is a `span` with the SVG path of the search field's clear button (`M6 6l12 12M18 6L6 18`, `1em`). It is no `<button>`, and its click stops the propagation.
- `GroupBlock` passes `removal` to the rows in `removableRows`, and `undefined` to the others.

- [ ] **Step 6: Style it in `listview.css`**

- The × spans the full height of the row at its right edge, 2.25rem wide, with the glyph centered. The row reserves that width on the right, so a long label wraps beside the ×. A word wider than the row breaks (`overflow-wrap: anywhere`, `min-width: 0` on the label of such a row).
- The × is always visible. It has no hover rule of its own.

- [ ] **Step 7: Take the second click in `useHeaderClicks.ts` and wire `Listview.tsx`**

- `firstClick` records that the click was on a ×. `onClickCapture` then only stops the second click; it calls neither `setAll` nor `scrollToGroup`.
- The stable `onRemove` reads `nav.removeRow` and `onRemoveClick` through `itemClickRef`, as `onItemClick` does.
- While `removableRows` holds a row, `Listview` renders `<span id={textId} hidden>` with the text once, outside the listbox. `textId` comes from `useId()`.

- [ ] **Step 8: Run the frontend suite**

Run: `npm --prefix streamlit_listview/frontend run build && npm --prefix streamlit_listview/frontend test`
Expected: PASS at 100 % coverage.

- [ ] **Step 9: Commit**

```sh
git add -A && git commit -m "feat(frontend): draw a × on each added entry"
```

---

### Task 4: Browser tests and the visual comparison

**Files:**

- Modify: `e2e/app_features.py`, `e2e/conftest.py` (`LISTVIEW_COUNTS`: 21 becomes 22, and its comment names the new list)
- Test: `e2e/test_features.py`

**Interfaces:**

- Produces: a listview with the key `removable` in `app_features.py`. It has `OPTIONS`, `selection_mode="multi"`, `accept_new_options=True`, `collapsible_groups=True`, `height=160`, and an `on_change` that counts into `st.session_state.removable_runs`. The page echoes `removable_echo=` and `removable_runs=`, as for `selectall`.

- [ ] **Step 1: Write the tests**

| Test | Steps | Assertions |
|---|---|---|
| `test_the_x_removes_an_added_entry` | add "Manog", click its × | the row is gone; `removable_echo=[]`; `removable_runs=2` |
| `test_a_double_click_on_the_x_removes_one_entry` | add "Manog" and "Pear", scroll the list to its end, `dblclick()` on Pear's × | Pear is gone; Manog stays and stays selected; the echo names Manog only |
| `test_a_key_removes_an_added_entry`, for `Delete` and `Backspace` | add "Manog" and "Pear", click Pear to deselect it, press the key with two `keyboard.down` calls and one `keyboard.up` | only Pear is gone; `removable_runs` stays at 3; Manog's row is inside the frame and has the focus |
| `test_the_x_shows_without_a_hover_and_adds_no_height` | add "Manog", move the mouse to the page's corner | the × is visible and inside the frame; Manog's row is as high as Tuna's, within 0.5 px |
| `test_a_listview_with_an_added_entry_is_accessible`, for `removable` (tree) and `newopt` (listbox) | add "Manog", wait 300 ms | `_violations(page, root) == []` |

- [ ] **Step 2: Run them in all three browsers**

Run: `LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel pytest e2e/test_features.py -q --browser chromium --browser firefox --browser webkit`
Expected: PASS. If a new test fails, fix the widget, not the test.

- [ ] **Step 3: Prove that the double-click test can fail**

Remove the body of `onRemoveClick`, build, and run `test_a_double_click_on_the_x_removes_one_entry`. Expected: FAIL. Restore the body and build again.

- [ ] **Step 4: Compare the look**

```sh
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel python scripts/gif/generate.py --all --record bench-results/visual/after
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel python scripts/gif/compare.py bench-results/visual/before bench-results/visual/after
```

Expected: exit code 1. Only frames of `add-options` differ, from `vienna-added` on, and only by the ×. Look at `bench-results/visual/after/report.html`. The hero does not differ, so no GIF changes.

- [ ] **Step 5: Commit**

```sh
git add -A && git commit -m "test(e2e): remove an added entry in the browser"
```

---

### Task 5: Documentation and the full check

**Files:**

- Modify: `README.md`, `streamlit_listview/__init__.py` (docstring of `accept_new_options`), `demo/app.py` (its description), `CHANGELOG.md`, `streamlit_listview/frontend/CLAUDE.md`

- [ ] **Step 1: Describe the feature for users**

- README, *Add new options* bullet: a × or the Delete key removes an added entry.
- README, *Return value*, the paragraph "An added entry is a row of the widget only": the entry stays until the user removes it. Name the three kinds of rows with a ×. Say that a removal of a selected entry calls `on_change` and one of a deselected entry does not. Say that an entry saved in `options` is an option and has no ×.
- README, *Keyboard* table, after Enter / Space: "Delete / Backspace", "Removes the focused row when the user added it; the focus moves to the next row." State below the table that a screen reader on a touchscreen offers no way to remove an entry.
- The docstring and the demo's description get one sentence each.
- `CHANGELOG.md`, *Unreleased*, *Added*: what the user sees, the new key `remove_option`, and that no app needs a change.

- [ ] **Step 2: Describe the rules for maintainers**

In `streamlit_listview/frontend/CLAUDE.md`:

- *Search, the add field and the help*: which rows are removable, why the × is an `aria-hidden` span, and that `removeRow` moves the focus before the row goes.
- The rule on the second click of a double-click: it also covers the ×.
- *The tests depend on the markup*: the test id `stListviewRemoveOption-<id>`.

- [ ] **Step 3: Run every check**

Run the first three at the same time, then the last one:

```sh
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel pytest tests/ --cov --cov-report=term-missing
npm --prefix streamlit_listview/frontend test
pre-commit run --all-files
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel pytest e2e/
```

Expected: all PASS, Python and frontend coverage at 100 %.

- [ ] **Step 4: Commit**

```sh
git add -A && git commit -m "docs: describe how to remove an added entry"
```
