# Listview texts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An app replaces the nine texts that the listview shows with `texts=`, and picks the dict for a locale with `pick_texts()`.

**Architecture:** A new module, `streamlit_listview/_texts.py`, owns the English texts, the checks, the resolution and `pick_texts`. `listview()` resolves every text in Python and ships the six new ones as `data["texts"]`. The frontend renders what it receives and holds no copy. The pinned header reserves the room of the toggle's larger label instead of a fixed header width.

**Tech Stack:** Python 3.11+, Streamlit ≥ 1.51, React and TypeScript with vitest, Playwright, uv.

**Spec:** `docs/superpowers/specs/2026-12-29-listview-texts-design.md`

## Global Constraints

- `pyproject.toml` keeps `streamlit >= 1.51`. The version number does not change; the release does that.
- Every invalid argument raises `ValueError`, a wrong type included, never `TypeError`. Tests match on the message text.
- A call that is valid today keeps its result. `None` for `search_placeholder` and `ungrouped_label` raised before and is valid now.
- The nine keys, verbatim: `search_placeholder`, `ungrouped_label`, `no_options`, `add_option`, `select_all`, `deselect_all`, `whole_number_hint`, `disabled_option_hint`, `max_selections_hint`.
- The accessible names "Search", "Clear search" and "Help for …" stay English.
- Coverage stays at 100 % in both languages. Every function stays at a cyclomatic complexity of 10 or below.
- Always run Python through `uv run --extra devel`. Run `npm run build` in `streamlit_listview/frontend/` before `npm test`, before any test that renders through `AppTest`, and before `pytest e2e/`.
- Documents follow the repository's Strunk & White rule (root `CLAUDE.md`, *Docs*).
- **The typos hook rewrites files.** It changes some German words to English ones without a report of an error. Use the translations of Task 5 verbatim, because they pass, and read `git diff` after the hook ran on a file with foreign words.
- Commits use the repository's conventional subjects, pass every hook (never `--no-verify`), and end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Nothing is pushed.

## Review Focus

- **The app switches the language while rows are selected.** A person expects the selection to stay and `on_change` not to fire. Tests in Tasks 3 and 5.
- **An option group is named like the translated header**, such as "Sonstige". A person expects one block, not two headers that read the same. Test in Task 2.
- **An empty list with `accept_new_options=True` and a `no_options` text.** A person can add options there, so "No options" must not show. Test in Task 2.
- **A toggle label that is one long word.** German compounds have no space to break at. A person expects the word to stay inside the frame. Test in Task 4.
- **A text with Markdown or HTML**, such as `**Neu** <b>x</b>`. A person expects the characters as typed. Test in Task 3.

---

### Task 1: The texts module and `pick_texts`

**Files:**

- Create: `streamlit_listview/_texts.py`
- Create: `tests/test_texts.py`

**Interfaces:**

- Produces, in `streamlit_listview._texts`:
  - `class ListviewTexts(TypedDict, total=False)` with the nine keys, each a `str`.
  - `ENGLISH_TEXTS: Mapping[str, str]`, the nine English texts in the order of the spec's table.
  - `PAYLOAD_KEYS: tuple[str, ...]`, the six keys from `add_option` to `max_selections_hint`.
  - `validate_texts(texts: Any, name: str = "texts") -> None`
  - `resolve_text(texts: Mapping[str, Any] | None, key: str, passed: str | None = None) -> str`
  - `payload_texts(texts: Mapping[str, Any] | None, max_selections: int | None) -> dict[str, str]`
  - `pick_texts(texts: Mapping[str, _Texts], locale: str | None) -> _Texts | None`, where `_Texts = TypeVar("_Texts", bound=Mapping[str, object])`

- [ ] **Step 1: Write the failing tests in `tests/test_texts.py`**

