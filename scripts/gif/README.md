# The hero GIF, the tour and the visual comparison

These scripts record the widget in the scenarios below as PNG frames. One recording before a change and one after it show what the change did to the widget's look. One scenario, the hero, also builds a GIF: the one that opened the root README of 1.0.0 and 1.0.1. One more script records the tour of the demo app, which opens the root [`README.md`](../../README.md) today.

Three terms recur:

- A **scenario** is one Streamlit page and the steps that drive it. A **gallery scenario** builds a GIF in `assets/`; a **test scenario** only records frames.
- A **take** is one run of a scenario on a server of its own. Most scenarios have one take; `themes` has one per theme.
- A **recording** is the directory of frames that `generate.py --record` writes.

## Parts

- **`scenarios/`**: the catalog. Each scenario module defines one `SCENARIO`: the page it renders, the steps that drive it, and its takes. `_cities.py` holds the city list that several scenarios share.
  - The catalog puts `demo/` on `sys.path`, because three scenarios use the demo. `large-list` and `jump-to-default` build their options with `make_large_dataset` from `demo/data.py`. `themes` reads `demo/themes.py` and the demo's theme files.
  - `icons` shows `assets/logo/listview-mark.svg`. A change to that file or to the demo can therefore change the recordings.
- **`stage.py`**: `Take`, `Scenario`, and the `Stage` helper that the steps use. `e2e/test_gif_settle.py` checks `settle()` and `opt()` in a browser.
  - **Locators** find the widget's parts. `opt(id)` finds a row through Playwright's test-id lookup, which accepts an id with quotes, backslashes or line breaks.
  - **`rerun()` and `settle()`** wait for a state instead of a fixed time. `rerun()` waits until the script run that an action causes has ended. `settle()` waits until the listview has stayed unchanged for `QUIET_FRAMES` animation frames.
  - **`settle()` looks the listview up on every animation frame.** A remount can replace the listview's host element, or leave the page without a listview for about one animation frame after the script run ends. `settle()` counts the unchanged animation frames of the host it finds. One timeout covers the fonts, the lookup and this count.
  - **`snap()`** takes a frame.
  - **`press()`** presses a key. With `badge=True` it also shows the key in a badge, which `badge(None)` removes.
  - **`scroll_list()`** scrolls the list, and **`park_pointer()`** moves the pointer away from it.
- **`app.py`**: the one capture page. `LISTVIEW_GIF_SCENARIO` and `LISTVIEW_GIF_TAKE` name the scenario and the take it renders; the defaults are `hero` and the scenario's first take.
  - It limits the page to 640 px and hides Streamlit's header, toolbar, main menu and footer. Its CSS finds Streamlit's parts by `stHeader`, `stToolbar`, `#MainMenu`, `footer`, `.block-container` and `stElementContainer`.
  - It ends every run with a hidden run counter, which `rerun()` waits on.
- **`capture.py`**: plays one take in Chromium, in a 720 × 840 viewport at device scale factor 2. A frame shows the listview with a margin of 12 CSS pixels on every side, and the take's `clip_top` above it. Before the first step, the script waits for the run counter and the listview, not for a row. A take may therefore start with an empty list or with every group collapsed. `e2e/test_gif_capture.py` checks this against a Streamlit server.
- **`make_gif.py`**: scales the frames, builds one palette over all of them, and writes a looping GIF.
- **`generate.py`**: the command line. It starts one Streamlit server per take, and either builds GIFs or records frames.
- **`compare.py`**: compares two recordings frame by frame and writes an HTML report.
- **`screencast.py`**: records the tour. It uses only `_serve` and `_tail` from `generate.py`, but importing `generate.py` loads the whole catalog. A scenario that fails at import therefore stops the tour too.

## Scenarios

| Scenario | Shows |
|---|---|
| `hero` | live search, multi-select, select-all, collapsing a group |
| `keyboard` | single selection by keyboard, with a key badge |
| `add-options` | `accept_new_options` |
| `markdown` | Markdown in the widget label and the help tooltip |
| `layout` | four layout presets on one list |
| `themes` | the light and dark themes, and the demo's Databricks Brand and Snowflake Brand themes; needs the network, because a Google Font that fails to load changes the frames |
| `large-list` | 100,000 options with a pinned search |
| `jump-to-default` | the list scrolls its default into view; a radio picks the default, and its key change remounts the list |
| `dark` | `hero` and `markdown` under the dark base theme |
| `sidebar` | the listview in `st.sidebar` |
| `limits` | selection cap, disabled rows and widget, empty list, label visibility |
| `icons` | row icons: Material icons, emoji, an image and rows without an icon |

`hero` is the only gallery scenario. It writes `assets/listview-demo.gif`, which the PyPI pages of 1.0.0 and 1.0.1 link. The root README shows the tour instead.

