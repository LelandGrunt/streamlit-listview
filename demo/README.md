# Listview Demo

An interactive playground and API reference for the `listview` component, a
selectable list for Streamlit. The [root README](../README.md) documents the
component itself.

The [hosted demo](https://st-listview-demo.streamlit.app/) runs the latest
release from PyPI; `demo/requirements.txt` pins its version. The command under
[Run the demo](#run-the-demo) runs the demo of your checkout instead, with the
package built from its sources.

## Requirements

- [uv](https://docs.astral.sh/uv/), to run the commands below
- Node.js ≥ 24 (LTS) and npm, to compile the frontend, which the first `uv run`
  does
- Python ≥ 3.11
- Streamlit ≥ 1.56, which added the `required` parameter of `st.pills` and
  `st.segmented_control` that the demo uses. The package itself needs only
  Streamlit ≥ 1.51.

`uv run` installs Streamlit together with the package, and the demo needs no
further Python packages. It imports pandas, which Streamlit depends on, and reads
its theme files with the standard library's `tomllib`.

## Run the demo

From the repository root:

```sh
uv run streamlit run demo/app.py
```

`uv run` syncs the project first. On the first run it creates the environment,
installs the package, and compiles the frontend into
`streamlit_listview/frontend/build/`, a generated, git-ignored directory.

## What the demo shows

The **Demo** tab is a live playground. A row of pills switches its
**Configuration** panel between ten sections: Basic, Data, Appearance, Layout,
Behavior, Search, Groups, Sorting, Formatting, and Theme. Eight sections set the
parameters of `listview`. The other two change the app around it: Layout moves
the listview into the sidebar, and Theme
[switches the app's theme](#theme-switcher).

Every parameter but `args`, `kwargs`, and `key` has a control. For four
parameters, the demo offers ready-made values:

- `format_func`: five presets
- `icon_func`: two presets, **Material icon** and **Framework logo**
- `on_change`: one callback, which shows a toast and counts the changes
- `texts`: German and French texts, under **Language of the texts** in the
  **Behavior** section

The tab also shows the code of the configured `listview` call. The code updates
as you change the parameters.

### Data sources

The **Data source** control in the **Data** section offers five datasets:

- **Built-in cities**: cities grouped by country
- **Python apps**: apps with the logo of their framework
- **Custom**: options you paste, as a JSON array or one per line
- **Empty**: a list without options
- **Large**: a generated dataset of up to 100,000 items in groups of 100

Each source sets the label and the help text of the listview. A label or help
text that you typed stays when you switch the source.

### Framework logos

**Python apps** turns on the **Framework logo** preset: each row shows the logo of
the app's framework. Your browser loads the logos from GitHub, each at a fixed
commit:

| Framework | Repository | File |
| --------- | ---------- | ---- |
| Dash | [`plotly/dash`](https://github.com/plotly/dash) | `dash/favicon.ico` |
| FastHTML | [`AnswerDotAI/fasthtml`](https://github.com/AnswerDotAI/fasthtml) | `ship/favicon.ico` |
| Flask | [`pallets/flask`](https://github.com/pallets/flask) | `docs/_static/flask-icon.svg` |
| Gradio | [`gradio-app/gradio`](https://github.com/gradio-app/gradio) | `js/_website/src/lib/assets/brand-assets/gradio-logo.svg` |
| NiceGUI | [`zauberzeug/nicegui`](https://github.com/zauberzeug/nicegui) | `nicegui/static/favicon.ico` |
| Streamlit | [`streamlit/streamlit`](https://github.com/streamlit/streamlit) | `frontend/lib/src/assets/img/streamlit-logo/streamlit-mark-color.svg` |

The logos stand for their projects, and no project endorses this demo.

### Large lists

**Large** shows the cost of a long list. The listview creates every row, but the
browser lays out and paints only the rows near the visible frame. The figures
below come from the
[benchmark](../BENCHMARKS.md#reference-run-100-to-100000-rows), which shows the
same generated items in a separate app. It measured version 1.1.0 with 100,000
items, in Chromium on a laptop with a Core Ultra 7 155H:

- The list appears in about 1.1 seconds.
- Scrolling runs at 60 frames per second.
- The app finishes its rerun about 0.5 seconds after a click.

Firefox before 125 and Safari before 18 lay out and paint every row, so a large
list scrolls more slowly there.

Each click, and each change to a parameter of the listview, sends all options to
the browser again: 6.75 MB at 100,000 items. `demo/.streamlit/config.toml`
turns on `server.enableWebsocketCompression`, which cuts that to 0.48 MB on the
network.

### API reference

The **API reference** tab shows the full signature, the parameters, the return
value, and the examples in `demo/examples/`. The live listview keeps its state
while you switch between the tabs. Each example also runs on its own:

```sh
uv run streamlit run demo/examples/single.py
```

## Theme switcher

The **Theme** section applies any theme file `config_theme_<name>.toml` in
`demo/.streamlit/` to the app. The picker lists each file under its `DisplayName`
from `demo/.streamlit/config_themes.json`, or under `<name>` when the JSON has no
entry for it. A new theme file still needs an entry: `tests/test_demo.py` checks
that `config_themes.json` names exactly the shipped files.

The switcher shows how the listview follows a theme; it is not part of the
listview API. The listview has no theme parameter: it takes its style from the
theme that Streamlit is configured with, so the generated code stays the same.
When a theme defines both `[theme.light]` and `[theme.dark]`, you choose the
light or the dark variant in the app menu (**⋮**).

Streamlit has no per-session theme, so a switch applies to the **whole server**.
Every open session, including those of other visitors to a hosted demo, picks it
up on its next rerun. While a theme file is applied, a line under the title names
it, so every visitor sees which theme is on, whoever picked it.

An applied theme lasts 24 hours after the last switch: the first rerun after that
brings back the Streamlit default. A server restart brings it back as well,
because the applied theme lives in memory only.

### Hide the switcher

To hide the switcher on one deployment, set the environment variable
`LISTVIEW_DEMO_THEME_SWITCHER` to `0`, `false`, `off`, or `no`, in any letter
case. With any other value, or without the variable, the switcher is on. Locally,
in a POSIX shell:

```sh
LISTVIEW_DEMO_THEME_SWITCHER=0 uv run streamlit run demo/app.py
```

In PowerShell, the variable then stays set for the session:

```powershell
$env:LISTVIEW_DEMO_THEME_SWITCHER = "0"; uv run streamlit run demo/app.py
```

On Streamlit Community Cloud, add the variable under the app's
**Settings → Secrets** as a root-level key, and quote the value:

```toml
LISTVIEW_DEMO_THEME_SWITCHER = "0"
```

Streamlit copies root-level strings and numbers into the environment, but not
booleans. An unquoted `false` is a TOML boolean, so the switcher stays on.

The app reads the variable on every rerun. When the switcher goes off, the next
rerun also resets an applied theme to the default.

## Rebuild the frontend

After the first run, `uv run` installs the package again only when
`pyproject.toml` changes, so it does not pick up edits under
`streamlit_listview/frontend/src/`. After such an edit, run this command in
`streamlit_listview/frontend/`, then restart Streamlit:

```sh
npm run build
```

The first `uv run` already installed the frontend's dependencies. Run `npm ci`
before the build only if `node_modules` is missing there or `package-lock.json`
has changed.

> [!NOTE]
> Streamlit loads a *stale* bundle without an error, and the listview then lacks
> every change made since that build. A *missing* bundle raises an error when the
> component registers. `LISTVIEW_SKIP_NPM_BUILD=1` skips the npm build during the
> installation, which then checks that a bundle exists, not that it is current.