```python
import pytest

from streamlit_listview._texts import (
    ENGLISH_TEXTS,
    PAYLOAD_KEYS,
    ListviewTexts,
    payload_texts,
    pick_texts,
    resolve_text,
    validate_texts,
)

DE, FR, ZH = {"add_option": "Neu"}, {"add_option": "Ajouter"}, {"add_option": "添加"}


def test_the_typed_dict_and_the_english_texts_name_the_same_keys():
    assert set(ListviewTexts.__annotations__) == set(ENGLISH_TEXTS)
    assert list(PAYLOAD_KEYS) == list(ENGLISH_TEXTS)[3:]


@pytest.mark.parametrize("texts", [None, {}, DE, dict(ENGLISH_TEXTS)])
def test_valid_texts_pass(texts):
    validate_texts(texts)


@pytest.mark.parametrize(
    ("texts", "message"),
    [
        ("Neu", "texts must be a dict or None, got str."),
        (["Neu"], "texts must be a dict or None, got list."),
        (
            {"add_options": "Neu"},
            "texts has the unknown key 'add_options'. The valid keys are "
            + ", ".join(ENGLISH_TEXTS)
            + ".",
        ),
        ({"add_option": 1}, "texts['add_option'] must be a str, got int."),
        ({"add_option": None}, "texts['add_option'] must be a str, got NoneType."),
        ({"add_option": " "}, "texts['add_option'] must not be empty."),
        (
            {"de-DE": DE},
            "texts['de-DE'] is a dict, so texts looks like a table of locales. "
            "Pick one locale first: texts=pick_texts(table, locale).",
        ),
    ],
)
def test_invalid_texts_raise(texts, message):
    with pytest.raises(ValueError) as exc:
        validate_texts(texts)
    assert str(exc.value) == message


def test_a_passed_value_wins_over_texts_and_texts_over_english():
    texts = {"search_placeholder": "Suchen"}
    assert resolve_text(texts, "search_placeholder", "Finden") == "Finden"
    assert resolve_text(texts, "search_placeholder", "") == ""
    assert resolve_text(texts, "search_placeholder") == "Suchen"
    assert resolve_text(texts, "ungrouped_label") == "Other"
    assert resolve_text(None, "search_placeholder") == "Search"


@pytest.mark.parametrize(
    ("texts", "cap", "hint"),
    [
        (None, 1, "You can only select up to 1 option. Remove an option first."),
        (None, 3, "You can only select up to 3 options. Remove an option first."),
        ({"max_selections_hint": "Max. {max_selections}"}, 1, "Max. 1"),
        ({"max_selections_hint": "Voll"}, 3, "Voll"),
        (
            {"max_selections_hint": "{} {x} {max_selections}/{max_selections}"},
            2,
            "{} {x} 2/2",
        ),
    ],
)
def test_the_cap_hint_names_the_number(texts, cap, hint):
    assert payload_texts(texts, cap)["max_selections_hint"] == hint


def test_the_payload_always_holds_the_six_texts():
    texts = payload_texts(DE, None)
    assert tuple(texts) == PAYLOAD_KEYS
    assert texts["add_option"] == "Neu"
    assert texts["select_all"] == "Select all"


@pytest.mark.parametrize(
    ("locale", "expected"),
    [
        ("de-DE", DE),  # step 1: equal
        ("DE-de", DE),
        ("de_DE", DE),
        ("fr-CA", FR),  # step 2: the key "fr"
        ("zh-Hant-TW", ZH),  # step 3: the first key of the language
        ("de-AT", DE),
        ("de", DE),
        ("it-IT", None),  # step 4: English
        ("den", None),  # another language, not a prefix match
        ("", None),
        (None, None),
    ],
)
def test_pick_texts_finds_the_locale(locale, expected):
    table = {"de-DE": DE, "de-CH": {"add_option": "Neu (CH)"}, "fr": FR, "zh-CN": ZH}
    assert pick_texts(table, locale) is expected


def test_pick_texts_returns_an_empty_entry_and_not_none():
    english = {}
    assert pick_texts({"en": english, "de-DE": DE}, "en-US") is english


@pytest.mark.parametrize(
    ("table", "locale", "message"),
    [
        ([DE], "de", "pick_texts: texts must be a dict keyed by locale, got list."),
        ({"": DE}, "de", "pick_texts: a locale must be a non-empty str, got ''."),
        ({1: DE}, "de", "pick_texts: a locale must be a non-empty str, got 1."),
        (
            {"de-DE": DE, "de_de": DE},
            "de",
            "pick_texts: 'de-DE' and 'de_de' name the same locale.",
        ),
        ({"de": DE}, 1, "pick_texts: locale must be a str or None, got int."),
        (DE, "de", "pick_texts: texts['add_option'] must be a dict of texts, got str."),
        (
            {"de": None},
            "de",
            "pick_texts: texts['de'] must be a dict of texts, got NoneType.",
        ),
        (
            {"de": DE, "fr": {"add_option": ""}},
            "de",
            "texts['fr']['add_option'] must not be empty.",
        ),
    ],
)
def test_pick_texts_refuses_a_bad_table(table, locale, message):
    with pytest.raises(ValueError) as exc:
        pick_texts(table, locale)
    assert str(exc.value) == message
```

- [ ] **Step 2: Run the tests and see them fail**

Run: `uv run --extra devel pytest tests/test_texts.py -q`
Expected: `ModuleNotFoundError: No module named 'streamlit_listview._texts'`

- [ ] **Step 3: Implement `streamlit_listview/_texts.py`**