The scenarios find the widget by the `data-testid`s and classes that `streamlit_listview/frontend/CLAUDE.md` lists, and the preset switch by Streamlit's own `stRadio`. A renamed test id or class, or a removed feature, breaks a scenario. Fix the scenario in the same change rather than drop a step.

## Prerequisites

The scripts need Node 24 or later, the frontend's npm packages, a built bundle and Playwright's Chromium. With Node installed, run these commands once, from the repository root:

```sh
npm --prefix streamlit_listview/frontend ci
npm --prefix streamlit_listview/frontend run build
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel playwright install chromium
```

- **Build the bundle again after every change under `streamlit_listview/frontend/src/`.** The scripts capture the bundle in `streamlit_listview/frontend/build/`, so a stale bundle shows the old widget.
- **`LISTVIEW_SKIP_NPM_BUILD=1`** stops `uv run` from building the bundle again when it installs the package.
- **The commands use POSIX shell syntax.** In PowerShell, run `$env:LISTVIEW_SKIP_NPM_BUILD = "1"` first, leave the prefix out, and run `Remove-Item Env:LISTVIEW_SKIP_NPM_BUILD` at the end.

## Regenerate the hero GIF

Without options, `generate.py` writes `assets/listview-demo.gif`. The root `CLAUDE.md` (*README GIFs*) lists the changes that need a new hero GIF.

```sh
npm --prefix streamlit_listview/frontend run build
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel python scripts/gif/generate.py
```

On one machine, an unchanged widget yields a byte-identical GIF. Another machine's fonts or a newer Chromium change the pixels even when the widget stays the same. Commit a new GIF only when its frames show a real change.

