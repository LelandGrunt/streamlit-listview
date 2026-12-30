# Row icons with `icon_func`: design

An app can put an icon in front of each row's label. A new parameter, `icon_func`, receives an option and returns its icon: a Material icon, an emoji, or an image such as an SVG logo.

```text
│ ▦  Orders               │   :material/table:
│ 👁  OrdersView           │   :material/visibility:
│ ◈  Sales app            │   gradio-logo.svg
│    Notes                │   no icon
```

```python
ICONS = {
    "Table": ":material/table:",
    "View": ":material/visibility:",
    "App": Path("gradio-logo.svg"),
}

listview(
    "Objects",
    options,
    format_func=lambda o: o["text"],
    icon_func=lambda o: (ICONS.get(o["type"]), o["type"]),
)
```

## Why

The user's words: an icon is "an additional explanation or description for the row, allowing the user to quickly grasp the content of the list view entry". People recognize a familiar icon faster than they read text. Today a label is plain text, so an app can add an emoji to it but no Material icon and no logo.

## Goals

- An app can give a row a Material icon, an emoji, or an image file with one function.
- The icon adds to the label and never replaces it.
- It works for `str`, `int`, and dict options, and for a dict option with its own `label`.
- A user who does not know an icon can learn its meaning, by mouse and by screen reader.
- An app that does not pass `icon_func` sees no change: the same look, the same payload apart from one empty field, the same speed.

## Non-goals

- Icons on group headers. They can follow later without a change to this design.
- Search or sort by icon or by its text. Both keep working on the label.
- A color for a Material icon. It takes the color of the row's text.
- Another version of an image for the dark theme. An app can return a different image after a look at `st.context.theme.type`.
- Raw SVG markup, bytes, PIL images, and emoji shortcodes such as `:apple:`.
- Paths to Streamlit's static files, such as `app/static/logo.svg`.
- An icon on an entry that the user typed under `accept_new_options`. `icon_func` never sees such an entry, as `format_func` never does. Once the app stores the entry in `options`, it gets its icon.

## Anti-goals

The work fails, even if its tests pass, when:

- a row with an icon is higher than the same row without one;
- a screen reader speaks the name of a Material icon, such as "table", that the app did not pass as text;
- a string from the app's data makes the server read a file;
- a click re-renders rows whose icon did not change.

## Approaches

1. **A new parameter `icon_func` (chosen by the user).** It works for every kind of option and changes nothing in existing apps. It costs one more parameter.
2. `format_func` returns the icon and the label. It needs no new parameter. But `format_func` does not run for an option with its own `label`, so such a row could get no icon. A tuple that `format_func` returns shows as text today, so its meaning would change.
3. An `icon` key in the option dict. It is the shortest form when the data already holds the icon. But a `str` or `int` option has no keys, and the README promises that extra keys never render. An app whose dicts already hold an `icon` key would change. With approach 1, `icon_func=lambda o: o["icon"]` does the same.

Markdown in labels was dropped. It would change labels such as `**Apple**`, search and sort would run on the markup, and rendering 5,000 labels took 1.8 seconds instead of 6 ms.

## Design

Unless a point names the user, it is the author's call.

### What `icon_func` returns

`icon_func` stands after `format_func` in the signature and defaults to `None`. It receives the option as passed, as `format_func` does. `listview()` calls it once per option on every run, also for an option with its own `label`.