- The signatures are above, and the spec's *The keys*, *Validation* and *`pick_texts`* give the rules.
- `max_selections_hint` in `ENGLISH_TEXTS` is `"You can only select up to {max_selections} options. Remove an option first."`. `payload_texts` writes "1 option" when no custom text is set and the cap is 1.
- Fill in the number with `str.replace`. Without a cap the hint never shows, so leave the text as it is.
- `validate_texts` looks for a mapping among the values before it checks the keys. Otherwise `texts=TEXTS` reports `de-DE` as an unknown key.
- `pick_texts` has a docstring in the layout of `listview()`: *Parameters*, *Returns*, *Raises*, and the example with `st.context.locale`.

- [ ] **Step 4: Run the tests and see them pass**

Run: `uv run --extra devel pytest tests/test_texts.py -q --cov=streamlit_listview._texts --cov-report=term-missing --cov-fail-under=100`
Expected: all pass, `_texts.py` at 100 %

- [ ] **Step 5: Commit**

```sh
git add streamlit_listview/_texts.py tests/test_texts.py
git commit   # feat: pick the listview's texts by locale
```

---

### Task 2: `listview(texts=...)` and the payload

**Files:**

- Modify: `streamlit_listview/__init__.py` (`_validate_params`, the signature, the docstring, the body)
- Modify: `streamlit_listview/frontend/src/types.ts`, `src/test/makeData.ts`, `src/__tests__/types.test.ts`
- Modify: `demo/app.py` (`DEFAULT_CONFIG`, `SIGNATURE`, `PARAMS`, `render_search`, `render_groups`, the live call)
- Modify: `README.md` (*Full signature*, *Parameters*)
- Test: `tests/test_listview.py`, `tests/test_demo.py`, `tests/conftest.py`

**Interfaces:**

- Consumes: everything Task 1 produces.
- Produces:
  - `listview(..., texts: ListviewTexts | Mapping[str, str] | None = None, ...)`, placed right after `placeholder`. `search_placeholder` and `ungrouped_label` become `str | None = None`.
  - `streamlit_listview.__all__ = ["ListviewTexts", "listview", "pick_texts"]`
  - `data["texts"]`: the result of `payload_texts`.
  - In `types.ts`: `export interface ListviewTexts` with the six `PAYLOAD_KEYS`, each a `string`, and `texts: ListviewTexts` in `ListviewData`.
  - In `test/makeData.ts`: `export const ENGLISH_TEXTS: ListviewTexts`, the default of `makeData`. Its `max_selections_hint` is `"You can only select up to 2 options. Remove an option first."`.

- [ ] **Step 1: Write the failing tests in `tests/test_listview.py`**

Drop `None` from the `bad` values of `test_search_placeholder_non_str_raises` and `test_ungrouped_label_non_str_raises`, and correct their comments. Add `"texts"` to the keys in `test_data_payload_has_exact_listview_data_keys`. Add:

```python
@pytest.mark.parametrize(
    ("param", "key", "english"),
    [
        ("search_placeholder", "search_placeholder", "Search"),
        ("ungrouped_label", "ungrouped_label", "Other"),
        ("placeholder", "no_options", "No options to select"),
    ],
)
def test_a_parameter_wins_over_texts(listview_mod, param, key, english):
    mod, fake = listview_mod
    texts = {key: "aus texts"}
    call(mod, options=[], **{param: None})
    assert fake.last["data"][param] == english
    call(mod, options=[], texts=texts)
    assert fake.last["data"][param] == "aus texts"
    call(mod, options=[], texts=texts, **{param: "Parameter"})
    assert fake.last["data"][param] == "Parameter"


def test_no_options_does_not_show_where_the_user_can_add(listview_mod):
    mod, fake = listview_mod
    call(mod, options=[], accept_new_options=True, texts={"no_options": "Leer"})
    assert fake.last["data"]["placeholder"] is None


def test_texts_reach_the_payload(listview_mod):
    mod, fake = listview_mod
    call(
        mod,
        selection_mode="multi",
        max_selections=2,
        texts={"add_option": "Neu", "max_selections_hint": "Max. {max_selections}"},
    )
    texts = fake.last["data"]["texts"]
    assert texts["add_option"] == "Neu"
    assert texts["max_selections_hint"] == "Max. 2"
    assert texts["select_all"] == "Select all"


def test_listview_checks_texts(listview_mod):
    mod, _fake = listview_mod
    with pytest.raises(ValueError, match="unknown key 'add_options'"):
        call(mod, texts={"add_options": "Neu"})


def test_a_group_named_like_the_translated_header_sorts_with_its_block(listview_mod):
    mod, fake = listview_mod
    options = [
        {"id": "z", "group": "Sonstige"},
        {"id": "a"},
        {"id": "m", "group": "Obst"},
    ]
    call(mod, options=options, sort="both", texts={"ungrouped_label": "Sonstige"})
    assert [item["id"] for item in fake.last["data"]["items"]] == ["m", "a", "z"]


def test_the_texts_match_the_frontend_listview_texts_interface(listview_mod):
    mod, fake = listview_mod
    call(mod)
    source = TYPES_TS.read_text(encoding="utf-8")
    assert set(fake.last["data"]["texts"]) == _ts_interface_fields(
        source, "ListviewTexts"
    )


def test_the_package_exports_its_public_names(listview_mod):
    mod, _fake = listview_mod
    assert mod.__all__ == ["ListviewTexts", "listview", "pick_texts"]
    assert mod.pick_texts({"de": {}}, "de") == {}
```

