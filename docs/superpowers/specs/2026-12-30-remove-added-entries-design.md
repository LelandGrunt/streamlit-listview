# Remove an added entry: design

A user can remove an entry that they typed into the add field of a listview. Such a row shows a × at its right edge. A click on the ×, or the Delete key on the focused row, removes the row.

```text
│ Banana                  │                │ Banana                  │
│ Cherry                  │  click on ×    │ Cherry                  │
│ Manog                 × │  ───────────▶  │                         │
├─────────────────────────┤                ├─────────────────────────┤
│ + Add option            │                │ + Add option            │
```

The add field shows with `accept_new_options=True`. The entry is a row of the listview only: `listview()` never adds it to the app's `options`.

## Why

Users mistype an entry and cannot get rid of it. The row stays after they deselect it, on purpose: in single mode, picking another row would otherwise delete it. Today only a new `key` clears the row, and it also resets the selection, the search, and the collapsed groups.

## Goals

- One click or one key removes a mistyped entry.
- Mouse, keyboard, and touchscreen users can all do it, and a screen reader names the key.
- It needs no change to an app with `accept_new_options=True`.

## Non-goals

- The removal of an option that the app passes in `options`. This includes an entry that the app saved there. The app's next run turns such an entry into an option, and its × disappears.
- A report to Python of which entry the user removed.
- A way to correct an entry in place. The user removes it and types it again.
- A confirmation or an undo.
- A parameter that turns the × off.
- A removal by screen reader on a touchscreen. The screen reader skips the ×, and the device has no Delete key.

## Anti-goals

The work fails, even if its tests pass, when:

- a click on the × selects or deselects the row under it;
- a double-click on the × removes a second entry or selects a row;
- a held Delete key removes more than one entry;
- a removed entry returns while the listview keeps its state.

## Approaches

1. **Browser only (chosen by the user).** The row disappears, and the app needs no new code. An app that saves new entries into its own `options` does not benefit.
2. Back to the add field. As 1, but the removed text returns to the add field for correction. A user who only wants the entry gone must clear the field too.
3. Kept entries too. As 1, but the app can also mark its own options as removable and learns of each removal. This needs new public API, and each app must delete the entry from its own store. It can follow later without a change to 1.

A removal on deselect was dropped. It would break the documented promise that an added entry stays in the list.

## Design

### Which rows show a ×

With `accept_new_options=True`, every row that is not in `options` shows a ×. These are the typed entries and two other kinds of row, which the listview already treats as added entries:

- an entry that the user typed;
- an entry that `default` names and `options` does not;
- a selected option that the app has since removed from `options`.

One rule covers all three, because the browser cannot tell them apart after it rebuilds the listview. A disabled listview shows no ×.

### What a removal does

- **The entry was selected:** the removal also deselects it. `listview()` returns the value without it, which is `None` in single mode, and `on_change` fires once. The entry no longer counts toward `max_selections`.
- **The entry was not selected:** the row disappears. No Streamlit rerun happens, and `on_change` does not fire.
- The search text and the collapsed groups stay as they are.
- An entry that `default` names comes back when the listview starts again, for example under a new `key`.

### Mouse and touch

- The × is always visible, not only on hover, so touchscreen users find it. It takes the look of the × that clears the search field.
- A row with a × is as high as the same row without it. A long label wraps beside the ×.
- The × and the keys also work on a row that is faded because `max_selections` is reached.
- When a double-click starts on a ×, its second click does nothing, wherever it lands in the list. After the first click, another row can move under the pointer.

### Keyboard

- Delete removes the focused row if it shows a ×. Backspace does the same, because the delete key of a Mac keyboard sends Backspace.
- On any other row, and on a group header, both keys do nothing.
- Delete or Backspace, held down, removes one entry only.
- After a removal, by key or by click, the focus moves to the next row or header below. If there is none, it moves to the one above. The list scrolls it into view.
- The × is no Tab stop. In a list without collapsible groups, the accessibility standard (WAI-ARIA) allows no second control inside a row. The × is therefore hidden from screen readers in every list, so both kinds behave the same. Screen readers read the new text `remove_option` as the description of the row.

### Text

One new text, `remove_option`, reads "Remove (Delete key)" in English. It is the tooltip of the × and the description of the row for screen readers. An app replaces it through `texts`, like the other texts. The demo gets the German and the French version.

### Where the change goes

| File | Change |
|---|---|
| `hooks/useNewOptionRows.ts` | forgets an added entry |
| `components/ListItem.tsx`, `listview.css` | draw the × |
| `hooks/useKeyboardNav.ts` | handles Delete and Backspace |
| `Listview.tsx` | ties the removal to the selection and the focus |
| `_texts.py`, `types.ts`, `demo/translations.py` | carry `remove_option` |

The paths of the frontend files start at `streamlit_listview/frontend/src/`. `useSelection.ts` and the Python mapping of the selection stay as they are: a removal reaches Python as a deselection.

These documents describe the feature:

- `README.md`: the feature list, *Return value*, *Texts and languages*, and *Keyboard*;
- the docstring of `listview()`, for `accept_new_options` and `texts`;
- the parameter table in `demo/app.py`;
- `CHANGELOG.md`, under *Unreleased*.

### Tests

- Unit tests cover the three kinds of rows, a selected and a deselected entry, the focus after a removal, a held key, and a disabled listview.
- An end-to-end test removes entries by click, by double-click, and by key. It checks the returned value and the calls of `on_change`.
- The axe-core accessibility scan runs on a list with an added entry.
- The visual comparison covers the `add-options` scenario. The hero GIF and the tour show no added entry, so they stay as they are.

## Left to the builder

- How a row learns that it is removable, without a re-render of the other rows on each click.
- Whether `useHeaderClicks`, which already handles the second click on a group header, also takes the second click on a ×.
- The names of the new functions, test ids, and tests.
