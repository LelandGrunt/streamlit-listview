<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/LelandGrunt/streamlit-listview/HEAD/assets/logo/listview-logo-dark.svg">
    <img src="https://raw.githubusercontent.com/LelandGrunt/streamlit-listview/HEAD/assets/logo/listview-logo.svg" alt="streamlit-listview" width="360">
  </picture>
</p>

[![Open in Streamlit](https://img.shields.io/badge/Open_in_Streamlit-FF4B4B?logo=streamlit&logoColor=white)](https://st-listview-demo.streamlit.app/)
[![PyPI](https://img.shields.io/pypi/v/streamlit-listview?logo=pypi&logoColor=white&color=3775A9)](https://pypi.org/project/streamlit-listview/)
![Python](https://img.shields.io/badge/python-%E2%89%A5_3.11-3776AB?logo=python&logoColor=white)
![Streamlit](https://img.shields.io/badge/Streamlit-%E2%89%A5_1.51-FF4B4B?logo=streamlit&logoColor=white)
![Coverage](https://img.shields.io/badge/coverage-100%25-brightgreen)
[![License](https://img.shields.io/badge/license-Apache_2.0-green)](https://github.com/LelandGrunt/streamlit-listview/blob/HEAD/LICENSE)

# Streamlit Listview

A selectable, scrollable **list widget** for Streamlit — with grouping, search, sorting, multi-select, and native theming. It renders **inline** in the page (no iframe) and inherits your Streamlit theme automatically.

<p align="center">
  <img src="https://raw.githubusercontent.com/LelandGrunt/streamlit-listview/HEAD/assets/listview-tour.gif" alt="A tour of the demo app: multi-select, search, collapsible groups, sorting, a default, themes, 100,000 options and the sidebar" width="800">
</p>

<p align="center"><sub>A 50-second tour of the <a href="https://st-listview-demo.streamlit.app/">demo app</a>: multi-select · search · collapsible groups · sorting · a default far down the list · brand themes · 100,000 options · the sidebar. Recorded with Streamlit's own <em>Record screen</em>.</sub></p>

**Contents:** [Why listview?](#why-listview) · [Installation](#installation) · [Quickstart](#quickstart) · [Parameters](#parameters) · [Options](#options) · [Row icons](#row-icons) · [Sorting](#sorting) · [Collapsible groups](#collapsible-groups) · [Return value](#return-value) · [Changing parameters later](#changing-options-max_selections-or-selection_mode-later) · [Texts and languages](#texts-and-languages) · [Markdown](#markdown-label--help) · [Keyboard](#keyboard) · [Theming](#theming) · [Keying](#keying) · [Testing with AppTest](#testing-with-apptest) · [Large lists](#large-lists) · [Demo](#demo) · [Building from source](#building-from-source) · [License](#license)

## Why listview?

`st.radio` and `st.multiselect` suit a handful of options. `st.radio` offers no search, groups or scrolling, and `st.multiselect` hides its options in a drop-down menu. `listview` keeps the whole list on the page:

- **Single / multi selection** with an optional `max_selections` cap.
- **Grouping** with sticky headers and optional **collapsible groups**. Options without a group render last, under a header of their own.
- **Live search** — filters by label as you type, optionally **pinned** (stays put while the list scrolls).
- **Sorting** — order items, group headers, or both alphabetically (ascending or descending).
- **Select all / Deselect all** toggle for multi-select, scoped to the rows matching the current search — including rows inside collapsed groups (collapse is visual, not a filter) — excluding disabled rows. Select all adds the rows in the order shown, so a `max_selections` cap takes them from the top of the list.
- **Add new options** — users enter values that the list lacks, in a field below it.
  - An added entry comes back in the type of the other options (see [Return value](#return-value)).
  - Text that names an option in the list selects that option instead of adding a duplicate row. [Return value](#return-value) says how text names an option.
  - The list scrolls to the added or selected row, unless the search hides it.
  - The × on an added row, or the Delete key, removes the entry again.
  - At the `max_selections` cap, and for a disabled option, the field selects nothing, keeps the text, and says why. It accepts the text of an option that is already selected.
- **Jump to default** — scrolls the first `default` id into view on first render, and again whenever `default` changes; a collapsed group that holds it opens. The list scrolls, never the surrounding page.
- **Native theming** — pure `--st-*` CSS variables, so light, dark, and custom themes apply automatically. No Bootstrap, no hardcoded palette.
- **Markdown labels & help** — the Markdown of Streamlit's own widgets (GFM + Streamlit directives like `:red[…]`, badges, `:material/icon:`, `:streamlit:`, emoji), with three exceptions (see [Markdown](#markdown-label--help)).
- **Keyboard access and ARIA markup** — the [Keyboard](#keyboard) section lists the keys.
  - The list is a `role="listbox"` and each row an `option`. In a grouped list, each group is a `role="group"` with the name of its header.
  - The list takes its accessible name from your `label`, also when the label is hidden or collapsed.
  - Each option reports its state (`aria-selected`, `aria-disabled`) and its place in the whole list (`aria-posinset`, `aria-setsize`).
  - With `collapsible_groups=True`, a grouped list is a `role="tree"`. Each group is a `treeitem` that reports whether it is open (`aria-expanded`; for a search, see [Collapsible groups](#collapsible-groups)). Its options are the `treeitem`s one level below, and each reports its place in the group.
  - axe-core checks the markup against WCAG 2.1 A and AA in both themes. No screen reader has been tested. [HARNESS.md](https://github.com/LelandGrunt/streamlit-listview/blob/HEAD/HARNESS.md) lists the checks.
- **Row icons** — `icon_func` puts a Material icon, an emoji or an image in front of each label (see [Row icons](#row-icons)). A text can explain the icon.
- **Large lists** — the browser lays out and paints only the rows near the visible frame, so in the benchmark a list of 100,000 options scrolled at 60 frames per second in Chromium (see [Large lists](#large-lists)).
- **Returns what you passed in** — select a dict, get that dict back (metadata and all); an entry the user adds comes back in the same type.

Built on [**Streamlit Components V2**](https://docs.streamlit.io/develop/concepts/custom-components/components-v2): the widget renders inline in the host page (inside a Shadow DOM), not in an iframe.

## Installation

```sh
pip install streamlit-listview
```

With uv, install it into the active virtual environment, or add it to a uv project:

```sh
uv pip install streamlit-listview
uv add streamlit-listview
```

Requires **Python ≥ 3.11** and **Streamlit ≥ 1.51**. The [changelog](https://github.com/LelandGrunt/streamlit-listview/blob/HEAD/CHANGELOG.md) lists the changes of each release.

## Quickstart

```python
import streamlit as st
from streamlit_listview import listview

choice = listview(
    "Pick a fruit",
    ["Apple", "Banana", "Cherry"],
    selection_mode="single",
    key="fruit",
)
st.write("You picked:", choice)
```

Save it as `app.py` and start it with Streamlit (in a uv project, `uv run streamlit run app.py`):

```sh
streamlit run app.py
```

The examples below reuse these imports. Grouped, multi-select, searchable, with a help tooltip:

```python
choice = listview(
    "Pick ingredients",
    [
        {"id": "apple", "label": "Apple", "group": "Fruit"},
        {"id": "banana", "label": "Banana", "group": "Fruit"},
        {"id": "carrot", "label": "Carrot", "group": "Vegetable"},
        {"id": "salmon", "label": "Salmon", "group": "Fish", "disabled": True},
    ],
    selection_mode="multi",
    max_selections=2,
    enable_search=True,
    pin_search=True,
    collapsible_groups=True,
    select_all=True,
    help="Pick up to **two** ingredients.",
    key="ingredients",
)
st.write(choice)
```

## API

<details>
<summary><strong>Full signature</strong></summary>

<!-- fmt:off -->
```python
def listview(
    label,
    options=None,
    *,
    selection_mode="single",          # "single" | "multi"
    default=None,                     # option id, or list of ids (multi)
    format_func=None,                 # maps an option -> display label
    icon_func=None,                   # maps an option -> icon in front of the label
    enable_search=False,
    pin_search=False,                 # sticky search field; requires enable_search=True
    search_placeholder=None,          # None = "Search", or the text from texts
    collapsible_groups=False,
    collapsed_groups=None,            # ["GroupA", ...] | "all" | None — initial state, per group
    ungrouped_label=None,             # header of the options without a group; None = "Other", or from texts
    sort=None,                        # "items" | "groups" | "both" | None
    sort_ascending=True,              # True = A→Z; False = Z→A; only when sort is set
    accept_new_options=False,
    max_selections=None,              # multi mode; single accepts None or 1
    select_all=False,                 # multi mode only; adds a Select all / Deselect all toggle
    placeholder=None,                 # text shown when options is empty
    texts=None,                       # {"add_option": "Add city", ...}; None = English
    height=300,                       # px, >= 100
    item_height=None,                 # px, >= 1; minimum row height (floor), None = auto
    content_font_size=None,           # px, >= 1; font size of rows + group headers, None = theme default
    width="stretch",                  # "stretch" | int (px, >= 1)
    show_grid_lines=True,             # divider lines between rows; False for a compact list
    help=None,                        # Markdown tooltip; shown when label is visible
    disabled=False,
    label_visibility="visible",       # "visible" | "hidden" | "collapsed"
    on_change=None,
    args=None,
    kwargs=None,
    key=None,                         # strongly recommended (see Keying)
) -> dict[str, Any] | str | int | list[Any] | None: ...
```
<!-- fmt:on -->

</details>

### Parameters

| Parameter            | Description                                                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `label`              | Text above the list; renders inline Markdown (see [Markdown](#markdown-label--help)).                                                |
| `options`            | The options — simple `str`/`int` values or dicts (see [Options](#options)).                                                          |
| `selection_mode`     | `"single"` (the default) or `"multi"`.                                                                                               |
| `default`            | Initially selected option id (or list of ids in multi mode); applied at mount only, checked on every call (see [Keying](#keying)).   |
| `format_func`        | Maps an **option** — the dict, or the scalar itself — to its display label; an explicit dict `label` wins (see [Options](#options)). |
| `icon_func`          | Maps an **option** to the icon in front of its label (see [Row icons](#row-icons)).                                                  |
| `enable_search`      | Adds a search field that live-filters the list by label.                                                                             |
| `pin_search`         | Keeps the search field in view while the list scrolls; requires `enable_search=True`.                                                |
| `search_placeholder` | Placeholder text of the search field; `None` (the default) takes it from `texts`, or else shows "Search".                            |
| `collapsible_groups` | Makes every group header a collapse/expand toggle; a double-click toggles all groups.                                                |
| `collapsed_groups`   | Groups that start collapsed: `["GroupA", ...]` or `"all"` (see [Collapsible groups](#collapsible-groups)).                           |
| `ungrouped_label`    | Header of the options without a group, "Other" by default; a group of the same name shares it (see [Options](#options)).             |
| `sort`               | Alphabetical ordering: `"items"`, `"groups"`, `"both"`, or `None` for input order (see [Sorting](#sorting)).                         |
| `sort_ascending`     | `True` = A→Z (the default), `False` = Z→A; only meaningful when `sort` is set.                                                       |
| `accept_new_options` | Lets users add values not in the list; each comes back in the type of the other options (see [Return value](#return-value)).         |
| `max_selections`     | Cap on the multi-mode selection (single mode accepts `None` or `1`).                                                                 |
| `select_all`         | Multi mode only: adds the Select all / Deselect all toggle.                                                                          |
| `placeholder`        | Text shown instead of the list when `options` is empty; for the default, see [Options](#options).                                    |
| `texts`              | Your own texts for the widget, in any language: a dict (see [Texts and languages](#texts-and-languages)); `None` = English.          |
| `height`             | Height of the scrolling list in px (≥ 100); a pinned header and the add field add their own height.                                  |
| `item_height`        | Minimum row height in px — a floor, rows still grow to fit their content; `None` = auto.                                             |
| `content_font_size`  | Font size in px of rows and group headers; `None` = theme default.                                                                   |
| `width`              | `"stretch"` (fill the container, the default) or a pixel width (≥ 1).                                                                |
| `show_grid_lines`    | Divider lines between rows; `False` for a compact, line-free list.                                                                   |
| `help`               | Markdown tooltip beside the label; shown only while the label is visible.                                                            |
| `disabled`           | Disables the whole widget.                                                                                                           |
| `label_visibility`   | `"visible"`, `"hidden"` (keeps the label's space), or `"collapsed"`.                                                                 |
| `on_change`          | Callback invoked when the selection changes, called as `on_change(*args, **kwargs)`.                                                 |
| `args`               | Positional arguments for `on_change`: a tuple or a list.                                                                             |
| `kwargs`             | Keyword arguments for `on_change`: a dict with `str` keys.                                                                           |
| `key`                | Widget identity across reruns — strongly recommended (see [Keying](#keying)).                                                        |

Every invalid argument except `key` raises `ValueError` before the widget renders, a wrong type included. Streamlit checks `key` itself: an empty or duplicate key raises an error of Streamlit's own, which is not a `ValueError`. The flags take a `bool`, and the sizes and `max_selections` a Python `int`: `True`, `300.0` and a NumPy integer are refused. `default` takes one id in single mode and a list of ids in multi mode.

### Options

- **Simple values** (`str | int`): the value is both the id and the label, e.g. `["Apple", "Banana"]`.
- **Dicts**: `{"id": ..., "label": ..., "group": ..., "disabled": ...}`
  - `id` (**required**; `str` or `int`, an enum member of either included — nothing else, not even `bool` or `float`)
  - `label` (optional display text). When it is missing, `None` or NaN, `format_func(option)` supplies the label, or `str(id)` when `format_func` is `None` (the default). `df.to_dict("records")` yields `None` or NaN for a NULL cell.
  - `group` (optional `str`). Options sharing a `group` render under one header. Once any option has a `group`, the options without one render last, under the `ungrouped_label` header. A group named like that header shares their block; set another `ungrouped_label`, such as `"N/A"`, to keep the two apart.
  - `disabled` (optional `bool`; visible but not selectable)
  - any **extra fields**, such as a `payload`, come back untouched in the selection result and never render on their own. Use them to attach metadata to an option. `format_func` and `icon_func` can read them to build the label and to pick the icon (see below).

A NULL cell in the `group` or `disabled` column of a DataFrame raises `ValueError`: only `label` accepts `None` and NaN. Fill the other two columns first. A group with the name of the `ungrouped_label` header, "Other" by default, joins the options without a group:

```python
options = df.fillna({"group": "Other", "disabled": False}).to_dict("records")
```

An empty `options` with `accept_new_options=False` leaves nothing to select: the widget is disabled and shows `placeholder`, by default "No options to select".

`listview()` checks every id, because the frontend identifies each row by JavaScript `String(id)`. Ids must be **unique as rendered**: `1` and `"1"` collide. An `int` id must fit JavaScript's safe-integer range, `abs(id) <= 2**53 - 1`. The options travel as JSON, and a larger int would lose precision in the browser. Pass BIGINT and snowflake keys as strings.

An id that subclasses `str` or `int`, such as a member of `class Color(str, Enum)` or of an `IntEnum`, counts as its value, the form in which JSON carries it: a click on the row of `Color.RED` returns that option, `default="red"` names that row, and `Color.RED` collides with `"red"`. Its label stays `str(id)`, here `"Color.RED"`, unless the option has a `label` or `format_func` supplies one.

`default` ids are validated exactly like option ids: `str` or `int` only (`bool` is rejected), an `int` must satisfy `abs(id) <= 2**53 - 1`, and — unless `accept_new_options=True` — each must name an option by its rendered `String(id)` identity. With `accept_new_options=True` and int options, an unknown `default` must be a whole number (`42` or `"42"`), because it comes back as an int; anything else raises `ValueError`.

`format_func` returns the display label of an option. It runs on the server and receives the **option as passed**: the dict for dict options, the scalar itself for simple values. An explicit `label` always wins, so you can format some rows and write the labels of the rest yourself. The label can use fields that the widget never renders:

```python
listview(
    "Objects",
    options=[
        {"id": 1, "text": "Orders", "type": "Table"},
        {"id": 2, "text": "OrdersView", "type": "View"},
    ],
    format_func=lambda o: o["text"],
)
# rows read "Orders" and "OrdersView"
```

Two things to know about which options reach it:

- `{"label": None}` and `{"label": nan}` *carry* a `label` key and still go through `format_func`, because neither is usable display text — and that is exactly what `df.to_dict("records")` produces for a NULL cell. So "all my dicts have a `label`" is not a safe assumption; write the formatter to cope, or it will raise a `ValueError` naming the option.
- Scalar options arrive as themselves, so one formatter has to handle both shapes if your data mixes them: `option["id"] if isinstance(option, dict) else option`.

With `format_func=None` (the default), the label is `str(id)`. Do not pass `str` itself: it would receive the whole option and show the repr of a dict. The function receives your own object, not a copy, so treat the option as read-only.

#### Row icons

`icon_func` puts an icon in front of the label, so users recognize an entry before they read it. It receives the option as passed, as `format_func` does, but it runs for every option, also for one with its own `label`:

```python
ICONS = {
    "Table": ":material/table:",
    "View": "👓",
    "App": "https://raw.githubusercontent.com/LelandGrunt/streamlit-listview/HEAD/assets/logo/listview-mark.svg",
}

listview(
    "Objects",
    options=[
        {"id": 1, "text": "Orders", "type": "Table"},
        {"id": 2, "text": "OrdersView", "type": "View"},
        {"id": 3, "text": "Sales app", "type": "App"},
        {"id": 4, "text": "Notes", "type": "Text"},
    ],
    format_func=lambda o: o["text"],
    icon_func=lambda o: (ICONS.get(o["type"]), o["type"]),
)
# "Notes" shows no icon, because ICONS holds none for "Text"
```

| `icon_func` returns         | The row shows                                                              |
| --------------------------- | -------------------------------------------------------------------------- |
| `":material/table:"`        | the Material icon, in the color of the row's text                          |
| `"👓"`                       | the emoji or symbol, unless it is ASCII, such as `"#"`                     |
| `Path("logo.svg")`          | the image file: `.svg`, `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp` or `.ico` |
| `"https://…"`, `"http://…"` | the image at this address                                                  |
| `"data:image/…"`            | the image in the string                                                    |
| `None`, `""`, NaN, `pd.NA`  | no icon                                                                    |
| a tuple `(icon, text)`      | any icon from above, with a text that explains it                          |

Anything else, such as `"table"` or a file that does not exist, raises a `ValueError` that names the option.

- **Only a `Path` reads a file; a string never does.** Icons often come from your data. If a string could name a file, that data could read files of your server. A relative path starts at the working directory; `Path(__file__).parent / "logo.svg"` finds a file beside your script.
- **The text shows as a tooltip, and a screen reader speaks it before the label:** "Table Orders". Without a text, a screen reader skips the icon. A listview with `disabled=True` shows no tooltip.
- **Any other string with a non-ASCII character shows as it is.** `listview()` tells an emoji from a word by its characters only. `"table"` raises, but `"Größe"` shows as text in the place of the icon.
- **The labels line up.** Once any option has an icon, every row keeps the space for one. An entry that the user added has no icon.
- **A Material icon follows the theme, an image does not.** Where an image is hard to see on a dark background, return another one while `st.context.theme.type` is `"dark"`.
- **A misspelled Material name shows as cut-off letters.** Streamlit publishes no list of the names, so `listview()` cannot check them.
- **An image file travels to the browser with every payload,** once for all rows that show it. For thousands of different images, return addresses. [Large lists](#large-lists) gives the size that icons add per row.
- **The user's browser loads an address from its host,** not through your server. Return `https://` addresses if your app runs on `https`. There, a browser requests an `http://` image over `https` too. If the image's host is an IP address, the browser [blocks it](https://developer.mozilla.org/en-US/docs/Web/Security/Mixed_content).
- **`format_func` and `icon_func` do not know of each other.** A `:material/…:` in a label shows as these characters. An emoji in a label shows beside the icon, so move it from `format_func` to `icon_func`.

### Sorting

By default (`sort=None`) the list keeps the order you pass, group by group: each group appears where its first option stands and collects its options in their input order. The options `A1`, `B1`, `A2` of the groups A and B therefore render as `A1`, `A2`, `B1`. Set `sort` to reorder alphabetically by the displayed label / group name (case-insensitive, stable):

- `sort="items"` — sort options within each group; group order unchanged.
- `sort="groups"` — sort the group headers; option order within a group unchanged.
- `sort="both"` — sort both.

`sort_ascending=False` reverses the order. **Options without a group always render last**, below every group, whatever `sort` says; the options of the group named like `ungrouped_label` render and sort with them. Entries added via `accept_new_options` follow them and are not sorted.

### Collapsible groups

With `collapsible_groups=True` every group header becomes a toggle. `collapsed_groups` (`["GroupA", ...]` or `"all"`) is **initial state, applied per group the first time that group appears while `collapsible_groups=True`**. For the groups your options already contain, that is the mount. A group that arrives later, with options fetched asynchronously or loaded behind a button, gets its initial state on the rerun that first brings it in. Once a group has been seen, the user owns it: a `collapsed_groups` change on a keyed instance does not collapse it again; change the `key` to re-apply it (see [Keying](#keying)). Groups shown only while `collapsible_groups=False` do not count as seen, so enabling `collapsible_groups` later on a keyed instance applies `collapsed_groups` to them at that point.

A double-click on a header opens or closes all groups. The first click toggles its group, and the second gives every other group the same state. That includes a group that the search hides. On the keyboard, Shift+← closes all groups and Shift+→ opens them. Nothing in the widget shows this, so mention it in `help` when your list has many groups.

With `collapsed_groups="all"`, a **group that first appears after mount starts collapsed** too. To append an open group to a live list, name the collapsed groups in a list instead of using `"all"`. A group that disappears and later comes back still counts as seen, so it returns **open**.

In a grouped list, the header of the options without a group is a toggle too. `collapsed_groups="all"` collapses it, and so does a list that names `ungrouped_label`.

A search shows the matching rows of a closed group too. The group itself stays closed: its chevron and `aria-expanded` still report it closed, and its rows hide again when the search is cleared. A screen reader is therefore told that the group is collapsed while its matching rows are in the list.

The widget itself opens a collapsed block in two cases. When the user adds an entry, the list opens the block the entry appears in and scrolls to it; an entry the search does not match stays hidden until the search is cleared. When the list scrolls its `default` into view, it first opens the block that holds it.

### Return value

You get back what you passed in:

- **single** → the selected option exactly as passed (dict or scalar), or `None`.
- **multi** → a list of the selected options, in selection order; `[]` if none.

An entry the user adds via `accept_new_options` comes back in the type of the other options:

| `options` are …           | The user adds | You get back                        |
| ------------------------- | ------------- | ----------------------------------- |
| all dicts                 | `Mango`       | `{"id": "Mango", "label": "Mango"}` |
| all `int`                 | `42`          | `42`                                |
| all `str`, mixed, or none | `Mango`       | `"Mango"`                           |

- With int options the add field accepts only a whole number written plainly — `42` or `-5`, not `007`, `+5` or `1.5` — and shows a hint below the field for anything else. Text that matches an existing row still selects that row.
- With dict options the added entry's `id` is the typed text, even when your own ids are ints, so `entry["id"] not in my_ids` tells added entries apart.
- An unknown `default`, and a selected id that a keyed widget keeps after you remove it from `options`, follow the same rule. Such an entry is built from the id alone: a removed dict option comes back as `{"id": ..., "label": ...}`, with its id as the label and without its other fields.
- One exception: an entry added while the options had another type — `"abc"`, added before int options arrived — still shows as a row, so it comes back as the typed string.

The add field trims the text, then looks for a row it names in three passes; the first pass that finds one decides:

1. a row whose id, written as text, is exactly the text;
2. a row whose visible label is the text, ignoring case as the search does;
3. a row whose id is the text, ignoring case.

Within a pass, the row higher in the list wins. With the options `{"id": "Paris", "label": "Berlin"}` and `{"id": "other", "label": "Paris"}`, the text `Paris` therefore selects the row that reads Berlin. Text that names no row becomes a new entry.

An added entry is a row of the widget only: `listview()` never adds it to your `options`. It stays in the list after a deselection, until the user removes it or the widget loses its state. A move between `st.sidebar` and the main body keeps only the entries still selected. A new `key`, or a parameter change on a widget without one, starts again from your `options` and `default`.

To keep an entry, add the returned value to options you store yourself, such as a list in `st.session_state`. From then on, its row is that option.

**The user removes an added entry** with the × on its row. While the row has the focus, Delete and Backspace remove the entry too. The × shows on every row that is not in your `options`:

- an entry the user typed;
- an entry that only `default` names, which returns when the widget starts again;
- a selected option that a keyed widget keeps after you remove it from `options`.

The removal of a selected entry deselects it and calls `on_change`. The removal of any other entry changes no returned value and calls nothing. An entry that you store in your `options` is an option and has no ×, so your app offers its removal. A disabled listview shows no ×.

### Changing `options`, `max_selections` or `selection_mode` later

On a **keyed** widget the selection survives a rerun (an unkeyed one remounts and resets), so it can outlive the data it was made against. When that happens the widget re-derives the selection from the current data and **commits the correction**, so the rows you see and the value `listview()` returns cannot disagree. In selection order, it drops:

- ids that are no longer in `options` (kept as new entries when `accept_new_options=True`, in the type of the current options — see [Return value](#return-value));
- everything past a freshly lowered `max_selections` — the earliest-selected survive;
- everything past the first entry when `selection_mode` flips from `"multi"` to `"single"`.

A selected option that merely became `disabled` is **not** dropped. The user cannot remove a disabled selection by clicking it, with Esc or with Deselect all. In single mode, though, selecting another row replaces it, as it replaces any selection. The corrections above apply to it as to any other row.

Three consequences to plan for:

- **`on_change` fires once**, on the rerun after the one that changed the parameters: the widget receives the new parameters in that rerun, and its correction starts the next one. A correction is written back through the same channel a click uses, and Components V2 offers no second one, so the callback receives no sign of where a change came from. The returned value shows it; see the example below.
- **The returned value never shows the uncorrected selection.** The write-back triggers the rerun that carries the correction, so it arrives one rerun late. `listview()` therefore applies the same rules before it returns. It never returns more options than you allow or one row twice, and it returns an option you removed only as a new entry, under `accept_new_options=True`:
  - it matches ids to options by their rendered `String(id)` identity;
  - it drops an id that matches no option, or keeps it as a new entry in the type of the other options when `accept_new_options=True`;
  - it collapses duplicate spellings of one row;
  - it truncates the multi list to `max_selections` and keeps the earliest-selected entries, as the widget does.

  The returned value is therefore current on every rerun. Once you add the int `7` to `options`, for example, a typed `"7"` comes back as that option on the same rerun.
- **`default` must still fit.** A keyed widget applies `default` only at mount, but every call checks it against the current parameters, whatever the widget has selected. A `default` that names a removed option (without `accept_new_options`), holds more ids than a lowered `max_selections`, or is a list after a switch to `"single"` raises `ValueError`. Change `default` together with the parameters, or pass `None`.

The rerun that changes the parameters already returns the corrected value. The rerun that a correction's callback belongs to therefore returns the same value again, while the rerun after a click returns a new one. To act on user input only, let the callback set a flag, and compare the value with the one the previous run returned:

```python
def mark_changed():
    st.session_state.fruit_changed = True


one_only = st.toggle("One fruit only")
fruit = listview(
    "Fruit",
    ["Apple", "Banana", "Cherry"],
    selection_mode="multi",
    max_selections=1 if one_only else None,
    on_change=mark_changed,
    key="fruit",
)
changed = st.session_state.pop("fruit_changed", False)
if changed and fruit != st.session_state.get("fruit_last"):
    st.toast(f"You picked {fruit}")  # a click or a key, never a correction
st.session_state.fruit_last = fruit
```

The flag matters: the rerun that changes the parameters calls no callback, yet its value can differ from the one before.

### Texts and languages

`texts` replaces the texts that the widget shows, for another language or for your own wording:

```python
listview(
    "City",
    ["Berlin", "Paris"],
    accept_new_options=True,
    texts={"add_option": "Add city"},
    key="city",
)
```

It takes a dict with any of these keys. A missing key keeps the English text.

| Key                    | English text                                                                  | Where it shows                                                                                                 |
| ---------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `search_placeholder`   | "Search"                                                                      | In the empty search field.                                                                                     |
| `ungrouped_label`      | "Other"                                                                       | As the header of the options without a group.                                                                  |
| `no_options`           | "No options to select"                                                        | Instead of the list, when `options` is empty and `accept_new_options=False`.                                   |
| `add_option`           | "Add option"                                                                  | In the empty add field of `accept_new_options`. A screen reader speaks it as the name of the field.            |
| `remove_option`        | "Remove (Delete key)"                                                         | As the tooltip of the × on an added entry. A screen reader speaks it as the description of the row.            |
| `select_all`           | "Select all"                                                                  | On the toggle of `select_all`.                                                                                 |
| `deselect_all`         | "Deselect all"                                                                | On the same toggle, once every option that it covers is selected, or some are and `max_selections` is reached. |
| `whole_number_hint`    | "Enter a whole number"                                                        | Below the add field, when all options are `int` and the user enters something else.                            |
| `disabled_option_hint` | "That option is disabled"                                                     | Below the add field, when the user enters a disabled option.                                                   |
| `max_selections_hint`  | "You can only select up to {max_selections} options. Remove an option first." | Below the add field, when the selection is full. The number replaces `{max_selections}`.                       |

Your `max_selections_hint` has one form for every number, so choose a wording that suits 1 as well as 5: "Höchstens {max_selections} auswählbar" needs no plural.

The texts render as plain text, not as Markdown. An unknown key and an empty text raise `ValueError`. A keyed widget keeps its selection when its texts change.

To serve several languages, keep one dict per language and let `pick_texts` choose by the language of the user's browser:

```python
import streamlit as st
from streamlit_listview import listview, pick_texts

TEXTS = {
    "de-DE": {
        "search_placeholder": "Suchen",
        "ungrouped_label": "Sonstige",
        "no_options": "Keine Optionen verfügbar",
        "add_option": "Option hinzufügen",
        "remove_option": "Entfernen (Entf-Taste)",
        "select_all": "Alles auswählen",
        "deselect_all": "Auswahl aufheben",
        "whole_number_hint": "Nur ganze Zahlen eingeben",
        "disabled_option_hint": "Diese Option steht nicht zur Wahl",
        "max_selections_hint": "Höchstens {max_selections} auswählbar. Zuerst eine Option abwählen.",
    },
    "fr-FR": {"add_option": "Ajouter une option"},
}

cities = listview(
    "City",
    ["Berlin", "Paris"],
    selection_mode="multi",
    accept_new_options=True,
    texts=pick_texts(TEXTS, st.context.locale),
    key="cities",
)
```

`pick_texts` ignores case and treats `_` as `-`. The first match decides:

1. The key that equals the locale.
2. The key that equals the locale without its last part, one part at a time: `zh-Hant-TW`, `zh-Hant`, `zh`.
3. The first key of the same language: `de-AT` finds `de-DE`.

Step 3 can pick a poor match: a `zh-TW` user, who reads Traditional Chinese, would get the Simplified Chinese of `zh-CN`. Add both keys.

Without a match, `pick_texts` returns `None`, and the widget shows the English texts. To fall back to another language, add an empty dict for English, so that users who read English keep it:

```python
TEXTS = {"en": {}, "de-DE": {"add_option": "Option hinzufügen"}}
texts = pick_texts(TEXTS, st.context.locale)
if texts is None:  # neither English nor German
    texts = TEXTS["de-DE"]
```

Three parameters win over `texts` when you pass them: `search_placeholder` over the key of the same name, `ungrouped_label` likewise, and `placeholder` over `no_options`.

The translated `ungrouped_label` is the name of that header everywhere. A group of your own with that name joins its block. To start with the block collapsed, name the header of the picked language in `collapsed_groups`:

```python
texts = pick_texts(TEXTS, st.context.locale)
header = (texts or {}).get("ungrouped_label", "Other")
listview(
    "City",
    [{"id": "Berlin", "group": "Germany"}, "Paris"],
    collapsible_groups=True,
    collapsed_groups=[header],
    texts=texts,
    key="city",
)
```

If you check your code with a type checker, annotate the table: `TEXTS: dict[str, ListviewTexts] = {...}`. The package exports `ListviewTexts`, which names the ten keys. Your editor then completes them, and the type checker reports a misspelled one. A plain `dict[str, str]` works too.

Three names that only a screen reader speaks stay English: "Search" for the search field, "Clear search" for its button, and "Help for" with the label for the help icon.

### Markdown (label & help)

`label` and `help` render Markdown the way Streamlit's own widgets do:

- **`label`** — restricted **inline** tier: bold, italics, strikethrough, inline `code`, links, inline images, plus Streamlit's extras. Block elements are suppressed. The extras are:
  - colors: `:red[…]`, `:red-background[…]` and `:red-badge[…]`, also with `orange`, `yellow`, `green`, `blue`, `violet` and `gray`;
  - CSS colors: `:color[…]{foreground="#d50000" background="yellow"}`;
  - text styles: `:small[…]` and `:shimmer[…]`;
  - icons: `:material/icon:`, `:streamlit:` and emoji shortcodes;
  - typographic symbols: `->` becomes →, `>=` becomes ≥.
- **`help`** — full **GitHub-Flavored Markdown** (headings, lists, tables, blockquotes, fenced code, …) plus the same extras. Shown only when `label_visibility="visible"`.

> **Note:** Three Streamlit features are not supported. LaTeX/KaTeX (`$…$`) and the `rainbow` and `primary` colors (`:rainbow[…]`, `:primary-badge[…]` and the like) render as literal text. There is no `unsafe_allow_html`: raw HTML stays escaped.

Only `label` and `help` render Markdown. Option labels, the labels `format_func` returns, group names, `ungrouped_label` and the entries of `texts` render as plain text: the label `**Apple**` shows its asterisks. To show a Material icon in a row, use `icon_func` (see [Row icons](#row-icons)).

### Keyboard

Tab into the list, then:

| Key                | Effect                                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------------------------- |
| ↑ / ↓              | Moves the focus to the previous or next row; disabled rows are skipped.                                          |
| Home / End         | Moves the focus to the first or last row.                                                                        |
| Enter / Space      | Selects the focused row, or deselects it when it is selected.                                                    |
| Delete / Backspace | Removes the focused row when it shows a ×. The focus moves to the row below, else to the one above.              |
| `/`                | Moves to the search field (with `enable_search=True`).                                                           |
| Esc                | Clears the search text; with an empty search, clears the selection, and calls `on_change` if that removed a row. |
| →                  | With `collapsible_groups=True`: opens a closed group; on an open group, moves to the group's first row.          |
| ←                  | With `collapsible_groups=True`: closes an open group; on a row, moves to the row's group header.                 |
| Shift + →          | With `collapsible_groups=True`: opens all groups.                                                                |
| Shift + ←          | With `collapsible_groups=True`: closes all groups; from a row, moves to its group header, except in a search.    |

Esc works the same in the search field. A disabled row stays selected when Esc clears the selection.

A screen reader speaks the text of the ×, "Remove (Delete key)", as the description of the row. On a touchscreen without a keyboard, a screen reader offers no way to remove an entry.

With `collapsible_groups=True` the group headers take the focus too: ↑ / ↓, Home and End stop on them, and Enter or Space opens or closes the focused group. The list is a single Tab stop.

The help icon beside the label opens the help when it takes the focus. Tab moves on into the help: to its first link, or, when the help is too long for the room beside the icon and scrolls, to the help itself, which ↑ and ↓ then scroll. Esc closes the help and returns the focus to the icon.

### Theming

All styling uses Streamlit's `--st-*` CSS custom properties (e.g. `--st-primary-color`, `--st-background-color`, `--st-text-color`, `--st-font`, radius variables), so light, dark, and custom themes apply automatically. The label, help icon, and tooltip replicate Streamlit's built-in widget look.

The list itself looks like an open `st.selectbox` menu, and each state borrows the native widget that plays the same part:

- **Hover** — the menu's gray highlight pill, computed with the same formula Streamlit's theme uses, so it follows custom themes too.
- **Selected rows** — an active `st.pills`: the primary color at 10 % with primary-colored text.
- **Group headers** — the `st.dataframe` header band.
- **Search and add fields** — the fill and the border of `st.text_input`.
- **Frame** — turns the primary color only while the widget has focus, like every native input; hovering or scrolling leaves it alone. A click anywhere inside the frame, including the empty space below a short list, focuses the list.

In `st.sidebar`, the list paints the surface of an `st.selectbox` menu that opens there. You configure nothing:

- **List** — `--st-background-color` in the main body and `--st-secondary-background-color` in the sidebar, as Streamlit's own menus do. The built-in themes of Streamlit 1.67 and later give the sidebar colors of its own, so a list there differs from one in the main body, as the two menus do.
- **Search and add fields** — the other one of the two colors, so they stand out from the list wherever your theme gives the two different values.
- **Custom themes** — a `[theme.sidebar]` section applies too, because every color comes from the theme's variables.

The hover highlight uses CSS relative color syntax and `round()` (Chrome/Edge 125+, Firefox 128+, Safari 18+). Older browsers show a close approximation instead.

### Keying

`key` is **strongly recommended for any dynamic app.** With a `key`, Streamlit updates the existing element in place when other parameters change, so frontend-local UI state (collapse, search text, focus, scroll) **and** the selection survive. Without a `key`, *any* parameter change remounts the widget and resets that state — so changing the `key` is the deliberate way to reset the widget. A counter in the key resets it on demand:

```python
if st.button("Reset fruit"):
    st.session_state.fruit_resets = st.session_state.get("fruit_resets", 0) + 1
listview(
    "Fruit",
    ["Apple", "Banana", "Cherry"],
    default="Apple",
    key=f"fruit-{st.session_state.get('fruit_resets', 0)}",
)
```

A keyed widget's selection also survives moving it between containers (say `st.sidebar` ↔ the main body): the move rebuilds the frontend, but the widget re-seeds its rows from the selection persisted in `st.session_state`, so the rows and the returned value both carry over — only frontend-local UI state (search text, scroll, collapse) resets. Keep data of your own under another key: a value in `st.session_state[key]` that is not the listview's state raises `ValueError`, because the rows could not show it while `listview()` returned it.

The selection lasts as long as Streamlit keeps the widget's state. When a script run ends without calling `listview()` for a key, Streamlit deletes that widget's state, as it does for its own widgets, and the next call starts again from `default`. This happens when the call sits in a branch that a run skips, such as an `if` or a tab created with `on_change="rerun"`. To keep the selection, call `listview()` on every run; `st.tabs` without `on_change` runs the code of every tab.

Because the selection survives, two parameters only take effect at mount: changing `default` on a keyed widget moves neither the displayed selection nor the returned value — it only scrolls the newly named row into view — and changing `collapsed_groups` never re-collapses a group that has already been shown ([Collapsible groups](#collapsible-groups)). Change the `key` to re-apply either. Every call still checks `default` against the current parameters. A keyed selection that no longer fits the current parameters is corrected instead — see [Changing `options`, `max_selections` or `selection_mode` later](#changing-options-max_selections-or-selection_mode-later).

### Testing with AppTest

`streamlit_listview.testing` reads and sets a keyed listview in a test that runs your app through Streamlit's [`AppTest`](https://docs.streamlit.io/develop/api-reference/app-testing). `AppTest` shows a listview as a generic element without `set_value()`, so the helper does that part. `import streamlit_listview` works outside a running app, so pytest can import your app's modules before `AppTest` runs.

```python
from streamlit.testing.v1 import AppTest
from streamlit_listview.testing import get_listview

at = AppTest.from_file("app.py").run()
tables = get_listview(at, "tables")
assert [option.id for option in tables.options] == ["dbo.Customers", "dbo.Orders"]
tables.set_selection("dbo.Orders").run()
assert at.markdown[0].value == "Selected: Orders"
```

`get_listview(at, key)` returns the listview with that `key` from the last run, or raises `KeyError`. Call it after `at.run()`. When the last run raised, the `KeyError` names the exception. The element reads the latest run on every access, so it stays current across runs; it raises the same `KeyError` once a run renders no listview with its key.

| Attribute | Value |
| --- | --- |
| `key`, `label`, `disabled`, `selection_mode`, `max_selections`, `accept_new_options` | the listview's parameters |
| `options` | a list of `Option(id, label, group, disabled, icon, icon_text)`, in the order `sort` gave them; `icon` is the string `icon_func` returned, or the `data:` string of its image file |
| `selection` | the ids stored for the listview, read on each access |

`set_selection(ids)` takes one id, a list or a tuple of ids, or `None` to clear the selection. `run()` then reruns the app. Ids match options as rows do, so `"7"` selects the int option `7`. `selection` holds ids, while your app gets what `listview()` returns, such as the whole dict of a dict option.

`set_selection` raises `AppTestError` (from `streamlit.testing.v1`) for a selection that no user can make:

- the listview is disabled;
- an id names no option;
- two ids name the same option;
- an id names a disabled option that the selection does not hold yet;
- single mode gets more than one id, or multi mode more ids than `max_selections`.

The helper has six limits:

- It reaches only a listview with a `key`, because it writes the selection to `at.session_state[key]`.
- **`on_change` does not fire**, unlike `set_value()` on Streamlit's own widgets. Test a callback in a browser, for example with Playwright.
- It adds no new entries, even with `accept_new_options`.
- The browser keeps a disabled option that the selection holds; a test can drop it.
- It sets the selection only. Search, collapsing groups, scrolling and the keyboard run in the browser; test them in a browser test.
- It needs Streamlit 1.66 or later. Under an older Streamlit, importing `streamlit_listview.testing` raises `ImportError`.

### Large lists

The widget creates every row, but the browser lays out and paints only the rows near the visible frame. The figures below come from the [reference run of the benchmark](https://github.com/LelandGrunt/streamlit-listview/blob/HEAD/BENCHMARKS.md#reference-run-100-to-100000-rows), which also describes its method: Chromium 153 and Streamlit 1.65 on a laptop with a Core Ultra 7 155H, server and browser on the same machine, and 100,000 options in groups of 100. Each figure is the median of three runs.

| Measurement                     | Median | Measured from … to …                                                                             |
| ------------------------------- | ------ | ------------------------------------------------------------------------------------------------ |
| The list appears                | 1.1 s  | a click that shows the list in a loaded page, to the first frame drawn after the last row exists |
| The app settles after a click   | 0.5 s  | a click on a row, to the frame after the rerun, or to the end of a later task of 50 ms or more   |
| A scroll frame, 95th percentile | 18 ms  | 60 scripted scroll steps; one frame at 60 Hz takes 17 ms                                         |

The figures leave out loading the page and its scripts, and the network between server and browser.

Firefox before 125 and Safari before 18 lay out and paint every row, so there a large list scrolls and reacts more slowly.

Streamlit sends the whole option list to the browser again on every rerun that changes the listview's parameters and, for a listview with a `key`, its selection. The size grows with the number of options and the length of their ids, labels and group names: the benchmark's 100,000 options took 6.7 MB. An icon adds 28 bytes to its option. The text of an icon adds 17 bytes plus its own length. With an icon and the text "Table" on every row, the same options take 11.7 MB.

In the demo app, whose 100,000 options make a 6.75 MB message, websocket compression cut it to 0.48 MB on the network, for about 0.1 s more server CPU. Turn it on in your app's `.streamlit/config.toml`:

```toml
[server]
enableWebsocketCompression = true
```

## Demo

An interactive playground — the parameters as live controls, plus a generated code snippet and an API reference — lives in [`demo/`](https://github.com/LelandGrunt/streamlit-listview/tree/HEAD/demo). The [hosted demo](https://st-listview-demo.streamlit.app/) runs the latest release from PyPI. To run the demo of a checkout, from the repository root:

```sh
uv run streamlit run demo/app.py
```

The demo needs Streamlit ≥ 1.56 and the package **installed**. The first `uv run` installs both and compiles the frontend into `streamlit_listview/frontend/build/` (a generated, git-ignored artifact); that step needs Node.js ≥ 24 and npm. After an edit under `streamlit_listview/frontend/src/`, run `npm run build` again (see [Building from source](#building-from-source)). See [`demo/README.md`](https://github.com/LelandGrunt/streamlit-listview/blob/HEAD/demo/README.md) for details.

## Building from source

### Development install (editable)

From the directory containing the root `pyproject.toml`:

```sh
uv venv   # once, if there is no .venv yet
uv pip install -e . --reinstall-package streamlit-listview
```

The second command installs the package again on every run and leaves installed
dependencies alone. Each run also builds the frontend, which needs Node.js ≥ 24
and npm. Set `LISTVIEW_SKIP_NPM_BUILD=1` to skip that build when the bundle is
current, such as after `npm run build` in `streamlit_listview/frontend/`.

### Checks before each commit

[pre-commit](https://pre-commit.com/) runs these checks before each commit, and
CI runs them on every file:

- Python: [ruff](https://docs.astral.sh/ruff/) (lint and format),
  [ty](https://docs.astral.sh/ty/) (type check) and `uv audit` (known
  vulnerabilities in `uv.lock`).
- Frontend: `tsc` (type check), [oxlint](https://oxc.rs/) (lint),
  [Prettier](https://prettier.io/) (format) and `npm audit` (known
  vulnerabilities in `package-lock.json`).
- Whole repository: [gitleaks](https://github.com/gitleaks/gitleaks) (secrets),
  [typos](https://github.com/crate-ci/typos) (spelling) and
  [markdownlint-cli2](https://github.com/DavidAnson/markdownlint-cli2)
  (Markdown).

Set up the hook once per clone. The frontend checks also need `npm ci` in
`streamlit_listview/frontend/`.

```sh
uv tool install pre-commit
pre-commit install --allow-missing-config
```

`pre-commit run --all-files` runs every check on demand.

### Run the tests

The Python tests need the `devel` extra, which `uv run` installs:

```sh
uv run --extra devel pytest tests/
```

The frontend tests check the built bundle, so build it first. Run both commands
in `streamlit_listview/frontend/`, after `npm ci`:

```sh
npm run build
npm test
```

The browser tests need the bundle too, and Chromium:

```sh
uv run --extra devel playwright install chromium
uv run --extra devel pytest e2e/
```

[HARNESS.md](https://github.com/LelandGrunt/streamlit-listview/blob/HEAD/HARNESS.md)
describes every check and the stage at which it runs.

### Build a wheel

```sh
uv build
```

The build backend compiles the frontend from the current sources (`npm ci` if
needed, then `npm run build`) before packaging, so the wheel bundles that
`streamlit_listview/frontend/build` **and** the nested
`streamlit_listview/pyproject.toml` component manifest (Streamlit reads it at
runtime to resolve the asset globs). This produces `dist/`:

- `dist/streamlit_listview-1.3.0-py3-none-any.whl`
- `dist/streamlit_listview-1.3.0.tar.gz` (sdist)

Two builds reuse the bundle already in `streamlit_listview/frontend/build`
instead of compiling it: a build with `LISTVIEW_SKIP_NPM_BUILD=1`, and a build
from the sdist, which ships the bundle without the frontend sources. Both check
only that the bundle holds one JS and one CSS file, not that it matches the
sources. After a frontend edit, run `npm run build` before such a build.

### Requirements

- Python ≥ 3.11 and Streamlit ≥ 1.51 — to use the package
- Streamlit ≥ 1.66 — to use `streamlit_listview.testing`, and to run the
  test suite of a checkout
- Streamlit ≥ 1.56 — to run the demo, which passes `required` to `st.pills`
  and `st.segmented_control`
- Node.js ≥ 24 (LTS) and npm — only to build the frontend from a checkout; a
  wheel from PyPI ships it built
- [uv](https://docs.astral.sh/uv/) — for the commands shown above; the package
  does not need it

## License

Apache-2.0 (see [`LICENSE`](https://github.com/LelandGrunt/streamlit-listview/blob/HEAD/LICENSE)). Bundled/ported third-party code is attributed in [`NOTICE`](https://github.com/LelandGrunt/streamlit-listview/blob/HEAD/NOTICE).

## AI

Built with Claude Code (models Opus 4.8, 5 and 5.5, and Fable 5 and 5.1) and the superpowers plugin, reviewed by OpenAI GPT-6.1 Sol.