In `tests/test_demo.py`, set `search_placeholder` and `ungrouped_label` in `_BASE_CFG` to `""`, as `DEFAULT_CONFIG` will have them. In `tests/conftest.py`, `listview_mod` also pops `streamlit_listview._texts`.

- [ ] **Step 2: Run the tests and see them fail**

Run: `uv run --extra devel pytest tests/test_listview.py -q`
Expected: `TypeError: listview() got an unexpected keyword argument 'texts'`, and `ValueError` for the two `None` cases

- [ ] **Step 3: Implement the parameter in `__init__.py`**

- Split `_validate_params` into functions of complexity 10 or below and remove its `# noqa: C901`. Keep the order of the checks and every message. `search_placeholder` and `ungrouped_label` now pass `allow_none=True`. Call `validate_texts(texts)` right after the text parameters.
- After the checks, resolve `search_placeholder` and `ungrouped_label` with `resolve_text`, before `sort_items` uses the label. `no_options` replaces the literal `"No options to select"`.
- Docstring: document `texts` with the nine keys, `{max_selections}` and the order of precedence. For `search_placeholder` and `ungrouped_label`, say that `None` (default) takes the text from `texts`, or else "Search" and "Other".

- [ ] **Step 4: Declare the wire format in the frontend**

Edit `types.ts`, `makeData.ts` and `types.test.ts` (the inline literal, and `"texts"` in the key list). Components do not read it yet.

- [ ] **Step 5: Bring the demo and the README in step**

- `demo/app.py`: `texts` in `SIGNATURE` and `PARAMS`, each with the default `None`, and the two changed defaults. `DEFAULT_CONFIG["search_placeholder"]` and `["ungrouped_label"]` become `""`. The live call passes `cfg[...] or None` for both. Their two text inputs show `placeholder="Search"` and `placeholder="Other"`.
- `README.md`: a `texts` line in *Full signature* and a row in *Parameters*, both after `placeholder`, and the two changed defaults.

- [ ] **Step 6: Run both suites**

Run these two at the same time:

```sh
uv run --extra devel pytest tests/ --cov --cov-report=term-missing
npm --prefix streamlit_listview/frontend run typecheck:all
```

Expected: all pass, 100 % coverage, no type error. `AppTest` tests need the built bundle.

- [ ] **Step 7: Commit**

```sh
git add streamlit_listview demo/app.py README.md tests
git commit   # feat: take the listview's texts as a parameter
```

---

### Task 3: The frontend renders the texts it receives

**Files:**

- Modify: `src/components/NewOptionInput.tsx`, `src/hooks/useAddNewOption.ts`, `src/hooks/useSelectAll.ts`, `src/Listview.tsx`, and the comment in `src/components/SelectAllToggle.tsx` (all under `streamlit_listview/frontend/`)
- Test: `src/components/NewOptionInput.test.tsx`, `src/Listview.test.tsx`

**Interfaces:**

- Consumes: `ListviewTexts`, `ENGLISH_TEXTS` and `makeData` from Task 2.
- Produces:
  - `NewOptionInputProps` gains `label: string`, used as the placeholder and as `aria-label`.
  - `UseAddNewOptionArgs` gains `texts: ListviewTexts` and loses `maxSelections`. `capHint` and the two hint constants go away.
  - `UseSelectAllArgs` gains `texts: ListviewTexts`.

- [ ] **Step 1: Write the failing tests**

`NewOptionInput.test.tsx`: pass `label="Add option"` in every render, and add:

```tsx
it("names the field and fills it with the label", () => {
  render(<NewOptionInput label="Option hinzufügen" disabled={false} onAdd={vi.fn()} />);
  const input = screen.getByRole("textbox", { name: "Option hinzufügen" });
  expect(input).toHaveAttribute("placeholder", "Option hinzufügen");
});
```

`Listview.test.tsx`: a new `describe("texts")` that uses the file's own render helpers and this constant:

```tsx
const GERMAN: ListviewTexts = {
  add_option: "Option hinzufügen",
  select_all: "Alles auswählen",
  deselect_all: "Auswahl aufheben",
  whole_number_hint: "Nur ganze Zahlen eingeben",
  disabled_option_hint: "Diese Option steht nicht zur Wahl",
  max_selections_hint: "Höchstens 2 auswählbar. Zuerst eine Option abwählen.",
};
```

| Test | Assertion |
|---|---|
| `shows the toggle's two texts` | `stListviewSelectAllToggle` reads `GERMAN.select_all`, and `GERMAN.deselect_all` after a click |
| `names the add field` | the textbox is found by the name `GERMAN.add_option` |
| `shows each refusal in the given text` | `it.each` over the three hints: `new_option_kind: "int"` and "abc"; the label of a disabled row; a new entry at `max_selections: 2` with two rows selected. `stListviewNewOptionHint` reads the German hint |
| `shows Markdown and HTML in a text as typed` | with `add_option` and `select_all` set to `"**Neu** <b>x</b>"`, the placeholder and the toggle's `textContent` equal that string |
| `keeps the selection when the texts change` | select Apple, rerender the same instance with `texts: GERMAN`; Apple stays `aria-selected="true"`, and `setStateValue` was called once in total |

The existing tests at `:1248` and `:1293` expect the hint for a cap of 1 and of 2. The frontend no longer builds that sentence. Pass `texts` with the expected sentence in the first, and expect `ENGLISH_TEXTS.max_selections_hint` in the second.

- [ ] **Step 2: Run the tests and see them fail**

Run in `streamlit_listview/frontend/`: `npx vitest run src/components/NewOptionInput.test.tsx src/Listview.test.tsx`
Expected: the new tests fail on the English texts

- [ ] **Step 3: Implement the props and arguments above**

`Listview.tsx` passes `data.texts`. Correct the comments that say the literals live in `useSelectAll.ts`: Python owns them now, in `_texts.py`.

- [ ] **Step 4: Check that no copy is left, then run the suite**

Run in `streamlit_listview/frontend/`:

```sh
grep -rnE '"(Add option|Select all|Deselect all|Enter a whole number|That option is disabled)"|You can only select' src --include=*.ts --include=*.tsx --exclude=*.test.* --exclude-dir=test
npm run build && npm test
```

Expected: the grep prints comments at most; every test passes at 100 % coverage

- [ ] **Step 5: Commit**

```sh
git add streamlit_listview/frontend/src
git commit   # feat(frontend): show the texts Python sends
```

---

### Task 4: The pinned header fits any label

**Files:**

- Modify: `src/listview.css` (`.listview-header`, its container query, `.listview-select-all`), `src/components/SelectAllToggle.tsx`, `src/hooks/useSelectAll.ts` (under `streamlit_listview/frontend/`)
- Test: `src/__tests__/listview-css.test.ts:862-872`, `src/components/SelectAllToggle.test.tsx`
- Modify: `e2e/app_features.py`, `e2e/conftest.py` (`LISTVIEW_COUNTS["app_features.py"]`: 13 → 15), `e2e/test_features.py`

**Interfaces:**

- Consumes: `texts` in `useSelectAll` from Task 3.
- Produces: `UseSelectAllResult` and `SelectAllToggleProps` gain `otherLabel: string`, the label the toggle does not show. The button renders `<span>{label}</span>` and carries `data-other-label={otherLabel}`.

- [ ] **Step 1: Record the look before the change**

```sh
npm --prefix streamlit_listview/frontend run build
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel python scripts/gif/generate.py --all --record bench-results/visual/before
```

- [ ] **Step 2: Write the failing tests**

`SelectAllToggle.test.tsx`: with `label="Select all" otherLabel="Deselect all"`, the button's accessible name and `textContent` are "Select all", and `data-other-label` is "Deselect all".

`listview-css.test.ts`: replace the test of the 13.5rem rule with `reserves the room of the toggle's larger label beside a pinned search field`. It asserts that:

- the stylesheet holds neither `@container listview-header` nor `container: listview-header`;
- `.listview-header` keeps `flex-wrap: wrap`;
- `.listview-header > .listview-search` has `flex: 1 1 calc(7.5rem + 2px)` and `min-width: 0`;
- the rule for `.listview-search ~ .listview-select-all::after` has `content: attr(data-other-label)` and `visibility: hidden`.

`e2e/app_features.py`: append two listviews.