| Return value | Row shows |
|---|---|
| `":material/table:"` | the Material icon |
| `"👓"` | the text as it is; meant for one emoji or symbol |
| `Path("logo.svg")` | the image file: `.svg`, `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, or `.ico` |
| `"https://…"`, `"http://…"` | the image at this address, which the user's browser loads |
| `"data:image/…"` | the image in the string |
| `None`, `""`, or NaN | no icon |
| a tuple `(icon, text)` | the icon with a text that explains it |

- In a tuple, `icon` is any value from the rows above, and `text` is a `str` or `None`. An empty text counts as `None`. Without an icon the text is dropped, so `(ICONS.get(o["type"]), o["type"])` works for a type that `ICONS` lacks.
- **Only a `Path` reads a file; a string never does.** The icon often comes from the app's data. A string that could name a file would let that data read files of the server, or make a Windows server contact another machine.
- A relative `Path` starts at the working directory, as `open()` does. `listview()` reads each file once per run, so a changed file shows on the next run.
- An SVG file without the `xmlns` attribute gets it, as `st.image` does. A browser draws no such file otherwise.

### What raises `ValueError`

Each message names the option, as the messages for `format_func` do.

- `icon_func` is neither callable nor `None`.
- `icon_func` raises.
- It returns another type, or a tuple that does not hold two values.
- It returns an ASCII string that is not in the table, such as `"table"`, `":apple:"`, or `"logo.svg"`. The message lists the accepted forms. For a string that ends like an image file, also before a query such as `?v=1`, it says to wrap the file name in `Path`.
- It returns an address other than `http://` and `https://`, such as `"ftp://…"`, or one with a space in front.
- The file does not exist, cannot be read, or has another ending.

`listview()` does not know the names of all Material icons, because Streamlit has no public list. A misspelled name shows as cut-off letters. An address that does not load shows an empty space.

### Look

- The icon stands in front of the label in a square box, 1.25 times as wide as the font is high. It scales with `content_font_size`. An image keeps its proportions and shrinks to fit the box; anything larger is cut off.
- **The labels line up.** Once any option has an icon, every row keeps the space for one: a row without an icon and an added entry too. A search does not change this. If no option has an icon, the list looks as it does today.
- A label that wraps does so beside the icon. The icon stands in the vertical middle of the row.
- A Material icon takes the row's text color, so it follows the theme and turns primary on a selected row. An image keeps its own colors. Both fade with a disabled row.

### Meaning in words

The user did not object to this part, which the author proposed.

- With a text, the icon shows it as a tooltip, and a screen reader speaks it before the label: "Table Orders".
- Without a text, a screen reader skips the icon, an emoji included.
- A listview with `disabled=True` shows no tooltip, because it takes no pointer at all. A screen reader still speaks the text.
- The text is plain text, not Markdown.

### Both functions together

This part answers a question of the user. `format_func` supplies the label and `icon_func` the icon. Neither knows of the other.

- A `:material/table:` in a label shows as these characters, as it does today. Only `icon_func` draws an icon, so a row never shows two Material icons.
- An emoji in a label is text. If both functions return one, the row shows both.

The README says so and tells an app to move its emoji from `format_func` to `icon_func`.

### How the icons travel

The payload carries each distinct icon once, in a new field `icons`. Each item names its icon by a key and holds its own text:

```text
icons: {"9f2c…": {kind: "image", value: "data:image/svg+xml;base64,…"}}
items: [{id: 3, label: "Sales app", icon: "9f2c…", icon_text: "App"}]
```

- **The key comes from the content of the icon,** as a short hash, never from its place in the list. An icon that stays keeps its key, and an icon that changes gets another one. `reuseUnchangedItems` compares the fields of the items, so it notices each change and nothing else. With numbers, an app that shows a check mark on the selected row could renumber every icon on a click, and all rows would render again.
- The attached logo takes 1,478 characters. Repeated in each of 5,000 rows it would add 7.4 MB to the payload; this way it adds about 0.25 MB, keys and texts included.
- The text stands in the item, not beside the icon. Rows with one logo and a different text each therefore still ship the logo once.
- An item without an icon has neither field. Without `icon_func`, `icons` is empty.
- Each rerun parses `icons` into new objects. A row must not render again for that reason alone; equal keys mean equal icons.
- Python decides whether an icon is a Material icon, text, or an image, and ships that kind. The browser draws by kind. The rule exists in one language only.
- An app with a different image for each of thousands of rows should return addresses, because every image file travels with the payload. The README says so.

### Drawing

