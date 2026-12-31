# Demo (`demo/`)

These rules extend the root `CLAUDE.md`. `demo/README.md` describes the playground for its users.

## The widget key

- **`app.py` folds the dataset, `collapsed_groups`, `default` and a reset counter into `widget_key`.** A keyed widget keeps its state across parameter changes, so only a new key makes a changed `default` or `collapsed_groups` take effect (root `CLAUDE.md`, *Invariants that span both languages*). The *Reset selection* button raises the counter, `demo_reset_nonce`. The key formats each value with `!r`: `str()` would spell `None` like `"None"` and `1` like `"1"`, and the widget would not remount.
- **The dataset enters the key through `dataset.dataset_identity`:** the data source, plus the size for Large. Without a new key, the selection would outlive a source switch, and `accept_new_options` would turn every old id into a new entry. The Custom options text stays out of the key, so an edit shows how the listview reconciles its selection in place. An edit remounts the widget only when it removes the default's option or an initially collapsed group.
- **The sidebar placement stays out of the key,** so a move between the sidebar and the main body keeps the selection, as the last step of the README tour shows.

## Tabs and configuration panel

- **Both tabs render on every run,** so the live widget never leaves the page and a tab switch reruns nothing. Lazy tabs (`on_change="rerun"` with `.open`) would leave the widget out of the API tab's run: Streamlit would drop its state, and the return to Demo would mount an empty widget. The price is the API tab's content in every rerun's payload; the comment in `app.py` gives the numbers.
- **The API tab renders first,** because `render_demo` ends the run with `st.stop()` when `listview` raises.
- **Resolving the data must not raise on malformed Custom options.** `resolve_dataset` runs before the `try` around the `listview` call, so a raise there shows a traceback instead of the `listview raised:` error. `option_ids`, which fills the Default picker, skips a dict without `id`; `group_names`, which fills the Groups section, skips a group that cannot be a dict key (a pasted list or dict). The option itself stays, and `listview` rejects it with a `ValueError` that names it.
- **A picker shows `None` as its empty field (`index=None`), never as an entry.** This covers Sort, both Formatting pickers and the single-mode Default. Each run that shows such a picker assigns its value to `st.session_state` under the picker's key: after a section switch the field mounts anew, and it shows only a value assigned in the same run.
- **`_render_config` nests the panel in a container, so that its pills wrap.** Since Streamlit 1.63, pills placed directly in a column stay on one row and scroll. The parameter `wrap=True` would wrap them too, but it also came with 1.63, and the demo supports 1.56.

## Presets and generated code

- **Each preset in `data.py` inlines its own dict unwrap.** `codegen` emits only `inspect.getsource(func)`, so a preset that calls a shared helper would raise `NameError` in the snippet a user copies out. That is no license to copy the label precedence rule into the demo; it lives in `streamlit_listview/_options.py` only.
- **The framework logos are addresses fixed to a commit,** never files of the demo. The snippet must run alone, and a `Path` would fail in the app of the person who copies it. A branch in place of the commit would break the logo once its repository moves the file.
- **The demo spots an inert `format_func` preset by counting the calls `listview` makes through `data.FormatProbe`,** never by inspecting the options. A preset is inert when every option carries its own label, so nothing on screen changes.
- **`build_snippet` omits an empty text field, never an empty `default`.** An empty `placeholder`, `help`, `search_placeholder` or `ungrouped_label` stands for the parameter's default, as in the live call's `cfg[...] or None`; the empty string as `default` is an id. `tests/test_demo.py` runs the generated code and compares its first value with the configured default.
- **`translations.py` holds the example texts** for the Behavior section's language control. A test compares its keys with `ENGLISH_TEXTS`, so a new text of the listview needs its German and French here.
- **Read the diff after the typos hook runs on foreign words.** The hook corrects some German and French words to English ones instead of reporting them. Choose a wording that it leaves alone.
- **`SECTIONS`, `PARAMS`, `SIGNATURE` and `CUSTOM_EXAMPLE_FIELDS` in `app.py` stay literals,** because `tests/test_demo.py` parses `app.py` instead of importing it.
- **A new `listview` parameter needs a row in `PARAMS` and an entry in `SIGNATURE`,** each with the parameter's real default. Its control stores the value in `cfg` under the parameter's name, because `build_snippet` looks the value up by that name.

## The theme switcher (`themes.py`)

The Theme section overlays a `demo/.streamlit/config_theme_<name>.toml` onto Streamlit's live config. The component needs nothing for it: `useColorScheme` and the inherited `--st-*` variables follow a live theme change.