```python
GERMAN = {
    "search_placeholder": "Suchen",
    "ungrouped_label": "Sonstige",
    "no_options": "Keine Optionen verfügbar",
    "add_option": "Option hinzufügen",
    "select_all": "Alles auswählen",
    "deselect_all": "Auswahl aufheben",
    "whole_number_hint": "Nur ganze Zahlen eingeben",
    "disabled_option_hint": "Diese Option steht nicht zur Wahl",
    "max_selections_hint": "Höchstens {max_selections} auswählbar. Zuerst eine Option abwählen.",
}

st.subheader("German texts")
# 240 px is a listview in Streamlit's default sidebar. Beside the German labels
# the search field has no room for text there, so the toggle takes its own line.
with st.container(width=240):
    german = listview(
        "German texts",
        [1, 2, 3],
        selection_mode="multi",
        enable_search=True,
        pin_search=True,
        select_all=True,
        accept_new_options=True,
        max_selections=2,
        height=120,
        texts=GERMAN,
        key="german",
    )
st.text(f"german_echo={german!r}")
with st.container(width=180):
    listview(
        "One long word",
        OPTIONS,
        selection_mode="multi",
        enable_search=True,
        pin_search=True,
        select_all=True,
        height=120,
        texts={
            "select_all": "Listeneintragsgesamtauswahl",
            "deselect_all": "Listeneintragsgesamtauswahlaufhebung",
        },
        key="long_word",
    )
```

`e2e/test_features.py`: add both to `_INSTANCE_NAME`. Extend `test_the_search_field_fits_a_narrow_frame` by `german` and `long_word`, and derive the expected number of controls from whether the instance has a toggle. Give `test_the_select_all_toggle_moves_below_a_narrow_search_field` a third parameter, the text after the click, and the cases `("german", True, "Auswahl aufheben")` and `("long_word", True, "Listeneintragsgesamtauswahlaufhebung")`. In `_search_layout`, measure the toggle's `<span>` too, and assert that it ends inside the frame. Rewrite the comment that says the frame's width alone decides. Add:

```python
def test_a_listview_shows_the_texts_it_is_given(page: Page):
    root = _root(page, "german")
    toggle = root.get_by_test_id("stListviewSelectAllToggle")
    field = root.get_by_test_id("stListviewNewOption")
    hint = root.get_by_test_id("stListviewNewOptionHint")
    expect(root.get_by_test_id("stListviewSearch")).to_have_attribute(
        "placeholder", "Suchen"
    )
    expect(toggle).to_have_text("Alles auswählen")
    expect(field).to_have_accessible_name("Option hinzufügen")
    field.fill("abc")
    field.press("Enter")
    expect(hint).to_have_text("Nur ganze Zahlen eingeben")
    toggle.click()
    expect(echo(page, "german")).to_contain_text("german_echo=[1, 2]")
    field.fill("42")
    field.press("Enter")
    expect(hint).to_have_text("Höchstens 2 auswählbar. Zuerst eine Option abwählen.")
    page.wait_for_timeout(300)  # the frame's colors transition for 0.15 s
    _assert_accessible(page, root)
```

Import `_assert_accessible` from `e2e.test_accessibility`, as `test_help_popover.py` does.

- [ ] **Step 3: Run the tests and see them fail**

Run: `npx vitest run src/__tests__/listview-css.test.ts src/components/SelectAllToggle.test.tsx` in `streamlit_listview/frontend/`, and at the same time `uv run --extra devel pytest e2e/test_features.py -q -k "narrow or texts"` in the root.
Expected: the CSS and toggle tests fail; `german` and `long_word` fail on the text room or the frame

- [ ] **Step 4: Implement the layout**

These rules passed at ten widths from 140 px to 400 px in Chromium. Drop the container query and the header's `container`.

```css
.listview-header > .listview-search {
  /* 3rem of text, 3.5rem of input padding, 1rem of field padding, 2px border */
  flex: 1 1 calc(7.5rem + 2px);
  min-width: 0;
}
.listview-select-all {
  max-width: 100%;
  white-space: normal;
  overflow-wrap: anywhere;
}
.listview-search ~ .listview-select-all {
  display: inline-grid;
  justify-items: end;
  text-align: end;
}
.listview-search ~ .listview-select-all > span,
.listview-search ~ .listview-select-all::after {
  grid-area: 1 / 1;
}
.listview-search ~ .listview-select-all::after {
  content: attr(data-other-label);
  visibility: hidden;
}
```

Merge them into the existing rules, and explain in a comment why both labels share one grid cell: the toggle keeps its width and its height at a click. `visibility: hidden` keeps the second label out of the accessible name.

- [ ] **Step 5: Build, then run the tests**

Run in `streamlit_listview/frontend/`: `npm run build && npm test`. Then run in the root, in two parallel commands:

```sh
uv run --extra devel pytest e2e/test_features.py -q
uv run --extra devel pytest e2e/test_accessibility.py e2e/test_native_parity.py e2e/test_sidebar_theme.py -q
```