- **Draw an image as a CSS background, not as an `<img>`.** In Chromium, 5,000 rows took 11 ms without icons, 15 ms with a background, and 110 ms with an `<img>`. For 20,000 rows the times were 32, 50, and 330 ms. A background also shows no broken-image sign, and the browser loads it only for the rows it draws.
- An image drawn this way runs no script and loads nothing else, also when it is an SVG. Gradients with equal ids in two logos do not mix.
- Every address passes `transformUri(address, "src")`, the only URL gate, and is quoted so that it cannot leave its `url("…")`. Without the second argument, the gate refuses every `data:` image.
- A Material icon uses the font that the label's icons already use. Its name is hidden from screen readers.

### Testing helper

`Option` in `streamlit_listview.testing` gets two fields at its end, `icon` and `icon_text`, both `None` by default. `icon` holds the string that `icon_func` returned. For a `Path` it holds the `data:image/…` string that ships.

### Where the change goes

| File | Change |
|---|---|
| `_icons.py` (new) | checks the icons, reads the files, and builds the field `icons` |
| `__init__.py` | the parameter, its check, its docstring, and the field `icons` |
| `testing.py` | the two fields of `Option` |
| `frontend/src/types.ts` | the wire format |
| `frontend/src/components/ListItem.tsx`, `listview.css` | draw the icon |
| `frontend/src/Listview.tsx` and the components down to the row | pass the icon to the row and keep the space for it |
| `demo/app.py`, `demo/data.py`, `demo/dataset.py`, `demo/codegen.py` | a picker for `icon_func` beside the one for `format_func`, and the data source *Python apps* |

The paths of the first six rows start at `streamlit_listview/`. `normalize_options` stays as it is: the icons are a separate pass over its result, before `sort_items`.

The demo offers one preset with Material icons and one with logos:

- **The logos** are those of Dash, Gradio, Flask, Shiny, FastHTML, NiceGUI, and Streamlit, as the user asked.
- **A new data source, *Python apps*,** lists fourteen small apps, such as "Sales dashboard" and "Image classifier". The logo in front of each shows the framework it is built with, and the name of the framework is the icon's text. A list of the frameworks themselves would only repeat each label as an icon.
- **The choice of *Python apps* turns the logos on,** and the choice of another source turns them off again. The label and the help text of the listview follow the source the same way. What the user typed or chose stays.
- **The logos are addresses.** They point at the files in the projects' own GitHub repositories, each fixed to one commit. Each preset must stand alone in the generated code; four of the logos are too large to stand in it as `data:` strings (8 to 15 KB), and a `Path` would fail in an app that lacks the file. So the browser of a visitor loads the logos from GitHub, and this repository holds no copy of them.
- **A caption names the owners.** It says that the logos stand for their projects and that no project endorses the demo, and it carries the trademark notice that Posit prescribes for Shiny.

These documents describe the feature:

- `README.md`: the feature list, the signature, the parameter table, *Options*, *Markdown*, and *Testing with AppTest*. Its `format_func` example adds 👓 to views; that part moves to an `icon_func` example;
- the docstring of `listview()`;
- `demo/README.md` and `demo/CLAUDE.md`;
- `CHANGELOG.md`, under *Unreleased*;
- the `CLAUDE.md` files of the wrapper and the frontend, for the rules that a later change could break: only a `Path` reads a file, images are backgrounds, and a key comes from the content of its icon.

### Tests

- Unit tests in Python cover every row of the return table and every error, for `str`, `int`, and dict options.
- Unit tests in the frontend cover the three kinds, the kept space, and which rows render again: only the row whose icon changed, and no row when the icons come in another order.
- An end-to-end test shows one list with all kinds of icon. It compares the height of a row with and without an icon, and the left edges of the labels. It checks the accessible names.
- The axe-core scan runs on that list, in both themes.
- The visual comparison shows no difference in the existing scenarios. The hero GIF therefore stays as it is. A new scenario, `icons`, covers the new look from now on.
- The browser benchmark compares 5,000 rows without `icon_func` before and after the change.

## Size

The change takes 800 to 1,100 lines, tests and documents included. Claude needs about 1 to 1.5 hours for it.

## Left to the builder

- How the icon reaches the row, and how the image source reaches the stylesheet.
- The exact gap between icon and label.
- The wording of the error messages.
- The names of the new functions, classes, test ids, and tests.