| Option | Default | Effect |
|---|---|---|
| `--scenario NAME` | `hero` | runs this scenario; repeat the option to run several |
| `--all` | off | runs every scenario; needs `--record` and excludes `--scenario` |
| `--out PATH` | the scenario's file in `assets/` | names the GIF; the path ends in `.gif`; needs a single scenario |
| `--scale N` | `0.5` | scales the frames; a finite number above 0 that leaves each frame at least 1 px wide and high |
| `--colors N` | `256` | sets the size of the palette, 2 to 256 |
| `--keep-frames` | off | keeps the PNG frames in `build/gif-frames/<scenario>/` |
| `--record DIR` | off | records frames instead of a GIF; see [Compare before and after a change](#compare-before-and-after-a-change) |
| `--overwrite` | off | lets `--record` replace the recording in `DIR` |
| `--port N` | `0` | sets the server's port; `0` picks a free one |

- A test scenario builds no GIF, so it needs `--record`.
- `--record` refuses the options that shape a GIF: `--out`, `--scale`, `--colors` and `--keep-frames`.
- `--out` and `--record` refuse a blank path, such as the value of an unset shell variable. Without the check, `--record ""` would build the hero GIF instead.

`make_gif.py` builds a GIF from kept frames without a new capture:

```sh
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel python scripts/gif/make_gif.py FRAMES_DIR OUT_GIF SCALE COLORS
```

Replace the following:

- `FRAMES_DIR`: the directory that `--keep-frames` filled, such as `build/gif-frames/hero`
- `OUT_GIF`: the GIF to write; the path ends in `.gif`
- `SCALE` and `COLORS`: the values of `--scale` and `--colors`; without them, the script takes `0.5` and `256`

Two test modules check the result:

- `tests/test_readme.py` checks that the root README opens with the tour and links every gallery GIF but the hero. It also checks that `assets/` holds only the gallery GIFs and the tour.
- `tests/test_gif_scenarios.py` checks that a gallery GIF stays at or below 150,000 bytes. `generate.py` divides the size by 1,024, so it prints this limit as 146 KB.

## Record the tour

`screencast.py` records a tour of the demo app with Streamlit's own *Record screen* and writes `assets/listview-tour.gif`. Record the tour again when the demo or the widget changes visibly, and with every version bump.

```sh
npm --prefix streamlit_listview/frontend run build
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel --with imageio-ffmpeg python scripts/gif/screencast.py
```

The script needs ffmpeg, which is no project dependency. `--with imageio-ffmpeg` adds a copy for one run. Without it, the script looks for `ffmpeg` on the PATH and stops before recording if there is none.

| Option | Default | Effect |
|---|---|---|
| `--out PATH` | `assets/listview-tour.gif` | names the GIF; the path ends in `.gif` |
| `--width N` | `960` | sets the GIF's width in px, 1 to 1280 |
| `--fps N` | `10` | sets the frames sampled per second, 1 to 30 |
| `--port N` | `0` | sets the server's port; `0` picks a free one |

One run takes these steps:

1. The script starts the demo (`demo/app.py`) with `--client.toolbarMode viewer`, which hides the Deploy button and keeps the app menu.
2. It opens the demo in headless Chromium at 1280 × 800 and starts *Record screen* from the app menu.
3. It plays the tour in real time, in about 50 seconds: multi-select, search, collapsible groups, sorting, a default far down the list, the Databricks Brand and Snowflake Brand themes, 100,000 options, and the sidebar.
4. It presses Esc, which stops the recording, and saves the video that Streamlit offers for download as `build/screencast/tour.webm`. A failed tour step leaves `build/screencast/failure.png` instead.
5. ffmpeg turns the video into a looping GIF of about 4 MB. Its `mpdecimate` filter drops each frame that barely differs from the one before, and the frame it keeps shows for their time.

### Check the tour before you commit it

- **Each run differs.** The tour runs in real time, so two runs never produce the same GIF, even of an unchanged widget. Look at the new GIF, and commit it only if it shows the change.
- **The tour shows the version.** The demo shows the installed version next to its title. After a version bump, record the tour once the bump has reached the editable install, and check the badge in the GIF. `uv run` installs the project again once `pyproject.toml` changes.
- **The brand themes need the network** for their Google Fonts.
- **The theme switcher must be on.** With `LISTVIEW_DEMO_THEME_SWITCHER=0`, the demo hides its Theme section, and the tour fails.

### Rules for a change to the script

- **Record only this tab.** Never add `--use-fake-ui-for-media-stream`: it answers with the whole monitor, so the video shows the desktop of whoever runs the script.
  - Streamlit asks `getDisplayMedia` for a video, which would open Chromium's source picker. Chromium runs with `--auto-accept-this-tab-capture` instead.
  - `TAB_ONLY_JS`, a script in the page, asks for the current tab and stops any other source before Streamlit's recorder sees it. For any source that is no browser tab, `check_surface` stops the run with "refused to record".
  - `tests/test_gif_screencast.py` pins the launch flags, and `e2e/test_screencast_guard.py` checks the page script in Chromium.
- **Keep the window larger than the viewport.** Chromium takes a strip off the tab once a capture starts, which would crop the video. `make_room_for_capture` enlarges the window by that strip, `CAPTURE_INSET`. When a newer Chromium takes another amount, `check_size` stops the run with "refused to record" and names the size it got. Adjust the constant by the difference.
- **Hide the countdown by its opacity.** Streamlit counts down from 3 and starts its recorder once the last digit has faded out. The digit then shows again for a moment. `HIDE_COUNTDOWN_CSS` sets the opacity to 0; otherwise the video would open on a big "1". Never use `display: none`: it cancels the animation whose end starts the recorder.
- **Draw the mouse pointer in the page.** A tab capture shows no pointer. The script draws an arrow that follows the mouse and a ring at each click.
- **Never press Esc in the tour.** It ends the recording, so `Tour.press` refuses the key. A focused select box swallows Esc, so `record()` removes the focus before the final Esc.

### Labels and ids that the tour uses

The tour finds the demo's controls by the names below. Renaming one of them breaks the tour; fix `play_tour` in the same change.

- **In the widget:** the test ids `stListview`, `stListviewOption-<id>`, `stListviewSearch`, `stListviewSearchClear` and `stListviewGroup`, the class `listview-body`, and the `/` key, which focuses the search.
- **In `demo/app.py`:** the section pills *Basic*, *Data*, *Layout*, *Groups*, *Sorting* and *Theme*; the selection mode `multi`; *Collapsible groups*; *Sort* and its option `both`; *Default*; *Theme* and its option *Streamlit default*; *Render widget in sidebar*; and the *Items* slider.
  - The tour finds the slider as the first `stSlider` on the page, so no other slider may come before it.
- **In `demo/dataset.py`:** the *Large* data source.
- **In `demo/.streamlit/config_themes.json`:** *Databricks Brand* and *Snowflake Brand*.
- **In `demo/data.py`:** the rows `berlin`, `munich`, `cologne` and `seattle`, and `item-99999` of the Large dataset.
  - The tour drags the slider to its right end, so the last entry of `LARGE_SIZES` must stay 100,000.
- **In Streamlit:**
  - the test ids `stMainMenu`, `stMainMenuItem-recordScreencast`, `stCountdown`, `stCheckbox` (the toggles), `stSelectbox`, `stMultiSelect`, `stSlider` and `stSidebar`
  - the ARIA roles `radio` (the pills), `combobox` and `option` (the select boxes), and `slider`
  - the buttons *Start recording!* and *Save video to disk*
  - the app root's `data-test-script-state`

## Compare before and after a change

Record every scenario before and after a change, then let `compare.py` list the frames that differ. Build the bundle before each recording:

```sh
npm --prefix streamlit_listview/frontend run build
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel python scripts/gif/generate.py --all --record bench-results/visual/before
# change the widget, then build again:
npm --prefix streamlit_listview/frontend run build
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel python scripts/gif/generate.py --all --record bench-results/visual/after
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel python scripts/gif/compare.py bench-results/visual/before bench-results/visual/after
```

- **Judge each difference yourself.** A difference is not a failure: an intended change reports too.
- **Compare only recordings from one machine.** Fonts and the Chromium version change pixels. `compare.py` and the report warn when the two recordings name different Chromium versions or platforms.
- **Never commit a recording.** Git ignores `bench-results/`.

### The recording

`--record DIR` writes each scenario's frames and `frames.json` to `DIR/<scenario>/`. It writes `meta.json` last, so a directory without that file holds no complete recording. It refuses a directory that holds a recording unless you add `--overwrite`.

On one machine, an unchanged widget yields identical frames from run to run. The `themes` scenario is the exception when Google Fonts serves a changed font.

### The comparison

`compare.py` pairs the frames by scenario, take and step name. It prints the frames that differ and a count per status, and writes `report.html` into the second recording.

- **The report** shows each frame that differs, before and after. For two frames of the same size, it adds the after frame dimmed, with the changed pixels in red.
- **`--report PATH`** writes the report to another path.
- **`--threshold N`** ignores channel differences up to N, from 0 to 255. The default is 0.

| Exit code | Meaning |
|---|---|
| 0 | every frame is the same |
| 1 | a frame differs, or exists in one recording only |
| 2 | the input is invalid, or the report cannot be written |

`compare.py` reads every frame, also one without a partner, so it never reports a comparison of nothing as "the same". It refuses these inputs:

- a recording without `meta.json`, or one that names no scenario
- a scenario that lists no frame
- a scenario or a frame named twice
- a file that is missing, cannot be read or holds no image
- a frame with a transparent pixel. `compare.py` compares RGB, which would drop the alpha channel. Chromium's screenshots are opaque, so such a frame comes from elsewhere.

## Add a scenario

A new scenario is a test scenario: one module, one entry in the catalog, one in the tests and one in this README.

1. Write `scenarios/<name>.py` with `page(take)`, `play(stage)` and `SCENARIO = Scenario(...)`. The file name uses underscores, the scenario name hyphens. [The rules for a scenario module](#rules-for-a-scenario-module) follow below.
2. In `play`, wrap every action that reaches Python in `with stage.rerun():`. Give every frame a step name that is unique within its take.
3. Add the scenario to `SCENARIOS` in `scenarios/__init__.py` and to `TEST_ONLY` in `tests/test_gif_scenarios.py`, in the same order.
4. Add a row to the table in [Scenarios](#scenarios).
5. Record the scenario twice and compare the two recordings. They must be identical.

If the two recordings differ, a step does not wait for its state, or the widget itself behaves differently from run to run. A fault in the widget can be rare: one in the sidebar showed in 4 of 24 recordings (see [`CHANGELOG.md`](../../CHANGELOG.md)). Record the scenario about ten times before you blame a wait.

### Rules for a scenario module

- **Set `gallery=False`.** The root README shows the tour alone, and `tests/test_readme.py` requires every gallery GIF but the hero to appear there.
- **Import `listview` inside `page()`,** as every scenario does; a top-level import works too. Never call `listview()` while the module loads. The first call declares the component, which works only inside a Streamlit runtime, and `generate.py` imports the whole catalog in a plain process. `test_generate_imports_outside_a_streamlit_server` fails on such a call.
- **Build a dataset inside a cached function, not at import.** Every take's server and `generate.py` import the whole catalog. `tests/test_gif_scenarios.py` checks that no scenario module holds `make_large_dataset` rows (ids `item-…`) after import. Add a new dataset scenario to `test_dataset_scenario_builds_its_options_once`, which checks only the scenarios it lists.
- **Start the name of a helper module with an underscore,** as in `_cities.py`. Such a module defines no scenario.

`Scenario` takes these arguments:

- `name`: the scenario's name, with hyphens
- `title`: one line that says what the scenario shows
- `gallery`: whether the scenario builds a GIF
- `page` and `play`: the two functions of the module
- `takes`, optional: the scenario's takes; the default is one take named `main`
- `page_config`, optional: extra `st.set_page_config` arguments, without `page_title` or `layout`
- `gif_name`, optional: the GIF's file name; only the hero sets it, to keep an older name

`Take` takes these arguments, all optional:

- `name`: unique within the scenario, passed to `page(take)` and readable as `stage.take`
- `server_args`: extra `streamlit run` flags, such as `--theme.base dark`
- `clip_top`: the CSS pixels that the frame reaches above the listview, for the help popover. The page must leave that much room above the listview, as `markdown.py` does, because the frame cannot start above the page.

The takes of a recording may differ in size. A gallery scenario's GIF keeps the first take's frame size, so its first take must show the largest widget.