Expected: all pass

- [ ] **Step 6: Compare the look**

```sh
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel python scripts/gif/generate.py --all --record bench-results/visual/after
LISTVIEW_SKIP_NPM_BUILD=1 uv run --extra devel python scripts/gif/compare.py bench-results/visual/before bench-results/visual/after
```

Expected: only frames with a pinned search field beside the toggle differ, if a scenario has them. The hero pins no field, so its frames stay the same. If they differ, look at `report.html`, fix an unintended change, and otherwise regenerate the hero GIF in this commit.

- [ ] **Step 7: Commit**

```sh
git add streamlit_listview/frontend/src e2e
git commit   # fix(frontend): fit the pinned header to any toggle label
```

---

### Task 5: The demo's language control

**Files:**

- Create: `demo/translations.py`
- Modify: `demo/app.py` (`DEFAULT_CONFIG`, `render_behavior`, `render_demo`), `demo/codegen.py` (`build_snippet`), `demo/README.md`
- Test: `tests/test_demo.py`
- Create: `e2e/demo/test_demo_texts.py`

**Interfaces:**

- Consumes: `pick_texts`, `ENGLISH_TEXTS` and `validate_texts` from Task 1; `texts=` from Task 2.
- Produces: `translations.TEXTS: dict[str, dict[str, str]]`; `translations.LANGUAGES: dict[str, str | None]`; the config keys `texts_language` (a key of `LANGUAGES`) and `texts` (the picked dict, or `None`).

- [ ] **Step 1: Write the failing tests**

`tests/test_demo.py`:

```python
def test_every_translation_is_complete():
    assert list(translations.LANGUAGES.values()) == [None, *translations.TEXTS]
    for texts in translations.TEXTS.values():
        validate_texts(texts)
        assert list(texts) == list(ENGLISH_TEXTS)
        assert "{max_selections}" in texts["max_selections_hint"]


@pytest.mark.parametrize("sidebar", [False, True])
def test_the_snippet_shows_the_texts_as_a_literal(sidebar):
    texts = {"add_option": "Option hinzufügen", "select_all": "Alles auswählen"}
    code = codegen.build_snippet(
        _cfg(texts=texts, sidebar=sidebar), _OPTS, builtin_dataset=False
    )
    pad = "    " * (2 if sidebar else 1)
    assert (
        f"{pad}texts={{\n"
        f'{pad}    "add_option": "Option hinzufügen",\n'
        f'{pad}    "select_all": "Alles auswählen",\n'
        f"{pad}}},\n"
    ) in code
    compile(code, "<snippet>", "exec")


def test_the_snippet_omits_the_english_texts():
    assert "texts" not in codegen.build_snippet(
        _cfg(texts=None), _OPTS, builtin_dataset=False
    )
```

`e2e/demo/test_demo_texts.py`, in the style of `test_demo_new_option.py`: select the row `stListviewOption-berlin`. Open **Behavior**, turn on *Accept new options*, and choose "Deutsch (de-DE)" in *Language of the texts*. The add field gets the placeholder "Option hinzufügen", the search field "Suchen", and Berlin stays selected.

- [ ] **Step 2: Run the tests and see them fail**

Run: `uv run --extra devel pytest tests/test_demo.py -q`
Expected: `ModuleNotFoundError: No module named 'translations'`

- [ ] **Step 3: Implement the control**

`demo/translations.py` holds these texts verbatim. They pass the typos hook unchanged.

```python
LANGUAGES = {"English": None, "Deutsch (de-DE)": "de-DE", "Français (fr-FR)": "fr-FR"}

TEXTS = {
    "de-DE": {
        "search_placeholder": "Suchen",
        "ungrouped_label": "Sonstige",
        "no_options": "Keine Optionen verfügbar",
        "add_option": "Option hinzufügen",
        "select_all": "Alles auswählen",
        "deselect_all": "Auswahl aufheben",
        "whole_number_hint": "Nur ganze Zahlen eingeben",
        "disabled_option_hint": "Diese Option steht nicht zur Wahl",
        "max_selections_hint": "Höchstens {max_selections} auswählbar. Zuerst eine Option abwählen.",
    },
    "fr-FR": {
        "search_placeholder": "Rechercher",
        "ungrouped_label": "Autres",
        "no_options": "Aucune option disponible",
        "add_option": "Ajouter une option",
        "select_all": "Tout sélectionner",
        "deselect_all": "Tout désélectionner",
        "whole_number_hint": "Saisissez un nombre entier",
        "disabled_option_hint": "Cette option est désactivée",
        "max_selections_hint": "{max_selections} au maximum. Retirez une option avant.",
    },
}
```

