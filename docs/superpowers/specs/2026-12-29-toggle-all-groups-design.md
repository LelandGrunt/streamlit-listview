# Open or close all groups with a double-click: design

A double-click on a group header opens or closes every group of the list. The first click toggles its own group at once, as today. The second click gives every other group the same state.

```text
▾ Fruit (3)        click      ▸ Fruit (3)        click again   ▸ Fruit (3)
    Apple         ───────▶    ▾ Vegetables (8)  ───────────▶   ▸ Vegetables (8)
    …                             Carrot                       ▸ Fish (5)
```

## Why

In a list with many groups, collapsing each group by hand is tedious. Only the developer can close all groups today, with `collapsed_groups="all"`, and only when a group first appears.

## Goals

- Two clicks on one header close all groups, and two more open them again.
- A single click still toggles its group without a delay.
- The keyboard can open and close all groups too.

## Non-goals

- A visible button. It can follow later if users do not find the double-click.
- A new parameter or a new text. The double-click works in every list with `collapsible_groups=True`.
- A report to Python of which groups are open.
- A change to where the list stands after a single click.

## Anti-goals

The work fails, even if its tests pass, when:

- a double-click selects a row or calls `on_change`;
- a double-click changes the group of a header that only moved under the pointer;
- a single click waits to find out whether a second one follows.

## Approaches

1. **Double-click on a header (chosen by the user).** It needs no new control, and the pointer is already on a header. Nothing on screen hints at it, and a user who closes and quickly reopens one group changes all the others.
2. Alt+click on a header. Nobody triggers it by accident, but it is harder to discover and does not work on a touchscreen.
3. A visible button above the list. Every user finds it, but it needs a parameter and two texts, adds a strip to lists that have none, and crowds a narrow sidebar.

## What the browsers do

The first click can move the list, so the second click can hit something else. A test with the current bundle in Chromium, Firefox and WebKit showed the same results in all three:

| Header clicked | Second click hits |
|---|---|
| In its normal place, with enough rows below | the same header |
| Stuck to the top of the frame, its group scrolled halfway | the header of another group |
| The last one, mid-frame, with the list scrolled to its end | a row above it, which it selects |

In all three cases the browser counts the second click as part of a double-click (`event.detail` is 2). The second click on a header also marks a word of the group name as selected text. In Chromium's touch emulation, two taps count as a double-click too. A real touch device is untested.

## Design

### Mouse

- The list remembers the group that the first click toggled, and its new state.
- The second click belongs to that group wherever it lands inside the scroll frame. It selects no row and toggles no other header.
- "Second click" means an `event.detail` of 2 or more, right after a click on a header that is not itself a second click. The time limit is therefore the one set in the user's operating system. A third click starts a new pair, also in a browser that stops counting at 3.
- Every group takes the state, the block without a group and the groups that a search hides included.
- The clicked header stays under the pointer as far as the list can scroll, so another double-click there reverses the first. The keyboard focus stays on that header.
- A double-click marks no text in a header.

### Keyboard

- Shift+← closes all groups, and Shift+→ opens them. Today the list treats both like the plain arrow keys.
- When Shift+← hides the focused row, the focus moves to the header of its group.
- The focused header or row scrolls into view.

### What stays the same

- The selection stays, and no Streamlit rerun happens.
- A group that arrives later still takes its state from `collapsed_groups`.
- A list without `collapsible_groups=True`, and a disabled list, ignore the double-click and both keys.

### Where the change goes

- `useCollapse` gets one function that sets the state of all groups.
- A new hook, `useHeaderClicks`, handles the second click and keeps it from marking text. `useKeyboardNav.ts` handles the two keys. The stylesheet stays as it is.
- The README (*Collapsible groups* and *Keyboard*), the docstring of `collapsible_groups`, its help text in the demo, and `CHANGELOG.md` describe the feature.

### Tests

- Unit tests cover the pair of clicks, a third click, a search, the block without a group, and both keys.
- An end-to-end test repeats the three cases of the table in a browser and checks that the selection stays empty.
- `CLAUDE.md` asks for the visual comparison and a new hero GIF. The GIF goes into the commit only if its frames change.

## Left to the builder

- How the scroll to the clicked header shares the existing helpers in `useScrollToId.ts`.
- The names of the new functions and tests.
- Existing unit tests that click one header twice: `user-event` can count such clicks as a double-click, so these tests may need a pause or a new `userEvent.setup()`.