- **A switch is process-global.** Streamlit has no per-session theme: every rerun builds its theme from the global config, so a switch reaches every session on its next rerun, the hosted demo's other visitors included. The Theme section says so.
- **In the demo, only `themes.py` calls `streamlit.config.set_option`.** The function is internal, but the public `st.set_option` refuses theme options.
- **The picker and the caption under the title mirror the server's theme (`SERVER_THEME`), never session state.** `render_theme` writes the server's theme into the picker's key, `cfg_theme`, before it renders the picker, and only `on_change` switches. A picker driven by its own session state would show a stale pick, and applying it again would undo another session's switch. The caption names the theme only while a theme file is applied.
- **The Theme section and the caption each read the server's theme once per run,** because another session can switch or reset it between two reads. The caption reads `active`. `render_theme` renders from `SERVER_THEME.snapshot()`, which reads the applied name and its expiry together under the lock that every switch takes. With two reads, a reset in between would raise `KeyError: None` at the theme-file lookup.
- **Never render while holding that lock:** every other session's switch would wait for it.
- **A switch reaches the browser one rerun late,** because Streamlit sends a run's theme before it runs the widget callbacks. So `_switch_theme` sets a flag, and the top of `app.py` reruns. `st.rerun()` in the callback cannot replace the flag: Streamlit before 1.63 ignores it there, and the demo supports 1.56.
- **Each rerun checks the 24-hour expiry (`THEME_TTL`)** and reruns once more when it resets the theme. A timer thread would change nothing that anyone sees before their next rerun.
- **Each switch first restores the boot config,** the one the server started with, so an option that only the previous theme set never leaks into the next one. The first switch saves every `theme.*` option for this, with the values from `config.toml` and the command line.
- **"Streamlit default" is a string option, not `None`:** a selectbox renders a `None` value as an empty field.
- **`_switch_theme` ignores every name but "Streamlit default" and those in `THEMES`:** callbacks see the raw client value before the selectbox validates it.
- **The theme files decide which themes exist; `config_themes.json` only names them.** `discover_themes` globs `config_theme_*.toml`, and `theme_labels` maps each `Name` to its `DisplayName`, so a file without an entry appears under its bare name.

### Turn the picker off

- **`LISTVIEW_DEMO_THEME_SWITCHER=0` turns the picker off for one deployment.** The values `false`, `off` and `no` do the same, in any letter case. Unset means on, so local runs and the end-to-end (e2e) suite need no setup.
- **On Community Cloud the variable is a root-level secret with a quoted value (`"0"`).** Streamlit copies only string and number secrets into `os.environ`, so an unquoted `false` stays a TOML boolean and leaves the picker on.
- **Three places act on it.** `_render_config` filters out the Theme pill, `_switch_theme` refuses to switch, and `expire(enabled=False)` drops a still-applied theme on the next rerun.

### Theme tests

- **`tests/test_demo.py` checks every theme file.** It accepts only real Streamlit option keys, because a typo only logs a warning and drops the color. It builds each theme as Streamlit does, because a rejected value (such as a Google Fonts URL that names two families) raises on every rerun. It also checks that `config_themes.json` names exactly the shipped files.
- **`e2e/demo/test_demo_theme.py` and `test_demo_theme_off.py` each boot a server of their own,** through a module-level `EXTRA_ENV` that `e2e/conftest.py` reads. A theme left applied would leak into the other demo modules, which share one server.
- **`tests/test_demo_app.py` runs `app.py` through Streamlit's `AppTest`.** A second thread switches, resets or expires the theme at the moment the panel renders its expiry caption, which no browser test can time.

## Deployment

- **`requirements.txt` pins the released `streamlit-listview` version** that Streamlit Community Cloud and the Codespaces dev container install; the `release` skill bumps it. It holds exactly one `streamlit-listview==` pin, which `tests/test_packaging.py` and the push gate compare with the root version. It sits next to `app.py` so that Community Cloud picks it before the root `uv.lock`, which would build the repo and needs npm.
- **The demo needs Streamlit 1.56 or later; the package needs 1.51.** The demo passes `required=` to `st.pills` and `st.segmented_control`, which Streamlit 1.56 added. Use no newer Streamlit API in the demo, or raise the floor in `requirements.txt`, `demo/README.md` and the root `README.md`.
- **The title's version badge reads the installed distribution** (`importlib.metadata.version`), so the README tour shows the version it was recorded with.

## The README tour depends on the labels

`scripts/gif/screencast.py` drives the demo by the labels and ids that `scripts/gif/README.md` lists under *Record the tour*: labels in `app.py`, the Large source in `dataset.py`, the theme display names in `config_themes.json`, and row ids in `data.py`. It finds the Items slider as the first `stSlider` on the page, so add no slider before it, and drags it to its right end, so the last entry of `LARGE_SIZES` must stay 100,000. Renaming one of them breaks the tour; fix `play_tour` in the same change.