- `render_behavior` gains `st.selectbox("Language of the texts", list(translations.LANGUAGES), key="cfg_texts_language")`, seeded from `cfg["texts_language"]` as its neighbors are. It is the section with *Accept new options* and *Select all toggle*, so the effect shows at once.
- `render_demo` sets `cfg["texts"] = pick_texts(translations.TEXTS, translations.LANGUAGES[cfg["texts_language"]])` before the live call, on every run.
- `build_snippet` renders a dict value with `_pylit(value, 1)` and splits it into lines, so that the sidebar's extra indentation reaches each line.
- `demo/README.md` names the control in one sentence.

- [ ] **Step 4: Run the tests and see them pass**

Run at the same time: `uv run --extra devel pytest tests/test_demo.py tests/test_demo_app.py -q` and `uv run --extra devel pytest e2e/demo/ -q`
Expected: all pass

- [ ] **Step 5: Commit**

```sh
git add demo tests/test_demo.py e2e/demo/test_demo_texts.py
git commit   # feat(demo): switch the language of the listview's texts
```

---

### Task 6: Documents and the full check

**Files:**

- Modify: `README.md`, `CHANGELOG.md`, `HARNESS.md:364,366`, `CLAUDE.md`, `streamlit_listview/CLAUDE.md`, `streamlit_listview/frontend/CLAUDE.md`, `demo/CLAUDE.md`
- Test: `tests/test_readme.py`

- [ ] **Step 1: Write the failing test in `tests/test_readme.py`**

```python
def test_readme_documents_every_text_key():
    from streamlit_listview._texts import ENGLISH_TEXTS

    section = README.split("### Texts and languages", 1)[1].split("\n### ", 1)[0]
    for key, english in ENGLISH_TEXTS.items():
        assert f"`{key}`" in section, key
        assert english in section, english
```

Run: `uv run --extra devel pytest tests/test_readme.py -q`
Expected: `IndexError: list index out of range`

- [ ] **Step 2: Write the README section *Texts and languages***

Place it under *API*, right before *Markdown (label & help)*. It holds, in this order:

1. The one-line case, `texts={"add_option": "Add city"}`.
2. The table of the nine keys, their English texts, and where each shows.
3. The example with `TEXTS`, `pick_texts` and `st.context.locale`, with the complete German dict of Task 5.
4. The matching rule, the advice to add both `zh-CN` and `zh-TW`, and the fallback recipe with `"en": {}`.
5. The order of precedence for the three parameters.
6. `collapsed_groups` names the translated header, and a group with that name joins the block.
7. `{max_selections}`, with the advice to choose wording that suits every number.
8. The three accessible names that stay English.

- [ ] **Step 3: Write the changelog**

Under `## [Unreleased]`: *Added* above the existing *Changed*, for `texts` and `pick_texts`. In *Changed*, one entry for the pinned header: a longer toggle label no longer takes the search field's room, and in English the field is about 15 px narrower while the toggle reads "Select all". One more entry says that `search_placeholder` and `ungrouped_label` default to `None` and show the same texts.

- [ ] **Step 4: Update the harness document and the guides**

- `HARNESS.md`: both rows describe the new state. The app can replace every visible text; three accessible names stay English.
- `streamlit_listview/CLAUDE.md`: `_texts.py` under *Files*, and the rule that Python owns the English texts and ships them resolved. Correct the sentence on "No options to select".
- `streamlit_listview/frontend/CLAUDE.md`: components take their texts from `data.texts` and hold no copy; the toggle reserves its other label beside a pinned search field, and why.
- Root `CLAUDE.md`, *Architecture*: `_texts.py` in one sentence.
- `demo/CLAUDE.md`: `translations.py` holds the example texts, and the typos hook can rewrite foreign words.

- [ ] **Step 5: Run every check**

Build first with `npm --prefix streamlit_listview/frontend run build`. Then run these three at the same time:

```sh
uv run --extra devel pytest tests/ --cov --cov-report=term-missing
npm --prefix streamlit_listview/frontend test
uv run --extra devel pytest e2e/
```

Then: `pre-commit run --all-files`
Expected: all pass, 100 % coverage in both languages

- [ ] **Step 6: Ask the user about Firefox and WebKit**

The installed Playwright 1.66.1 needs Firefox 1589 and WebKit 2413, and the machine holds older builds. With the user's yes, run `uv run --extra devel playwright install firefox webkit`, then `pre-commit run --hook-stage manual e2e-browsers --all-files`. Without it, report that the layout of Task 4 is untested there.

- [ ] **Step 7: Commit**

```sh
git add README.md CHANGELOG.md HARNESS.md CLAUDE.md streamlit_listview demo/CLAUDE.md tests/test_readme.py
git commit   # docs: describe the listview's texts and languages
```
