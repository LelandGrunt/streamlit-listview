# Changelog

Notable changes to `streamlit-listview`. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Version numbers follow [Semantic Versioning](https://semver.org/) with one exception: a release that breaks compatibility raises the minor version, not the major one, so the package stays on 1.x. Such a release says so at the top of its notes.

## [1.3.0] - 2026-12-30

### Added

- **`texts` replaces the texts that the listview shows,** for another language or for your own wording: `texts={"add_option": "Add city"}`. It covers ten texts, such as the text of the add field and the label of the Select all toggle. A missing key keeps the English text. The type `ListviewTexts` names the keys for editors and type checkers. See [Texts and languages](README.md#texts-and-languages).
- **`pick_texts` picks the texts for the user's language.** `texts=pick_texts(TEXTS, st.context.locale)` takes the best match from a dict keyed by locale: a user with `de-AT` gets the texts of `de-DE`. Without a match the listview stays English.
- **A double-click on a group header opens or closes all groups.** With `collapsible_groups=True`, the first click toggles its group as before, and the second gives every other group the same state. On the keyboard, Shift+← closes all groups and Shift+→ opens them. Before, the second click could hit another header, or select a row that had moved under the pointer. See [Collapsible groups](README.md#collapsible-groups).
- **Users can remove an entry they added.** With `accept_new_options=True`, each added entry shows a ×. A click on it removes the entry, and so does Delete or Backspace while its row has the focus. Before, a mistyped entry stayed in the list until the listview started again. See [Return value](README.md#return-value).
  - The × also shows on an entry that only `default` names, and on a selected option that you removed from `options`.
  - `on_change` runs only when the removed entry was selected.
  - The text `remove_option` translates the tooltip of the ×.
  - Your app needs no change.
- **`icon_func` puts an icon in front of each label.** The icon is a Material icon, an emoji, or an image such as an SVG logo. The function receives an option and returns `":material/table:"`, `"👓"`, `Path("logo.svg")`, or the address of an image. The labels line up, also when only some options have an icon. See [Row icons](README.md#row-icons).
  - A tuple `(icon, text)` adds a text, which shows as a tooltip and which a screen reader speaks.
  - In tests, `Option` of `streamlit_listview.testing` has the new fields `icon` and `icon_text`.
  - Without `icon_func`, the listview looks as before.
- The demo switches the listview's texts between English, German and French, in the **Behavior** section.
- The demo offers two presets for `icon_func` in the **Formatting** section. Its new data source **Python apps** shows the logos of Dash, FastHTML, Flask, Gradio, NiceGUI and Streamlit.
- The label and the help text of the demo's listview follow the data source. Before, they named cities over every list.

### Changed

- **The header with a pinned search field fits a toggle label of any length.** With `pin_search=True` and `select_all=True`, a longer label moves to its own line below the field instead of taking the field's room. The toggle now takes the width of its longer label, so a click leaves the field's edge in place. In English the field is therefore about 15 px narrower while the toggle reads "Select all". On a line of its own, the toggle stands at the right edge instead of the left.
- **`search_placeholder` and `ungrouped_label` default to `None`.** The listview still shows "Search" and "Other" unless `texts` replaces them.
- **The bundled JavaScript libraries move to their newest patch releases.** The listview looks and behaves as before.
- For maintainers: the development tools move to their newest releases.
  - Among them are vitest 5.1, vite 8.4, TypeScript 7.1, axe-core 4.14, Playwright 1.66, ruff 0.17.8, ty 1.5, and uv 0.14.
  - `uv.lock` pins Streamlit 1.69.
  - vitest 5 drops `--outputJson` and `--compare`. [BENCHMARKS.md](BENCHMARKS.md) describes how to save and compare results.

### Fixed

- **An added entry that you store in `options` leaves the list when you delete it there.** Before, it came back as an added entry after the user had deselected it. A selected entry stays, as every selected option does with `accept_new_options=True`.
- **A word wider than the listview breaks onto the next line.** This holds for a group header, the text of an empty list, and the hint below the add field. Before, a long group name or `placeholder` made the list scroll sideways.
- **The list keeps the focused row in view when its rows differ in height.** Before, End could leave the focused row up to 2,240 px below the frame. This happened in a list with a short first label and longer ones that wrap. Enter then selected a row that the user could not see.
  - In Firefox and in WebKit, Safari's engine, a single arrow key could do the same.
  - The scroll to an added entry had the same fault, and so had the jump to `default` in Chromium.
- **The jump to `default` works in a tab that is not open.** Before, the list stood at its top when the user opened the tab. In Chromium, a list in a closed expander or further down the page could miss the default too.

## [1.2.0] - 2026-11-25

### Added

- **`streamlit_listview.testing` lets your tests read and set a listview through Streamlit's `AppTest`.** `get_listview(at, key)` returns the listview with that key after a run, with its options and its stored selection. `set_selection(ids)` stores a selection for the next run and refuses one that no user could make. A selection set this way fires no `on_change`. The module needs Streamlit 1.66 or later. See [Testing with AppTest](README.md#testing-with-apptest).
- **The docstring of `listview()` documents every parameter.** Your editor's hover help and `help(listview)` give each of the 29 parameters its type, its default and what it does. The docstring follows the layout of `st.multiselect` and `st.selectbox`. It also describes the return value and each case in which `listview()` raises `ValueError`, and it gives four examples. Before, it described seven parameters and referred to a design spec that the package does not include.

### Changed

- **The bundled JavaScript libraries move to their newest releases,** among them React 19.3.1. The listview looks and behaves as before. For maintainers: the development tools move to their newest releases too, among them Playwright 1.65, pytest 9.2, ruff 0.17, ty 0.0.109 and uv 0.13.

### Removed

- **The package requires Python 3.11 or later.** Python 3.10 reached its end of life in October 2026, and Streamlit 1.66 and later need Python 3.11. On Python 3.10, pip keeps installing `streamlit-listview` 1.1.0.

### Fixed

- **`import streamlit_listview` works outside a running Streamlit app,** such as in pytest or a plain script. Before, it raised `StreamlitAPIException: Component 'streamlit_listview.listview' must be declared in pyproject.toml with asset_dir to use file-backed css.`, because the package declared its component when Python imported it. An app's tests import their modules before any `AppTest` runs, so they could not test a page with a listview. The package now declares the component on the first call of `listview()`.

- **A pinned search field shrinks with a narrow listview.** With `pin_search=True`, the search field kept a width of about 230 px. In a listview narrower than about 240 px, such as one in a narrowed sidebar, the field ran out past the right border. With `select_all=True` as well, the Select all toggle left the frame below about 320 px, which includes Streamlit's default sidebar. The field now shrinks with the listview, as the unpinned search field does. In a listview narrower than about 234 px, the toggle moves to its own line below the field, so the field keeps room for text down to the sidebar's minimum width.
- **The listview matches Streamlit 1.67's widgets.** Streamlit 1.67 brought a new palette, a sidebar with colors of its own, and a border around its input fields. A hovered row now takes the exact highlight of an open `st.selectbox` menu; with 1.67 it came out a shade grayer. The search and add fields draw the border of an `st.text_input`. A group header takes the color of an `st.dataframe` header. In the sidebar the list paints the surface of the sidebar's own `st.selectbox` menu, so it now differs from the list in the main body, as that menu does. With Streamlit 1.66 and earlier, the listview looks as before.

## [1.1.0] - 2026-10-14

**This release breaks compatibility within 1.x.** Three changes to `accept_new_options` with int or dict options can break code that relied on the old behavior. The entries marked **Breaking** under *Changed* say what to change.

### Added

- **`ungrouped_label` sets the header of the options without a group** (default `"Other"`). A group of your own with that name shares the header and its block. Set another label, such as `"N/A"`, to translate the header or to keep that group apart.
- **Each option reports its place in the list and the size of the list** (`aria-posinset`, `aria-setsize`), so a screen reader announces "23,456 of 100,000" even for rows the browser has not drawn. The numbers count the whole list, even while a search narrows it.
- The demo's **Large** dataset offers up to 100,000 items, up from 10,000.
- The demo turns on Streamlit's websocket compression (`server.enableWebsocketCompression`). At 100,000 options a click or settings change then sends 0.48 MB over the network instead of 6.75 MB, for about 0.1 s more server CPU. An app of your own with a large option list can turn on the same setting.
- **The README opens with a 50-second tour of the demo app**, recorded with Streamlit's own *Record screen*: multi-select, search, collapsible groups, sorting, a default far down the list, two brand themes, 100,000 options and the sidebar. `scripts/gif/screencast.py` records it again.
- **The README lists the keys the listview answers to**, among them Esc, which clears the search and then the selection. A new section on large lists gives the measured times and the data Streamlit sends per rerun, and shows how websocket compression shrinks it.
- **The performance benchmarks cover 100,000 rows and dict options that carry a `disabled` key.** At 100,000 options the options take 6.7 MB to send. Streamlit sends them whenever the listview's payload changes: when its parameters change, on the first rerun after a listview with a `key` appears, and on each click on such a listview. A `disabled` key on every row makes the options 28 % larger (8.6 MB), the `listview()` call 15 % slower, a rerun that sends the options or a click on a keyed listview 10 to 16 % slower, and the first render 6 % slower; search and scrolling take as long as without it. A row without the key is enabled, so pass `disabled` only on the rows you disable. See [BENCHMARKS.md](BENCHMARKS.md).
- **Each release on GitHub shows its notes from this changelog.** Before, the release page showed only a link that compares the release with the one before.
- For maintainers: `scripts/gif/compare.py` compares two recordings of the widget scenarios in `scripts/gif/` frame by frame and writes an HTML report that marks the changed pixels in red. It shows what a change did to the widget's look; see `scripts/gif/README.md`.

### Changed

- **Breaking: an entry the user adds via `accept_new_options` comes back in the type of the other options.** Before, it always came back as the typed string, so code had to test each returned value with `isinstance`. Now:

  | `options` are …           | The user adds | Before    | Now                                 |
  | ------------------------- | ------------- | --------- | ----------------------------------- |
  | all dicts                 | `Mango`       | `"Mango"` | `{"id": "Mango", "label": "Mango"}` |
  | all `int`                 | `42`          | `"42"`    | `42`                                |
  | all `str`, mixed, or none | `Mango`       | `"Mango"` | `"Mango"`                           |

  The same rule covers an unknown `default` and a selected id that a keyed widget keeps after you remove it from `options`. If your code tested a returned value for `str` to find added entries, test for the option's type instead: with dict options an added entry is a dict whose `id` is the typed text.
- **Breaking: with int options, the add field accepts only whole numbers.** It takes `42` or `-5` and refuses `abc`, `1.5`, `007` and `+5`, with the hint "Enter a whole number" below the field. Text that matches an existing row's id or label still selects that row, but users can no longer add free text to a list of int options.
- **Breaking: with int options, an unknown `default` must be a whole number.** `default="abc"` raises `ValueError`; `default=42` and `default="42"` both come back as `42`.
- **The browser lays out and paints only the rows near the visible frame.** Every row stays in the page, but rows outside the frame skip style, layout and paint until the list scrolls to them. Measured in Chromium against 1.0.1, with 100,000 options in groups of 100 (medians of 3 runs):

  | Measurement                          | 1.0.1    | Now      |
  | ------------------------------------ | -------- | -------- |
  | The list appears                     | 2,387 ms | 1,149 ms |
  | The app settles after a click        | 1,255 ms | 488 ms   |
  | A rerun that sends the options again | 780 ms   | 410 ms   |
  | Clearing the search                  | 1,856 ms | 544 ms   |
  | A scroll frame, 95th percentile      | 196 ms   | 18 ms    |

  At 1,000 options clearing the search takes 10 ms instead of 18 ms, and the other times stay within the spread of the measurement. In Chromium a screen reader sees only the rows near the frame, and the other rows as the list scrolls to them; each row's `aria-posinset` and `aria-setsize` give its place in the whole list. Firefox before 125 and Safari before 18 ignore the setting and draw every row as before.
- **In a grouped list, the options without a group render last, under their own header.** Before, they rendered without a header where the first of them stood in `options`, so an option placed first, such as "All cities", sat above every group. It now renders at the end. `collapsed_groups="all"` collapses this header too, and so does a list that names `ungrouped_label`.
- **The add field of `accept_new_options` sits in a footer below the list** and stays in view while the list scrolls. The widget grows by the height of that footer; `height` still sets the height of the scrolling list. After an add, the list opens the block the entry appears in and scrolls to the entry.
- **Select all adds the rows in the order shown, so a `max_selections` cap takes them from the top of the list.** Before, it took the options in the order you passed them, which grouping can rearrange.
- **`listview()` declares the element types in its signature:** `args` is a `tuple[Any, ...]`, `kwargs` a `dict[str, Any]`, and the return type `dict[str, Any] | str | int | list[Any] | None`. A strict type checker, such as pyright in strict mode, then sees no partially unknown types in a call.
- **The listview is tested with Streamlit 1.65.0, the newest release.** The unit, frontend and browser tests pass on it. The package still runs on Streamlit 1.51 or later. For maintainers: `uv.lock` pins Streamlit 1.65.0, up from 1.64.0.

### Fixed

- **A listview whose `key` changes scrolls its `default` into view even when its stylesheet arrives late.** A new `key`, such as one that includes the `default` the way the demo's does, makes Streamlit draw the listview anew, and the browser loads the listview's stylesheet again. On a slow connection the listview scrolled to its default before the stylesheet arrived, so the scroll was lost and the list stayed at its top. With the stylesheet held back 400 ms in Chromium, the 988th of 1,000 options stayed out of view. The listview now waits for its stylesheet, up to about 10 seconds, before it scrolls.
- **The scroll range follows a change of the row height on a rerun.** A listview with a `key`, scrolled away from its top, got `item_height`, `content_font_size` or `show_grid_lines` changed on a rerun, and the rows outside the visible frame kept their old height until the list scrolled back to its top. With 1,000 options and a change to `item_height=50`, the list scrolled over 37,205 px where its rows take 50,354 px, so the scrollbar and the rows below the frame sat at the wrong places. The listview now measures its rows again whenever their height changes, a theme with another font included.
- **Options without a group and entries added via `accept_new_options` show that they belong to no group.** In a grouped list they looked like members of the last group above them, and only the returned value showed otherwise. The add field below the rows looked like part of that group too.
- **The demo clears the selection when you pick another data source or Large size.** Before, the selection outlived its dataset: with **Accept new options** on, every row selected in the old dataset stayed selected as an added entry. Edits to the **Custom** options keep the selection, so the demo still shows how a keyed listview corrects its selection when `options` change.
- **The demo names the Streamlit version it needs: 1.56 or later.** It passes `required` to `st.pills` and `st.segmented_control`, which Streamlit 1.56 added, so Streamlit 1.51 to 1.55 stop it with a `TypeError`. `demo/requirements.txt` now asks for Streamlit 1.56; the package itself still runs on Streamlit 1.51.
- **The demo keeps the live selection while you read the API reference.** The demo ran only the open tab, so a visit to **API reference** removed the live listview, and back on **Demo** it showed nothing selected. Both tabs now run on every rerun, and a switch between them reruns nothing: the listview keeps its selection, its search text and its scroll position. At 100,000 options the switch back to **Demo** takes 1.9 s instead of 9.5 to 12 s in Chromium. Each rerun now also sends the API reference: a click on a built-in city sends 66.6 KB instead of 53.9 KB, before compression.
- **The demo's generated code keeps an empty-string `default`.** The empty string is a valid id, but the generator dropped `default=""` as it drops an empty placeholder, so the copied call started with nothing selected.
- **The demo shows the listview's error for a pasted option whose `group` is a list or a dict.** It crashed with `TypeError: unhashable type` while it collected the group names for its pickers, before `listview()` could name the option.
- **The demo's Theme section shows one theme while another session switches or resets it.** The section read the server's theme once for each part, so a reset between two reads raised `KeyError: None`, and a switch showed one theme in the picker and another theme's file.
- **The item count in a group header is easier to read in a light theme.** It contrasts with the group band at 4.8:1, up from 2.8:1, and meets the 4.5:1 that WCAG AA sets for normal text.
- **Screen readers announce a list with `collapsible_groups=True` as a tree of groups.** Each group header was a button inside the list box, and a list box may contain only options, so a screen reader could misread the list's structure; axe-core, an accessibility checker, reported a critical WCAG violation. The list is now a tree (`role="tree"`). Each group is an item that reports whether it is open (`aria-expanded`), and its options are the items one level below; their `aria-posinset` and `aria-setsize` count the options of their group. The headers left the Tab order, so the list is one Tab stop: ↑ and ↓ stop on the headers, ← closes a group and → opens it, and Enter or Space on a header opens or closes it. The widget looks the same, and a list without collapsible groups stays a list box.
- **In Safari the list's border turns the theme's primary color while the list has focus,** as it does in Chrome and Firefox. Before, it stayed grey after a click into the list, its search field or its add field. The build tool rewrote the style rule into a form that Safari's engine, WebKit, does not update when the focus moves. The rule is now written so that the build tool leaves it unchanged, and a test checks the built stylesheet.
- **Tab from the help icon reaches a link in the help.** The help closed as soon as the focus left the icon, so the link vanished before the focus arrived, and the focus fell back to the page. The help now stays open while the focus is on the icon or inside the help. Esc in the help closes it and returns the focus to the icon.
- **Long help stays inside the browser window.** The help always opened above its icon, so help taller than the room above a listview near the top of the page began above the window's edge, out of reach. It now opens below the icon when it does not fit above and more room is below, takes at most the room on its side, and scrolls. It also keeps clear of the left and right edges of the window and of the sidebar. Beside a label that fills the row, the help was as narrow as the icon, one word per line; it now takes the width its text needs, up to 20rem.
- **A label written as code names the list for a screen reader.** The name dropped every `*`, `_`, `~` and backtick, so the label `` `*` `` left the list without a name, which axe-core reports as a serious WCAG violation, and `` `__init__` `` was announced as "init". Code, escaped characters such as `\*`, and a `*` or `~` with spaces on both sides now keep their text.
- **Turning off `enable_search` on a listview with a `key` shows every row again.** The search text survived the rerun and kept filtering the list, with no field left to show it or to clear it; Select all and Esc acted on the hidden search too. The text now filters only while the field shows, and it comes back with the field.
- **The add field of `accept_new_options` keeps text it cannot take and says why.** At the `max_selections` cap, or for the text of a disabled option, the field cleared the text and selected nothing, without a word. It now keeps the text and shows the reason below the field; at the cap that is the message of `st.multiselect`: "You can only select up to 2 options. Remove an option first."
- **A search in a grouped list keeps the rows of the groups below a group it hides.** The browser rebuilt every row of those groups on each such keystroke; it now keeps them, as it already did in a list without groups.
- **The keyboard focus stays on a row whose id changes type on a rerun.** An app that passed an option's id as `7` and, on the next rerun, as `"7"` (as when a DataFrame column changes from int to str) kept the row on screen, but the focus left it: the focus ring vanished, and Enter selected nothing until an arrow key started again at the top.
- **The list keeps the focused row in view when keys follow each other quickly after a rerun.** A scroll to a row waits up to four frames while the rows around it change size, as they do on the rerun that changed them. A second key pressed during that wait scrolled to its row first, and the earlier scroll then moved the list away from it. The latest scroll now wins, whether it comes from a key, the jump to `default`, or an added entry.
- **The add field resolves text that matches two rows to the first of them on screen.** The options without a group render last in a grouped list, so the first match in `options` could be the lower of the two rows on screen.
- **A link or image in `label` or `help` keeps a `:material/…:` or `:streamlit:` token in its address, title and alt text.** The tokens became icons everywhere in the text, so a link to `https://example.com/:material/check:` pointed at another address, and an image's alt text carried an invisible character. Only the visible text turns these tokens into icons now.
- **A click on an option whose id is an enum member returns that option.** The browser receives an id as JSON, so a `class Color(str, Enum)` member arrives as `"red"` and an `IntEnum` member as `1`. `listview()` looked the id up by `str()`: `"Color.RED"`, or a name such as `"Priority.HIGH"` for an `IntEnum` on Python 3.10. A click highlighted the row while `listview()` returned `None`. It now looks an id up by the value JSON carries, so `default="red"` names the row of `Color.RED` too. Two ids that the browser shows as one row, such as an `int` subclass whose value is `1` and the string `"1"`, raise `ValueError`, as `1` and `"1"` do.
- **`listview()` raises `ValueError` when `st.session_state[key]` holds a value that is not the listview's state.** An app that wrote, say, `{"selection": [1.0]}` or a string under the listview's key saw the rows of `default`, while `listview()` returned a value read from that state, such as `"1.0"` or `None`, on every rerun. The error names the key and the value. A key without a value still means a first run.
- **`listview()` checks the type of `args` and `kwargs`.** `kwargs=42` raised `TypeError` only at the first click, and `args=0` or `kwargs=""` was dropped without a word. A wrong type now raises `ValueError`. As in Streamlit's own widgets, `args` takes a tuple or a list, and `kwargs` a dict with `str` keys.
- **A wheel build stops when it cannot delete the copy of the package that an earlier build left in `build/lib`.** On Windows a file that another program holds open cannot be deleted, and the wheel then shipped a module removed from the source. The build now stops and names the file, and `scripts/verify_wheel.py` rejects a wheel that carries a package file the source tree lacks. The published wheels are not affected: CI and the release job build in a fresh checkout.
- **A click on a listview in `st.sidebar` keeps the keyboard focus, the search text, the open and closed groups and the scroll position.** On about one click in six, Streamlit built the listview anew after the rerun: the frame lost its focus color, the search field its text, the groups their state and the list its scroll position. The selection survived. Streamlit starts the listview's code again on every change of its data or its theme, and the sidebar hands it a new theme object on every render, so one click started it three times within 10 ms. A start that Streamlit cancelled after the listview had drawn ran the listview's cleanup, which removed the widget, and the next start drew a new one. The cleanup now removes the widget only once Streamlit has taken it out of the page. Measured in Chromium with Streamlit 1.65 on the `sidebar` scenario in `scripts/gif/`: 4 of 24 recordings showed the loss before the fix, and 0 of 18 after it.
- **The README states where the selection rules end.** Esc calls `on_change` only when it removes a row. In single mode, selecting another row replaces a disabled selection. Every call checks `default`, also on a listview with a `key` that no longer applies it, so a `default` that names a removed option raises `ValueError`. The `on_change` of a correction runs on the rerun after the parameter change, and the README now shows how to tell such a call from a click. It also says which row a typed entry selects, how long an added entry stays in the list, what the large-list figures measure, and when a wheel build reuses an existing frontend bundle.
- For maintainers: the browser-tier benchmark refuses a `--perf-reps` or `--perf-throttle` below 1. With `--perf-reps 0` it ran the warm-up, wrote no record and passed; with `--perf-throttle 0` it ran unthrottled while each record said 0. It now also turns off websocket compression itself and records the bundle and the Streamlit and Chromium versions, and its comparison report shows the rep count of each side. See [BENCHMARKS.md](BENCHMARKS.md).

### Security

- **`listview()` turns an unexpected value in an added entry into text.** The browser returns the selection to Python as JSON, so a modified page can send any value JSON can express as an added entry: a dict such as `{"$ne": None}`, a list, `None`, `True`, a float, or an int with `abs(value) > 2**53 - 1`. `listview()` returns such a value as `str(value)`: as the entry's `id` and `label` with dict options, and as the entry itself otherwise. An app that puts an added entry into a database query, such as a MongoDB filter, thus receives only a `str` or an `int` with `abs(value) <= 2**53 - 1`. Entries that users type into the add field come back as the table under *Changed* shows.

## [1.0.1] - 2026-10-04

Faster large lists. The API and behavior are unchanged, so upgrading needs no edits.

### Changed

- **Reruns skip rows whose options did not change.** Streamlit sends the options again whenever the listview's payload changes, for example when another parameter changes or a listview with a `key` is clicked. The listview now keeps the option objects whose content is the same, so it does not render their rows again; when one option changes, only its row re-renders. That reuse cuts the listview's own rerun work by 2.5 to 4.5 times at every list size. In a Streamlit app running in Chromium, a rerun that sends unchanged options again at 50,000 rows finishes 20 to 44 % sooner.
- **Clearing the search or expanding a large group now costs time in proportion to the rows.** Rows render in chunks of 100, so bringing thousands of rows back at once no longer slows down with the square of their number. Clearing a search takes 0.84 s instead of 3.8 s at 50,000 ungrouped rows, and 0.18 s instead of 0.32 s at 10,000, in Chromium.
- **Editing one option touches only that option.** A rerun that changes one option in place, for example to disable or relabel it, rebuilds no index over the others.

The first render, scrolling, and the data sent per rerun are unchanged. A rerun that sends the options again still transfers 2.3 to 3.4 MB at 50,000 options.

*Corrected on 2026-10-11:* these notes first said that Streamlit sends the options on every rerun of the app, even when only another widget changed. It sends them only when the listview's payload changes; another rerun sends about 1.5 KB at 10,000 options. The notes also listed the changes under *Performance*, which Keep a Changelog does not define; they now stand under *Changed*.

### Added

- Two-tier performance benchmarks at 100 to 50,000 rows: `npm run bench` measures the React side; `pytest e2e/perf/ --perf-out …` measures the whole app in a real browser with Streamlit. See [BENCHMARKS.md](BENCHMARKS.md).

## [1.0.0] - 2026-09-26

First stable release.

[1.3.0]: https://github.com/LelandGrunt/streamlit-listview/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/LelandGrunt/streamlit-listview/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/LelandGrunt/streamlit-listview/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/LelandGrunt/streamlit-listview/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/LelandGrunt/streamlit-listview/releases/tag/v1.0.0
