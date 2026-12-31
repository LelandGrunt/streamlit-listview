"""Unit tests for the demo's pure logic modules (demo/ is not a package)."""

import ast
import json
import math
import re
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "demo"))

import codegen
import data
import dataset
import parsing
import themes
import translations
from streamlit_listview._icons import add_icons
from streamlit_listview._options import normalize_options
from streamlit_listview._texts import ENGLISH_TEXTS, validate_texts


def test_dataset_shape():
    assert len(data.CITIES) >= 30
    ids = [c["id"] for c in data.CITIES]
    assert len(ids) == len(set(ids)), "ids must be unique"
    assert all("label" in c and "group" in c for c in data.CITIES)
    assert any(c.get("disabled") for c in data.CITIES), "expected >=1 disabled item"


def test_groups_are_ordered_unique():
    # data.GROUPS is derived through the one shared helper (parsing.group_names),
    # not a second spelling of the ordered-unique rule.
    assert data.GROUPS == parsing.group_names(data.CITIES)
    assert len(data.GROUPS) == len(set(data.GROUPS))


def test_group_names_orders_dedupes_and_skips_groupless():
    # Scalars and dicts without `group` contribute nothing; first occurrence
    # fixes a group's position.
    options = [
        {"id": "a", "group": "G1"},
        "scalar",
        {"id": "b"},
        {"id": "c", "group": "G2"},
        {"id": "d", "group": "G1"},
    ]
    assert parsing.group_names(options) == ["G1", "G2"]
    assert parsing.group_names([]) == []


def test_group_names_skips_unhashable_groups():
    """A pasted list or dict group must not crash the demo before listview runs.

    The Group pickers simply do not offer it; the option itself stays, so
    listview() rejects it with the ValueError the demo shows as an error.
    Hashable invalid groups (int, None) keep their place: listview names them.
    """
    options = [
        {"id": "a", "group": []},
        {"id": "b", "group": "G1"},
        {"id": "c", "group": {}},
        {"id": "d", "group": 1},
        {"id": "e", "group": None},
        {"id": "f", "group": "G1"},
    ]
    assert parsing.group_names(options) == ["G1", 1, None]


def test_resolve_custom_source_keeps_an_option_with_an_unhashable_group():
    cfg = _data_cfg(
        data_source="Custom",
        options_text='[{"id": "x", "label": "X", "group": []}]',
    )
    options, ids, groups, _builtin = dataset.resolve_dataset(cfg)
    assert options == [{"id": "x", "label": "X", "group": []}]
    assert ids == ["x"]
    assert groups == []


def test_dataset_accepted_by_listview_normalizer():
    from streamlit_listview._options import normalize_options

    items, _id_to_original = normalize_options(data.CITIES, str)
    assert len(items) == len(data.CITIES)


def test_format_presets_take_an_option():
    # format_func's contract is option -> label, so a preset is handed whatever
    # the caller passed: a plain str option (its own id), an int, or a dict.
    upper = data.FORMAT_PRESETS["UPPERCASE"]
    assert upper("Apple") == "APPLE"
    assert upper(7) == "7"
    assert upper({"id": "apple"}) == "APPLE"
    # the preset used by codegen must be named exactly `fmt_upper`
    assert upper.__name__ == "fmt_upper"


def test_each_app_shows_the_logo_of_its_framework():
    items, originals = normalize_options(data.APPS, None)
    icons = add_icons(items, originals.values(), data.icon_framework)
    assert [i["icon_text"] for i in items] == [a["framework"] for a in data.APPS]
    assert len(icons) == 6
    # A commit, not a branch: a file that moves there cannot break the demo.
    pinned = r"https://raw\.githubusercontent\.com/[\w-]+/[\w-]+/[0-9a-f]{40}/.+"
    assert all(re.fullmatch(pinned, icon["value"]) for icon in icons.values())


def test_icon_presets_take_any_option():
    odd = {"id": 1, "type": [], "framework": {}}
    for func in data.ICON_PRESETS.values():
        for option in ["berlin", 7, {"id": 1}, odd]:
            func(option)
    assert data.icon_material("berlin") == ":material/location_on:"
    assert data.icon_material({"id": 1, "type": "Table"}) == (
        ":material/table:",
        "Table",
    )
    assert data.icon_material({"id": 1, "type": "View"}) == (
        ":material/visibility:",
        "View",
    )
    assert data.icon_framework({"id": 1, "framework": "Django"}) is None


def test_a_source_names_an_icon_preset_that_exists():
    presets = {s.icon_preset for s in dataset.DATA_SOURCES.values()} - {None}
    assert presets == {"Framework logo"} <= set(data.ICON_PRESETS)


def test_each_source_has_a_label_and_a_help_text_of_its_own():
    texts = {name: (s.label, s.help) for name, s in dataset.DATA_SOURCES.items()}
    assert texts == {
        "Built-in cities": ("Cities", "Pick from the list of cities."),
        "Python apps": ("Python apps", "Pick from the list of Python apps."),
        "Custom": ("Options", "Pick from the list of options."),
        "Empty": ("Options", "Pick from the list of options."),
        "Large": ("Items", "Pick from the list of items."),
    }


def test_every_format_preset_handles_a_dict_option():
    # A preset is reachable from the UI against whatever the user pasted, so all
    # of them must survive a label-less dict — not just the one codegen emits.
    option = {"id": "new york"}
    assert data.fmt_upper(option) == "NEW YORK"
    assert data.fmt_title(option) == "New York"
    assert data.fmt_bullet(option) == "● new york"
    assert data.fmt_truncate({"id": "12345678901"}) == "123456789…"


def test_format_presets_match_the_real_listview_contract():
    """Drift guard against re-deriving listview's label rule in the demo.

    normalize_options is the rule's one implementation: it hands format_func the
    whole option and skips it entirely for a dict option with an explicit
    `label`. The presets must produce the right thing under exactly that, which a
    direct call cannot show.
    """
    from streamlit_listview._options import normalize_options

    items, _ = normalize_options(
        [{"id": "berlin"}, {"id": "paris", "label": "Paris"}, "rome"],
        data.fmt_upper,
    )
    assert [item["label"] for item in items] == ["BERLIN", "Paris", "ROME"]


def test_fmt_type_badge_builds_the_label_from_custom_fields():
    # The preset that demonstrates the point of the option contract: the label
    # comes from fields the option carries, which the id alone cannot reach.
    badge = data.FORMAT_PRESETS["Type badge (custom field)"]
    assert badge.__name__ == "fmt_type_badge"
    assert badge({"id": 1, "text": "Orders", "type": "Table"}) == "Orders"
    assert badge({"id": 2, "text": "OrdersView", "type": "View"}) == "OrdersView 👓"


def test_fmt_type_badge_never_raises_on_unexpected_shapes():
    # Reachable by clicking, against whatever the user pasted: a scalar option, a
    # missing `text` and a missing `type` must all degrade instead of raising.
    # Any exception here becomes a ValueError that blanks the demo's result panel.
    assert data.fmt_type_badge("rome") == "rome"
    assert data.fmt_type_badge(7) == "7"
    assert data.fmt_type_badge({"id": "orders", "type": "Table"}) == "orders"
    assert data.fmt_type_badge({"id": "orders"}) == "orders 👓"
    # `"text": null` is what pasted JSON gives for an empty cell. Absent means
    # absent — fall back to the id, never render the literal "None".
    assert data.fmt_type_badge({"id": "orders", "text": None}) == "orders 👓"
    assert (
        data.fmt_type_badge({"id": "orders", "text": None, "type": "Table"}) == "orders"
    )


def test_format_probe_passes_the_preset_through_and_counts_calls():
    probe = data.FormatProbe(data.fmt_upper)
    assert probe.calls == 0
    assert probe("rome") == "ROME"
    assert probe({"id": "paris"}) == "PARIS"
    assert probe.calls == 2


def test_format_probe_counts_only_the_options_listview_formats():
    """The probe is how the demo tells an inert preset from a working one.

    It must ask listview itself: an option with a usable `label` never reaches
    format_func, while a label-less dict, a `label: None` dict and a scalar all
    do. Reading the options demo-side would re-derive that rule.
    """
    from streamlit_listview._options import normalize_options

    labelled = data.FormatProbe(data.fmt_upper)
    normalize_options(data.CITIES, labelled)
    assert labelled.calls == 0

    mixed = data.FormatProbe(data.fmt_upper)
    normalize_options(
        [
            {"id": "berlin"},
            {"id": "paris", "label": "Paris"},
            "rome",
            {"id": "oslo", "label": None},
        ],
        mixed,
    )
    assert mixed.calls == 3


def test_fields_example_makes_every_preset_visible():
    """The label-less example is what the demo loads to show a preset working,
    so every preset has to change what its rows say. Numeric ids did not:
    UPPERCASE, Title Case and Truncate of the id 1 all still read "1"."""
    from streamlit_listview._options import normalize_options

    app_source = (ROOT / "demo" / "app.py").read_text(encoding="utf-8")
    options = json.loads(
        ast.literal_eval(_module_constant(app_source, "CUSTOM_EXAMPLE_FIELDS"))
    )

    def labels(func):
        return [item["label"] for item in normalize_options(options, func)[0]]

    unformatted = labels(None)
    for name, func in data.FORMAT_PRESETS.items():
        assert labels(func) != unformatted, name


def test_make_on_change_returns_callable():
    assert callable(data.make_on_change())
    assert data.make_on_change() is not data.make_on_change()


def test_all_format_presets_transform_label():
    assert data.fmt_title("new york") == "New York"
    assert data.fmt_bullet("apple") == "● apple"
    assert data.fmt_upper("apple") == "APPLE"


def test_make_on_change_callback_bumps_counter_and_toasts(monkeypatch):
    # The returned callback imports streamlit and touches session_state/toast;
    # stub both so it runs outside a script-run context.
    import streamlit as st

    state = {}
    toasts = []
    monkeypatch.setattr(st, "session_state", state, raising=False)
    monkeypatch.setattr(
        st, "toast", lambda *a, **k: toasts.append((a, k)), raising=False
    )

    cb = data.make_on_change()
    cb()
    cb()
    assert state["demo_change_count"] == 2
    assert len(toasts) == 2


def test_fmt_truncate_boundary():
    trunc = data.fmt_truncate
    assert trunc("1234567890") == "1234567890"  # exactly 10 — kept
    assert trunc("12345678901") == "123456789…"  # 11 — truncated to 10
    assert trunc("short") == "short"  # under limit


def test_parse_empty_returns_empty_list():
    assert parsing.parse_options_text("") == []
    assert parsing.parse_options_text("   \n  ") == []
    assert parsing.parse_options_text(None) == []


def test_parse_json_array_of_dicts():
    out = parsing.parse_options_text('[{"id": "a", "label": "A"}, {"id": "b"}]')
    assert out == [{"id": "a", "label": "A"}, {"id": "b"}]


def test_parse_lines_when_not_json():
    assert parsing.parse_options_text("Apple\nBanana\n\nCherry") == [
        "Apple",
        "Banana",
        "Cherry",
    ]


@pytest.mark.parametrize(
    "text",
    ["[" + "1" * 5000 + "]", "[" * 100_000 + "]" * 100_000],
    ids=["integer of 5000 digits", "100,000 nested arrays"],
)
def test_parse_json_beyond_pythons_limits_falls_back_to_lines(text):
    """Valid JSON that Python refuses to parse counts as text, like invalid JSON.

    json.loads raises a plain ValueError for an integer above 4300 digits and a
    RecursionError for deep nesting. resolve_dataset runs outside the try around
    the listview call, so either one showed a traceback in place of the demo.
    """
    assert parsing.parse_options_text(text) == [text]


def test_parse_single_json_object_is_wrapped():
    assert parsing.parse_options_text('{"id": "x"}') == [{"id": "x"}]


def test_option_ids_handles_scalars_and_dicts():
    # Scalars are their own id; dict options use their 'id'.
    assert parsing.option_ids(["a", {"id": "b", "label": "B"}, 3]) == ["a", "b", 3]


def test_option_ids_skips_dict_without_id():
    # A custom dict missing 'id' must NOT crash the demo's Default picker; it is
    # skipped here so the listview() call downstream surfaces the friendly
    # ValueError via st.error instead of a raw KeyError traceback.
    assert parsing.option_ids([{"label": "no id"}, "a"]) == ["a"]


def test_option_ids_empty():
    assert parsing.option_ids([]) == []


def test_has_selection_true_for_falsy_single_values():
    # Single mode returns the option itself; a falsy id (0, "") is a real
    # selection and must not collapse to "Nothing selected yet."
    assert parsing.has_selection(0) is True
    assert parsing.has_selection("") is True
    assert parsing.has_selection("a") is True
    assert parsing.has_selection({"id": "a"}) is True


def test_has_selection_false_for_none_and_empty_list():
    assert parsing.has_selection(None) is False
    assert parsing.has_selection([]) is False


def test_has_selection_true_for_nonempty_list():
    assert parsing.has_selection(["a"]) is True


def test_coerce_single_default_scalar():
    assert parsing.coerce_single_default("a", ["a", "b"]) == "a"
    assert parsing.coerce_single_default("gone", ["a", "b"]) is None
    assert parsing.coerce_single_default(None, ["a", "b"]) is None


def test_coerce_single_default_list_carries_first_entry():
    # A list default (carried over from multi mode) contributes its first entry.
    assert parsing.coerce_single_default(["b", "a"], ["a", "b"]) == "b"
    assert parsing.coerce_single_default(["gone"], ["a", "b"]) is None
    assert parsing.coerce_single_default([], ["a", "b"]) is None


def test_coerce_single_default_falsy_id_survives():
    # Membership, not truthiness: id 0 / "" are valid defaults.
    assert parsing.coerce_single_default(0, [0, 1]) == 0
    assert parsing.coerce_single_default("", ["", "a"]) == ""


def test_coerce_multi_default_filters_to_valid_ids():
    assert parsing.coerce_multi_default(["a", "gone", "b"], ["a", "b"]) == ["a", "b"]
    assert parsing.coerce_multi_default(None, ["a"]) == []


def test_coerce_multi_default_scalar_becomes_one_item_list():
    # A scalar default (carried over from single mode) must not be iterated
    # character by character.
    assert parsing.coerce_multi_default("ab", ["ab", "c"]) == ["ab"]
    assert parsing.coerce_multi_default("gone", ["a"]) == []


def test_coerce_multi_default_falsy_ids_survive():
    assert parsing.coerce_multi_default([0, ""], [0, "", "a"]) == [0, ""]


def test_coerce_multi_default_survives_unhashable_ids():
    # Custom pasted options can carry an unhashable id (a nested JSON array), so
    # the fast set-membership path must fall back instead of raising TypeError
    # before listview() gets to report the malformed option.
    assert parsing.coerce_multi_default(["a"], ["a", [1, 2]]) == ["a"]
    assert parsing.coerce_multi_default([[1, 2]], ["a", [1, 2]]) == [[1, 2]]


def test_coerce_multi_default_survives_unhashable_default_entry():
    # The reverse case: hashable ids, but a default carried over from a previous
    # (unhashable) dataset. It is simply not a member of the new id set.
    assert parsing.coerce_multi_default([[1, 2], "a"], ["a"]) == ["a"]


_BASE_CFG = {
    "data_source": "Built-in cities",
    "label": "Cities",
    "selection_mode": "single",
    "default": None,
    "placeholder": "",
    "help": "",
    "label_visibility": "visible",
    "width": "stretch",
    "height": 300,
    "item_height": None,
    "content_font_size": None,
    "show_grid_lines": True,
    "disabled": False,
    "accept_new_options": False,
    "max_selections": None,
    "select_all": False,
    "enable_search": False,
    "pin_search": False,
    "search_placeholder": "",
    "collapsible_groups": False,
    "collapsed_groups": None,
    "ungrouped_label": "",
    "sort": None,
    "sort_ascending": True,
    "format_preset": None,
    "icon_preset": None,
    "on_change": False,
}
_OPTS = [{"id": "berlin", "label": "Berlin", "group": "Germany"}]


def _cfg(**overrides):
    return {**_BASE_CFG, **overrides}


def test_snippet_is_valid_python():
    code = codegen.build_snippet(_cfg(), _OPTS, builtin_dataset=True)
    compile(code, "<snippet>", "exec")  # raises SyntaxError if malformed


def test_snippet_minimal_has_label_options_key_only():
    code = codegen.build_snippet(_cfg(), _OPTS, builtin_dataset=True)
    assert '"Cities",' in code
    assert "    options,\n" in code
    assert 'key="demo_listview",' in code
    assert "selection_mode" not in code  # default omitted


def test_snippet_includes_non_defaults():
    code = codegen.build_snippet(
        _cfg(
            selection_mode="multi",
            enable_search=True,
            pin_search=True,
            max_selections=3,
            width=500,
        ),
        _OPTS,
        builtin_dataset=False,
    )
    assert 'selection_mode="multi",' in code
    assert "enable_search=True," in code
    assert "pin_search=True," in code
    assert "max_selections=3," in code
    assert "width=500," in code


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


@pytest.mark.parametrize("separator", ["\u0085", "\u2028", "\u2029"])
def test_the_snippet_keeps_a_text_with_a_unicode_line_separator(separator):
    """str.splitlines() also splits at these characters, which JSON leaves as
    they are, and cut the string literal in two."""
    text = f"Pick{separator}one"
    code = codegen.build_snippet(
        _cfg(placeholder=text, sidebar=True), _OPTS, builtin_dataset=False
    )
    values = [n.value for n in ast.walk(ast.parse(code)) if isinstance(n, ast.Constant)]
    assert text in values


def test_the_snippet_omits_the_english_texts():
    assert "texts" not in codegen.build_snippet(
        _cfg(texts=None), _OPTS, builtin_dataset=False
    )


def test_every_translation_is_complete():
    assert list(translations.LANGUAGES.values()) == [None, *translations.TEXTS]
    for texts in translations.TEXTS.values():
        validate_texts(texts)
        assert list(texts) == list(ENGLISH_TEXTS)
        assert "{max_selections}" in texts["max_selections_hint"]


def test_snippet_skips_inapplicable_params():
    code = codegen.build_snippet(
        _cfg(pin_search=True, search_placeholder="Find"), _OPTS, builtin_dataset=False
    )
    assert "pin_search" not in code
    assert "search_placeholder" not in code
    code2 = codegen.build_snippet(_cfg(max_selections=5), _OPTS, builtin_dataset=False)
    assert "max_selections" not in code2


def test_dependent_params_drive_skip_and_reset_in_agreement():
    """One table encodes each param's enabling rule; both consumers derive from it.

    codegen's skip predicates must be the exact negation of the enabling
    predicates (the two used to be spelled twice in opposite polarity), and each
    reset value must be the param's own listview default — resetting the cfg
    entry (render_demo) and skipping the kwarg (build_snippet) then describe the
    same call.
    """
    off = _cfg(selection_mode="single", enable_search=False)
    on = _cfg(selection_mode="multi", enable_search=True)
    for name, (enabled, reset) in codegen.DEPENDENT_PARAMS.items():
        assert not enabled(off) and enabled(on)
        assert codegen._SKIP_WHEN[name](off) is True
        assert codegen._SKIP_WHEN[name](on) is False
        assert reset == codegen._DEFAULTS[name]


def test_no_formatter_is_the_pickers_empty_state_not_a_preset():
    """No formatter is the Formatting picker's empty state (None), the same
    None listview defaults format_func to — not an entry among the presets, so
    every listed preset really formats and the default config picks none."""
    assert all(callable(func) for func in data.FORMAT_PRESETS.values())
    assert None not in data.FORMAT_PRESETS
    assert "None" not in data.FORMAT_PRESETS


@pytest.mark.parametrize("preset_name", [None, "None"])
def test_snippet_without_a_known_preset_emits_no_format_func(preset_name):
    """None is no formatter, and so is a name the presets no longer list — such
    as the old "None" entry a live session can still carry in its config."""
    code = codegen.build_snippet(
        _cfg(format_preset=preset_name), _OPTS, builtin_dataset=False
    )
    assert "format_func" not in code
    assert "def fmt_" not in code


def test_snippet_format_preset_emits_def_and_kwarg():
    code = codegen.build_snippet(
        _cfg(format_preset="UPPERCASE"), _OPTS, builtin_dataset=False
    )
    assert "def fmt_upper(option):" in code
    assert "format_func=fmt_upper," in code


def test_snippet_format_preset_def_is_self_contained():
    """The emitted definitions must not call a helper the snippet never defines.

    codegen used to prepend demo/data.py's private `_base_label` alongside the
    preset; presets are self-contained now, so the one def is the whole thing —
    and must stay that way even though every preset repeats the same dict unwrap.
    Executing every def in an empty namespace proves the snippet a user copies out
    actually runs.
    """
    code = codegen.build_snippet(
        _cfg(format_preset="UPPERCASE"), _OPTS, builtin_dataset=False
    )
    tree = ast.parse(code)
    namespace = {}
    for node in tree.body:
        if isinstance(node, ast.FunctionDef):
            source = ast.get_source_segment(code, node)
            assert source is not None
            exec(source, namespace)
    assert namespace["fmt_upper"]("berlin") == "BERLIN"


@pytest.mark.parametrize("preset_name", list(data.FORMAT_PRESETS))
def test_every_emitted_preset_runs_standalone(preset_name):
    """Self-containment holds for EVERY preset, not just the one spot-checked above.

    codegen emits `inspect.getsource(func)` and nothing else, so a preset that
    reached for a shared helper would NameError here — and in the snippet the user
    pastes into their own app. That is the whole reason each preset repeats the
    dict unwrap instead of factoring it out.
    """
    code = codegen.build_snippet(
        _cfg(format_preset=preset_name), _OPTS, builtin_dataset=False
    )
    func = data.FORMAT_PRESETS[preset_name]
    namespace = {}
    for node in ast.parse(code).body:
        if isinstance(node, ast.FunctionDef):
            source = ast.get_source_segment(code, node)
            assert source is not None
            exec(source, namespace)
    emitted = namespace[func.__name__]
    # Both option shapes listview can hand a formatter, run from the snippet's
    # own namespace — no import from demo.data involved.
    assert emitted("berlin") == func("berlin")
    assert emitted({"id": "berlin"}) == func({"id": "berlin"})


@pytest.mark.parametrize("preset_name", list(data.ICON_PRESETS))
def test_every_emitted_icon_preset_runs_standalone(preset_name):
    """An icon preset calls no helper either, for the same reason."""
    code = codegen.build_snippet(
        _cfg(icon_preset=preset_name), _OPTS, builtin_dataset=False
    )
    func = data.ICON_PRESETS[preset_name]
    assert f"    icon_func={func.__name__},\n" in code
    namespace = {}
    for node in ast.parse(code).body:
        if isinstance(node, ast.FunctionDef):
            source = ast.get_source_segment(code, node)
            assert source is not None
            exec(source, namespace)
    emitted = namespace[func.__name__]
    for option in ("berlin", data.APPS[0]):
        assert emitted(option) == func(option)


def test_snippet_without_an_icon_preset_holds_no_icon_func():
    code = codegen.build_snippet(_cfg(), _OPTS, builtin_dataset=False)
    assert "icon_func" not in code


def test_snippet_on_change_emits_callback():
    code = codegen.build_snippet(_cfg(on_change=True), _OPTS, builtin_dataset=False)
    assert "def on_change():" in code
    assert "on_change=on_change," in code


def test_snippet_builtin_dataset_has_continuation_comment():
    assert "# …" in codegen.build_snippet(_cfg(), _OPTS, builtin_dataset=True)


def test_snippet_builtin_default_beyond_first_three_is_emitted():
    # The built-in dataset is abbreviated to the first few options, but any
    # option the configured default references MUST still be emitted — otherwise
    # the snippet shown to the user raises
    # ValueError("default id 'tokyo' is not present in options") when run.
    code = codegen.build_snippet(
        _cfg(default="tokyo"), data.CITIES, builtin_dataset=True
    )
    options_block = code.split("selected = listview")[0]
    assert '"tokyo"' in options_block
    assert "# …" in code  # still abbreviated
    compile(code, "<snippet>", "exec")


def test_snippet_builtin_multi_defaults_beyond_first_three_are_emitted():
    code = codegen.build_snippet(
        _cfg(selection_mode="multi", default=["tokyo", "paris"]),
        data.CITIES,
        builtin_dataset=True,
    )
    options_block = code.split("selected = listview")[0]
    assert '"tokyo"' in options_block
    assert '"paris"' in options_block
    compile(code, "<snippet>", "exec")


def test_snippet_builtin_first_three_default_does_not_duplicate():
    # A default among the first three must not be emitted twice.
    code = codegen.build_snippet(
        _cfg(default="berlin"), data.CITIES, builtin_dataset=True
    )
    options_block = code.split("selected = listview")[0]
    assert options_block.count('"berlin"') == 1


def test_snippet_custom_data_renders_all_options_not_truncated():
    # Custom (non-builtin) options must appear in full so the snippet reproduces
    # the live demo — including ids beyond the first three that default= /
    # max_selections may reference. Only the long built-in dataset is abbreviated.
    opts = [{"id": f"o{i}", "label": f"O{i}"} for i in range(5)]
    code = codegen.build_snippet(
        _cfg(selection_mode="multi", default=["o4"]),
        opts,
        builtin_dataset=False,
    )
    options_block = code.split("selected = listview")[0]
    for i in range(5):
        assert f'"o{i}"' in options_block, (
            f"option o{i} missing from generated options block"
        )
    assert "# …" not in code  # no built-in elision marker for custom data
    compile(code, "<snippet>", "exec")


def test_snippet_omits_empty_strings_and_empty_lists():
    code = codegen.build_snippet(
        _cfg(selection_mode="multi", default=[], placeholder="", help=""),
        _OPTS,
        builtin_dataset=False,
    )
    assert "default=" not in code
    assert "placeholder=" not in code
    assert "help=" not in code


_FALSY_ID_OPTS = [
    {"id": "", "label": "Empty id"},
    {"id": 0, "label": "Zero"},
    {"id": "a", "label": "Alternate"},
]


@pytest.mark.parametrize(
    ("mode", "default", "expected"),
    [
        ("single", None, None),
        ("single", "", {"id": "", "label": "Empty id"}),
        ("single", 0, {"id": 0, "label": "Zero"}),
        ("multi", [], []),
        ("multi", [""], [{"id": "", "label": "Empty id"}]),
    ],
)
def test_snippet_call_returns_the_configured_default(
    listview_mod, mode, default, expected
):
    """Run the generated code: it must start with the default the demo shows.

    An empty string is a valid id, so ``default=""`` selects that row. Omitting
    it like an empty placeholder made the copied code start with nothing
    selected. The fake component echoes the seeded default, as the V2 runtime
    does on the first render.
    """
    code = codegen.build_snippet(
        _cfg(selection_mode=mode, default=default),
        _FALSY_ID_OPTS,
        builtin_dataset=False,
    )
    namespace = {}
    exec(compile(code, "<snippet>", "exec"), namespace)
    assert namespace["selected"] == expected


def test_snippet_renders_unicode_and_literal_tokens():
    opts = [{"id": "sp", "label": "São Paulo: true", "group": "g: null"}]
    code = codegen.build_snippet(
        _cfg(enable_search=True, search_placeholder="Find…"),
        opts,
        builtin_dataset=False,
    )
    assert '"São Paulo: true"' in code  # string content not corrupted, not escaped
    assert '"g: null"' in code
    assert '"Find…",' in code  # non-ASCII kwarg rendered literally
    compile(code, "<snippet>", "exec")


def test_pyval_renders_none_bool_and_lists():
    assert codegen._pyval(None) == "None"
    assert codegen._pyval(True) == "True"
    assert codegen._pyval(["a", 1, True]) == '["a", 1, True]'


def test_pyval_renders_floats_including_non_finite():
    # json.loads accepts NaN/Infinity by default (json.dumps of a DataFrame
    # NULL cell emits NaN), so pasted options can carry non-finite floats;
    # str() rendered them as bare identifiers (nan, inf) that NameError when
    # the snippet runs.
    assert codegen._pyval(1.5) == "1.5"
    assert codegen._pyval(float("nan")) == "float('nan')"
    assert codegen._pyval(float("inf")) == "float('inf')"
    assert codegen._pyval(float("-inf")) == "float('-inf')"


def test_snippet_with_nan_option_value_is_runnable():
    # A pasted option carrying a NaN (a NULL DataFrame cell round-tripped
    # through JSON) must yield a snippet whose options block still executes.
    opts = [{"id": "a", "label": "A", "score": float("nan")}]
    code = codegen.build_snippet(_cfg(), opts, builtin_dataset=False)
    assert "float('nan')" in code
    # Execute only the import + `options = ...` prefix (not the listview call,
    # which has no Streamlit runtime here); bare `nan` would NameError here.
    prefix = code.split("\nselected = listview")[0]
    ns = {}
    exec(compile(prefix, "<snippet-prefix>", "exec"), ns)
    assert math.isnan(ns["options"][0]["score"])


def test_pylit_renders_empty_dict_and_list():
    assert codegen._pylit({}) == "{}"
    assert codegen._pylit([]) == "[]"


def test_snippet_renders_list_valued_collapsed_groups():
    code = codegen.build_snippet(
        _cfg(collapsible_groups=True, collapsed_groups=["Germany", "France"]),
        _OPTS,
        builtin_dataset=False,
    )
    assert 'collapsed_groups=["Germany", "France"],' in code
    compile(code, "<snippet>", "exec")


def test_snippet_skips_collapsed_groups_without_collapsible():
    # collapsed_groups is inert unless collapsible_groups is on, so the snippet
    # must omit it in that case (mirrors the pin_search / max_selections gates).
    off = codegen.build_snippet(
        _cfg(collapsed_groups="all", collapsible_groups=False),
        _OPTS,
        builtin_dataset=False,
    )
    assert "collapsed_groups" not in off
    on = codegen.build_snippet(
        _cfg(collapsed_groups="all", collapsible_groups=True),
        _OPTS,
        builtin_dataset=False,
    )
    assert 'collapsed_groups="all",' in on
    assert "collapsible_groups=True," in on
    compile(on, "<snippet>", "exec")


def test_snippet_emits_a_custom_ungrouped_label_only():
    custom = codegen.build_snippet(
        _cfg(ungrouped_label="Sonstige"), _OPTS, builtin_dataset=False
    )
    assert 'ungrouped_label="Sonstige",' in custom
    default = codegen.build_snippet(_cfg(), _OPTS, builtin_dataset=False)
    assert "ungrouped_label" not in default


def test_snippet_emits_show_grid_lines_only_when_false():
    # Default True is omitted; False is emitted (the compact, line-free look).
    on = codegen.build_snippet(_cfg(), _OPTS, builtin_dataset=False)
    assert "show_grid_lines" not in on
    off = codegen.build_snippet(
        _cfg(show_grid_lines=False), _OPTS, builtin_dataset=False
    )
    assert "show_grid_lines=False," in off
    compile(off, "<snippet>", "exec")


def test_snippet_emits_content_font_size_only_when_set():
    # Default None is omitted; an int is emitted.
    off = codegen.build_snippet(_cfg(), _OPTS, builtin_dataset=False)
    assert "content_font_size" not in off
    on = codegen.build_snippet(_cfg(content_font_size=12), _OPTS, builtin_dataset=False)
    assert "content_font_size=12," in on
    compile(on, "<snippet>", "exec")


def test_snippet_sidebar_wraps_call_in_with_block():
    code = codegen.build_snippet(_cfg(sidebar=True), _OPTS, builtin_dataset=False)
    assert "with st.sidebar:\n" in code
    assert "\n    selected = listview(\n" in code  # call indented one level
    assert '        key="demo_listview",\n' in code  # kwargs land at 8 spaces
    assert "\n    )\n" in code  # closing paren indented one level
    assert "\nst.write(selected)\n" in code  # result stays top-level
    assert "sidebar=" not in code  # never emitted as a kwarg
    compile(code, "<snippet>", "exec")


def test_snippet_no_sidebar_keeps_call_top_level():
    code = codegen.build_snippet(_cfg(), _OPTS, builtin_dataset=False)
    assert "with st.sidebar:" not in code
    assert "\nselected = listview(\n" in code  # top-level, unindented
    compile(code, "<snippet>", "exec")


def test_snippet_with_empty_options_renders_empty_list():
    code = codegen.build_snippet(_cfg(), [], builtin_dataset=False)
    assert "options = []" in code
    compile(code, "<snippet>", "exec")


def test_examples_compile():
    for name in ("single.py", "grouped.py", "events.py", "behavior.py"):
        src = (ROOT / "demo" / "examples" / name).read_text(encoding="utf-8")
        compile(src, name, "exec")


def test_app_compiles():
    src = (ROOT / "demo" / "app.py").read_text(encoding="utf-8")
    compile(src, "app.py", "exec")


def test_app_wires_large_data_source():
    src = (ROOT / "demo" / "app.py").read_text(encoding="utf-8")
    assert '"large_size"' in src  # config key
    assert "select_slider(" in src  # size control
    assert "options=data.LARGE_SIZES" in src  # its choices
    ds = (ROOT / "demo" / "dataset.py").read_text(encoding="utf-8")
    assert '"Large"' in ds  # registry key (data-source segment)
    assert "make_large_dataset(" in ds  # options resolution


def test_snippet_includes_select_all_in_multi():
    code = codegen.build_snippet(
        _cfg(selection_mode="multi", select_all=True),
        _OPTS,
        builtin_dataset=False,
    )
    assert "select_all=True," in code
    compile(code, "<snippet>", "exec")


def test_snippet_skips_select_all_outside_multi():
    code = codegen.build_snippet(
        _cfg(selection_mode="single", select_all=True),
        _OPTS,
        builtin_dataset=False,
    )
    assert "select_all" not in code


def test_snippet_omits_select_all_when_false_in_multi():
    code = codegen.build_snippet(
        _cfg(selection_mode="multi", select_all=False),
        _OPTS,
        builtin_dataset=False,
    )
    assert "select_all" not in code


def test_snippet_includes_sort_when_set():
    snippet = codegen.build_snippet(_cfg(sort="both"), _OPTS, builtin_dataset=False)
    assert 'sort="both",' in snippet
    compile(snippet, "<snippet>", "exec")


def test_snippet_includes_sort_ascending_only_with_sort():
    with_sort = codegen.build_snippet(
        _cfg(sort="items", sort_ascending=False), _OPTS, builtin_dataset=False
    )
    assert "sort_ascending=False," in with_sort
    without_sort = codegen.build_snippet(
        _cfg(sort=None, sort_ascending=False), _OPTS, builtin_dataset=False
    )
    assert "sort_ascending" not in without_sort


def test_snippet_omits_sort_defaults():
    snippet = codegen.build_snippet(_cfg(), _OPTS, builtin_dataset=False)
    assert "sort=" not in snippet
    assert "sort_ascending" not in snippet


def test_make_large_dataset_size_and_shape():
    items = data.make_large_dataset(250)
    assert len(items) == 250
    assert all({"id", "label", "group"} <= set(it) for it in items)
    ids = [it["id"] for it in items]
    assert len(ids) == len(set(ids)), "ids must be unique"
    assert items[0] == {"id": "item-00000", "label": "Item 00000", "group": "Batch 000"}
    assert items[249]["id"] == "item-00249"


def test_make_large_dataset_groups_in_batches_of_100():
    items = data.make_large_dataset(250)
    assert items[0]["group"] == "Batch 000"
    assert items[99]["group"] == "Batch 000"
    assert items[100]["group"] == "Batch 001"
    assert items[200]["group"] == "Batch 002"


def test_make_large_dataset_is_deterministic():
    assert data.make_large_dataset(100) == data.make_large_dataset(100)


def test_make_large_dataset_empty():
    assert data.make_large_dataset(0) == []


def test_make_large_dataset_accepted_by_normalizer():
    from streamlit_listview._options import normalize_options

    items, _ = normalize_options(data.make_large_dataset(500), str)
    assert len(items) == 500


def test_large_sizes_fit_the_five_digit_ids():
    """The largest "Items" choice must not outgrow the generator's padding.

    Past 100,000 rows a sixth digit appears: ids stay unique but stop sorting
    in row order (``item-100000`` sorts before ``item-99999``), and so does the
    demo's Sort control over the labels.
    """
    assert list(data.LARGE_SIZES) == sorted(set(data.LARGE_SIZES))
    assert data.LARGE_SIZES[-1] <= 100_000
    ids = [it["id"] for it in data.make_large_dataset(100_000)]
    assert ids[-1] == "item-99999"
    assert ids == sorted(set(ids)), "ids must be unique and sort in row order"


def test_snippet_large_source_emits_comprehension():
    code = codegen.build_snippet(
        _cfg(data_source="Large", large_size=250),
        data.make_large_dataset(250),
        builtin_dataset=False,
    )
    assert "for i in range(250)" in code
    assert 'f"item-{i:05d}"' in code
    assert '"item-00000"' not in code  # no inlined literal ids
    compile(code, "<snippet>", "exec")


def test_snippet_large_source_reproduces_dataset():
    n = 250
    code = codegen.build_snippet(
        _cfg(data_source="Large", large_size=n),
        data.make_large_dataset(n),
        builtin_dataset=False,
    )
    # Execute only the import + `options = ...` prefix (not the listview call,
    # which has no Streamlit runtime here) and compare to the generator.
    prefix = code.split("\nselected = listview")[0]
    ns = {}
    exec(compile(prefix, "<snippet-prefix>", "exec"), ns)
    assert ns["options"] == data.make_large_dataset(n)


def test_snippet_large_source_reflects_size():
    code = codegen.build_snippet(
        _cfg(data_source="Large", large_size=5000),
        data.make_large_dataset(5000),
        builtin_dataset=False,
    )
    assert "for i in range(5000)" in code


def _data_cfg(**overrides):
    base = {"data_source": "Built-in cities", "options_text": "", "large_size": 1000}
    return {**base, **overrides}


def test_resolve_builtin_returns_cities_with_groups():
    options, ids, groups, builtin = dataset.resolve_dataset(_data_cfg())
    assert options == data.CITIES
    assert builtin is True
    assert groups == data.GROUPS
    assert ids == [c["id"] for c in data.CITIES]


def test_resolve_empty_source():
    options, ids, groups, builtin = dataset.resolve_dataset(
        _data_cfg(data_source="Empty")
    )
    assert options == []
    assert ids == []
    assert groups == []
    assert builtin is False


def test_resolve_large_source():
    options, ids, groups, builtin = dataset.resolve_dataset(
        _data_cfg(data_source="Large", large_size=250)
    )
    assert len(options) == 250
    assert builtin is False
    assert ids[0] == "item-00000"
    assert groups[0] == "Batch 000"


def test_resolve_custom_source_ids_and_groups():
    # Mixed scalar + dict-with-group + dict-without-group exercises every branch
    # of the ids/groups derivation.
    cfg = _data_cfg(
        data_source="Custom",
        options_text='[{"id": "a"}, "b", {"id": "c", "group": "G"}]',
    )
    options, ids, groups, builtin = dataset.resolve_dataset(cfg)
    assert options == [{"id": "a"}, "b", {"id": "c", "group": "G"}]
    assert ids == ["a", "b", "c"]
    assert groups == ["G"]
    assert builtin is False


def test_data_sources_registry_keys_and_traits():
    # The registry is the one dispatch: its key order IS the segmented control's
    # choice order, and the traits carry what consumers used to decide by
    # comparing names.
    assert list(dataset.DATA_SOURCES) == [
        "Built-in cities",
        "Python apps",
        "Custom",
        "Empty",
        "Large",
    ]
    builtin = {name for name, s in dataset.DATA_SOURCES.items() if s.builtin}
    assert builtin == {"Built-in cities"}
    large = dataset.DATA_SOURCES["Large"]
    assert large.sized and large.timed and large.snippet_comprehension
    assert dataset.DATA_SOURCES["Custom"].options_editor
    assert dataset.DATA_SOURCES["Empty"].empty_caption


def test_dataset_identity_differs_per_source():
    # The widget key folds it in, so each source must remount the listview.
    identities = {
        dataset.dataset_identity(_data_cfg(data_source=name))
        for name in dataset.DATA_SOURCES
    }
    assert len(identities) == len(dataset.DATA_SOURCES)


def test_dataset_identity_follows_the_large_size():
    small = dataset.dataset_identity(_data_cfg(data_source="Large", large_size=100))
    large = dataset.dataset_identity(_data_cfg(data_source="Large", large_size=1000))
    assert small != large


def test_dataset_identity_ignores_settings_of_other_sources():
    # A size change while another source is active must not remount it.
    cities = [
        dataset.dataset_identity(_data_cfg(large_size=size)) for size in (100, 1000)
    ]
    assert cities[0] == cities[1]


def test_dataset_identity_ignores_custom_options_edits():
    # A Custom edit changes one dataset in place, so the listview reconciles its
    # selection instead of remounting with an empty one.
    before = dataset.dataset_identity(
        _data_cfg(data_source="Custom", options_text="a\nb")
    )
    after = dataset.dataset_identity(_data_cfg(data_source="Custom", options_text="a"))
    assert before == after


def test_resolve_unknown_source_raises_key_error():
    # No silent fallback to the built-in cities: an unknown name (unreachable via
    # the UI, whose choices come from the same registry) must fail loudly.
    with pytest.raises(KeyError):
        dataset.resolve_dataset(_data_cfg(data_source="Bogus"))


def test_app_uses_pills_section_switcher():
    src = (ROOT / "demo" / "app.py").read_text(encoding="utf-8")
    assert "st.pills(" in src
    # all nine section names appear as pill labels
    for name in (
        "Basic",
        "Data",
        "Appearance",
        "Layout",
        "Behavior",
        "Search",
        "Groups",
        "Sorting",
        "Formatting",
    ):
        assert f'"{name}"' in src, f"missing section {name!r}"


def test_app_no_longer_stacks_config_expanders():
    src = (ROOT / "demo" / "app.py").read_text(encoding="utf-8")
    # The config sections moved into pills; only non-config expanders (the API
    # tab's example snippets) may remain. The config section icons must be gone
    # as expander headers.
    assert 'st.expander(":material/tune: Basic"' not in src
    assert 'st.expander(":material/search: Search"' not in src


# --- API-reference drift guard -------------------------------------------------
# The demo's API reference (demo/app.py) hand-copies listview()'s signature into
# two module-level constants — SIGNATURE (a def-string) and PARAMS (a table of
# {Parameter, Type, Default, Description} dicts) — which can silently fall out of
# sync with the real function. select_all, for instance, was added to listview()
# but initially left out of the reference, and nothing caught it. The helpers
# below ast-parse all three sources rather than importing them — demo/app.py has
# a Streamlit script's side effects, and reading the reference as *text* is the
# only way to compare hand-written prose against the real function anyway.
# (codegen imports listview to derive its defaults; the import declares no
# component, so it needs neither a runtime nor a built frontend.)


def _kwonly_func(source, func_name):
    """The `func_name` FunctionDef node, parsed from `source`."""
    return next(
        node
        for node in ast.walk(ast.parse(source))
        if isinstance(node, ast.FunctionDef) and node.name == func_name
    )


def _kwonly_param_names(source, func_name):
    """Keyword-only parameter names of `func_name`, parsed from `source`."""
    return {arg.arg for arg in _kwonly_func(source, func_name).args.kwonlyargs}


def _kwonly_defaults(source, func_name):
    """Keyword-only parameter name -> its default rendered back as source text."""
    func = _kwonly_func(source, func_name)
    return {
        arg.arg: ast.unparse(default)
        for arg, default in zip(func.args.kwonlyargs, func.args.kw_defaults)
        if default is not None
    }


def _module_constant(source, name):
    """The AST value node assigned to module-level `name` in `source`."""
    for node in ast.parse(source).body:
        if isinstance(node, ast.Assign) and any(
            isinstance(t, ast.Name) and t.id == name for t in node.targets
        ):
            return node.value
    raise AssertionError(f"module-level {name!r} assignment not found")


def _documented_param_names(app_source):
    """Names in PARAMS' `Parameter` column, splitting the combined
    'args / kwargs' row into its two individual names."""
    params = _module_constant(app_source, "PARAMS")
    names = set()
    for entry in params.elts:  # each entry is a dict literal
        for key, value in zip(entry.keys, entry.values):
            if isinstance(key, ast.Constant) and key.value == "Parameter":
                names.update(
                    part.strip() for part in ast.literal_eval(value).split("/")
                )
    return names


def _documented_defaults(app_source):
    """PARAMS' `Default` column, keyed by the row's `Parameter` name."""
    params = _module_constant(app_source, "PARAMS")
    rows = {}
    for entry in params.elts:  # each entry is a dict literal
        row = {
            key.value: ast.literal_eval(value)
            for key, value in zip(entry.keys, entry.values)
        }
        rows[row["Parameter"]] = row["Default"]
    return rows


def _signature_param_names(app_source):
    """Keyword-only parameter names declared in the SIGNATURE def-string."""
    sig = ast.literal_eval(_module_constant(app_source, "SIGNATURE"))
    # SIGNATURE is a bare `def listview(...) -> ...` with no body; add a body so
    # it parses, then read its keyword-only args exactly like the real function.
    return _kwonly_param_names(sig + ": ...", "listview")


def test_api_reference_documents_every_keyword_param():
    listview_source = (ROOT / "streamlit_listview" / "__init__.py").read_text(
        encoding="utf-8"
    )
    app_source = (ROOT / "demo" / "app.py").read_text(encoding="utf-8")

    real = _kwonly_param_names(listview_source, "listview")
    assert "select_all" in real, "sanity: failed to parse listview()'s keyword params"

    undocumented = real - _documented_param_names(app_source)
    assert not undocumented, f"missing from demo PARAMS table: {sorted(undocumented)}"

    missing_from_signature = real - _signature_param_names(app_source)
    assert not missing_from_signature, (
        f"missing from demo SIGNATURE string: {sorted(missing_from_signature)}"
    )


def test_app_section_table_dispatches_every_pill():
    """SECTIONS carries the renderer, so no pill can render an empty panel.

    The switcher used to dispatch through an if/elif chain that repeated the
    SECTIONS key list, so a section added to one but not the other rendered a pill
    and a header above nothing, silently and without an error. The table is now
    the dispatch, which only holds if every renderer named in it exists and takes
    the shared (cfg, ids, groups) triple render_demo calls it with. "Data" is the
    documented exception: its controls decide *what* gets resolved, so it renders
    before resolution and carries no post-resolve renderer.
    """
    app_source = (ROOT / "demo" / "app.py").read_text(encoding="utf-8")
    arity = {
        node.name: len(node.args.args)
        for node in ast.parse(app_source).body
        if isinstance(node, ast.FunctionDef)
    }

    table = _module_constant(app_source, "SECTIONS")
    renderers = {}
    for key, value in zip(table.keys, table.values):
        icon, renderer = value.elts
        assert isinstance(icon, ast.Constant), "the icon must stay a plain string"
        # `None` for Data, otherwise a bare function name.
        renderers[key.value] = getattr(renderer, "id", None)

    assert renderers["Data"] is None, "Data must render before dataset resolution"
    assert "render_data(cfg)" in app_source, "...and still be called there"
    for name, renderer in renderers.items():
        if renderer is None:
            continue
        assert renderer in arity, f"section {name!r} names a missing renderer"
        assert arity[renderer] == 3, (
            f"{renderer} takes {arity[renderer]} args; the section renderers share "
            "one (cfg, ids, groups) signature so SECTIONS can dispatch them"
        )


def test_codegen_defaults_come_from_the_real_signature():
    """codegen._DEFAULTS must equal listview()'s own defaults.

    build_snippet emits a kwarg only when the configured value differs from its
    default, so a default that drifted from the real one silently makes the demo's
    headline feature — a copy-pasteable snippet reproducing what you see — emit
    code that renders a *different* widget. The name-only guard above cannot catch
    that. _DEFAULTS is derived via inspect.signature; comparing it against the
    function's *source* keeps this test independent of that mechanism.
    """
    listview_source = (ROOT / "streamlit_listview" / "__init__.py").read_text(
        encoding="utf-8"
    )
    real = _kwonly_defaults(listview_source, "listview")
    assert "select_all" in real, "sanity: failed to parse listview()'s defaults"

    assert {name: repr(value) for name, value in codegen._DEFAULTS.items()} == {
        name: default
        for name, default in real.items()
        if name not in codegen._NOT_VALUE_KWARGS
    }


def test_api_reference_documents_the_real_defaults():
    """SIGNATURE and PARAMS must show listview()'s real defaults, not stale ones.

    Both are prose the demo presents as *the* API contract, so a default that
    drifts there teaches users the wrong thing. They stay hand-written (the
    signature block and the Description column carry wording no derivation can
    produce), so this is the guard: codegen._DEFAULTS comes off the function
    itself, and codegen._pyval renders a value exactly the way PARAMS spells it.
    """
    app_source = (ROOT / "demo" / "app.py").read_text(encoding="utf-8")
    listview_source = (ROOT / "streamlit_listview" / "__init__.py").read_text(
        encoding="utf-8"
    )

    documented = _documented_defaults(app_source)
    for name, value in codegen._DEFAULTS.items():
        assert documented[name] == codegen._pyval(value), (
            f"PARAMS row {name!r} documents default {documented[name]}, "
            f"but listview() defaults to {codegen._pyval(value)}"
        )

    # SIGNATURE is a bare def with no body; add one so it parses (see
    # _signature_param_names), then compare its defaults token for token.
    sig = ast.literal_eval(_module_constant(app_source, "SIGNATURE")) + ": ..."
    assert _kwonly_defaults(sig, "listview") == _kwonly_defaults(
        listview_source, "listview"
    )


# --- themes: the server-wide theme switcher ----------------------------------

_SHIPPED_THEMES = ROOT / "demo" / ".streamlit"
_T0 = datetime(2026, 10, 1, 12, 0, tzinfo=UTC)


@pytest.fixture
def theme_config():
    """Streamlit's config is process-global: put every theme option back.

    Yields the config module plus a snapshot of each theme option's value, so a
    test compares against whatever this process started with (a user-level
    ~/.streamlit/config.toml may well set some) rather than assuming None.
    """
    from streamlit import config

    saved = {
        key: (opt.value, opt.where_defined)
        for key, opt in config.get_config_options().items()
        if key.startswith("theme.")
    }
    yield config, {key: value for key, (value, _) in saved.items()}
    for key, (value, where) in saved.items():
        config.set_option(key, value, where)


def test_discover_themes_finds_only_theme_files_sorted_by_name(tmp_path):
    for name in ("config_theme_zeta.toml", "config_theme_alpha.toml"):
        (tmp_path / name).write_text("[theme]\n", encoding="utf-8")
    # config.toml is what Streamlit reads at boot, not a switchable theme.
    (tmp_path / "config.toml").write_text("", encoding="utf-8")
    (tmp_path / "secrets.toml").write_text("", encoding="utf-8")

    found = themes.discover_themes(tmp_path)

    assert list(found) == ["alpha", "zeta"]
    assert found["alpha"] == tmp_path / "config_theme_alpha.toml"


def test_discover_themes_finds_the_shipped_files():
    assert list(themes.discover_themes(_SHIPPED_THEMES)) == [
        "a_customer",
        "databricks_brand",
        "databricks_ui",
        "snowflake_brand",
    ]


def test_theme_labels_maps_each_name_to_its_display_name(tmp_path):
    (tmp_path / themes.THEME_LABELS_FILE).write_text(
        json.dumps(
            {
                "Themes": [
                    {
                        "Name": "alpha",
                        "DisplayName": "Alpha Theme",
                        "Description": "Not shown in the picker.",
                        "FileName": "config_theme_alpha.toml",
                    }
                ]
            }
        ),
        encoding="utf-8",
    )
    assert themes.theme_labels(tmp_path) == {"alpha": "Alpha Theme"}


def test_shipped_theme_labels_name_exactly_the_shipped_files():
    """Every theme file gets its display name, and every entry its file: an
    entry naming no file is dead, and a file without one shows its bare name."""
    found = themes.discover_themes(_SHIPPED_THEMES)
    manifest = json.loads(
        (_SHIPPED_THEMES / themes.THEME_LABELS_FILE).read_text(encoding="utf-8")
    )

    assert set(themes.theme_labels(_SHIPPED_THEMES)) == set(found)
    for entry in manifest["Themes"]:
        assert entry["FileName"] == found[entry["Name"]].name


def test_flatten_theme_spells_streamlit_option_keys():
    text = """
[theme]
base = "light"
headingFontSizes = ["2rem", "1.5rem"]

[theme.light]
primaryColor = "#111111"

[theme.dark.sidebar]
backgroundColor = "#222222"

[[theme.fontFaces]]
family = "DM Sans"
url = "https://example.com/dm.woff2"
"""
    assert themes.flatten_theme(text) == {
        "theme.base": "light",
        "theme.headingFontSizes": ["2rem", "1.5rem"],
        "theme.light.primaryColor": "#111111",
        "theme.dark.sidebar.backgroundColor": "#222222",
        # An array of tables is the option's value, not a nested section.
        "theme.fontFaces": [
            {"family": "DM Sans", "url": "https://example.com/dm.woff2"}
        ],
    }


def test_flatten_theme_drops_everything_outside_the_theme_table():
    # Switching a theme must never reach the server/client/... options.
    text = '[server]\nport = 1\n\n[client]\ntoolbarMode = "minimal"\n'
    assert themes.flatten_theme(text) == {}


def test_flatten_theme_needs_no_toml_package(monkeypatch):
    # Streamlit 1.66 dropped its dependency on `toml`, so Community Cloud no
    # longer installs it. Python 3.11 and later parse with tomllib instead.
    monkeypatch.setitem(sys.modules, "toml", None)
    assert themes.flatten_theme('[theme]\nbase = "dark"\n') == {"theme.base": "dark"}


@pytest.mark.parametrize("name", list(themes.discover_themes(_SHIPPED_THEMES)))
def test_every_shipped_theme_sets_only_real_streamlit_options(name, theme_config):
    """A typo in a theme file would only log a warning and silently drop the
    color — so pin each shipped key against Streamlit's own option table."""
    config, _ = theme_config
    path = themes.discover_themes(_SHIPPED_THEMES)[name]
    options = themes.flatten_theme(path.read_text(encoding="utf-8"))

    assert options, f"{path.name} sets no theme option"
    unknown = set(options) - set(config.get_config_options())
    assert not unknown, f"{path.name} sets unknown options: {sorted(unknown)}"


@pytest.mark.parametrize("name", list(themes.discover_themes(_SHIPPED_THEMES)))
def test_every_shipped_theme_builds_a_streamlit_theme(name, theme_config):
    """Real keys are not enough: a value Streamlit rejects — say a Google Fonts
    URL naming two families — raises while the theme is BUILT, and once the
    switcher has applied it that happens on every rerun of every session. So
    build each shipped theme the way AppSession does, section by section."""
    from streamlit.proto.NewSession_pb2 import CustomThemeConfig
    from streamlit.runtime.app_session import _populate_theme_msg

    path = themes.discover_themes(_SHIPPED_THEMES)[name]
    options = themes.flatten_theme(path.read_text(encoding="utf-8"))
    themes.ServerTheme().apply(name, options, now=_T0)

    msg = CustomThemeConfig()
    for section, part in [
        ("theme", msg),
        ("theme.light", msg.light),
        ("theme.dark", msg.dark),
        ("theme.sidebar", msg.sidebar),
        ("theme.light.sidebar", msg.light.sidebar),
        ("theme.dark.sidebar", msg.dark.sidebar),
    ]:
        _populate_theme_msg(part, section)


@pytest.mark.parametrize(
    "options, expected",
    [
        ({"theme.primaryColor": "#000000"}, []),
        ({"theme.light.primaryColor": "#000000"}, ["light"]),
        (
            {"theme.dark.textColor": "#ffffff", "theme.light.textColor": "#000000"},
            ["light", "dark"],
        ),
        # A sidebar-only override is no variant of its own.
        ({"theme.sidebar.backgroundColor": "#000000"}, []),
    ],
)
def test_theme_variants_lists_the_light_and_dark_sections(options, expected):
    assert themes.theme_variants(options) == expected


def test_server_theme_starts_on_the_streamlit_default():
    server = themes.ServerTheme()
    assert server.active is None
    assert server.applied_at is None
    assert server.expires_at is None


def test_server_theme_apply_overlays_the_live_config(theme_config):
    config, _ = theme_config
    server = themes.ServerTheme()

    server.apply("brand", {"theme.light.primaryColor": "#123456"}, now=_T0)

    assert config.get_option("theme.light.primaryColor") == "#123456"
    assert server.active == "brand"
    assert server.applied_at == _T0
    assert server.expires_at == _T0 + themes.THEME_TTL
    opt = config.get_config_options()["theme.light.primaryColor"]
    assert opt.where_defined == themes.WHERE_DEFINED


def test_server_theme_snapshot_pairs_the_theme_with_its_expiry(theme_config):
    server = themes.ServerTheme()
    assert server.snapshot() == (None, None)

    server.apply("brand", {"theme.primaryColor": "#123456"}, now=_T0)
    assert server.snapshot() == ("brand", _T0 + themes.THEME_TTL)

    server.reset()
    assert server.snapshot() == (None, None)


def test_server_theme_switch_drops_what_the_previous_theme_set(theme_config):
    """Overlays never stack: an option only the old theme set must go back to
    the boot value, or the new theme renders with the old one's leftovers."""
    config, baseline = theme_config
    server = themes.ServerTheme()

    server.apply(
        "a", {"theme.textColor": "#aaaaaa", "theme.primaryColor": "#a00000"}, now=_T0
    )
    server.apply("b", {"theme.primaryColor": "#b00000"}, now=_T0)

    assert config.get_option("theme.primaryColor") == "#b00000"
    assert config.get_option("theme.textColor") == baseline["theme.textColor"]
    assert server.active == "b"


def test_server_theme_reset_restores_the_boot_config(theme_config):
    """The boot value — config.toml, env, CLI flags — is what "Streamlit default"
    means, including where it was defined, not merely None."""
    config, _ = theme_config
    config.set_option("theme.primaryColor", "#abcdef", "a config.toml")
    server = themes.ServerTheme()

    server.apply("brand", {"theme.primaryColor": "#123456"}, now=_T0)
    server.reset()

    assert config.get_option("theme.primaryColor") == "#abcdef"
    assert (
        config.get_config_options()["theme.primaryColor"].where_defined
        == "a config.toml"
    )
    assert server.active is None
    assert server.applied_at is None


def test_server_theme_never_snapshots_a_live_overlay_as_the_boot_config(theme_config):
    """A fresh ServerTheme (themes.py hot-reloaded) can meet a config still
    carrying the previous instance's overlay; that overlay is not the boot
    config, or "Streamlit default" would restore the old theme for good."""
    config, baseline = theme_config
    themes.ServerTheme().apply("old", {"theme.primaryColor": "#123456"}, now=_T0)

    reloaded = themes.ServerTheme()
    reloaded.apply("new", {"theme.textColor": "#654321"}, now=_T0)
    reloaded.reset()

    assert config.get_option("theme.primaryColor") is None
    assert config.get_option("theme.textColor") == baseline["theme.textColor"]


def test_server_theme_expire_keeps_a_theme_younger_than_the_ttl(theme_config):
    config, _ = theme_config
    server = themes.ServerTheme(ttl=timedelta(hours=24))
    server.apply("brand", {"theme.primaryColor": "#123456"}, now=_T0)

    assert server.expire(now=_T0 + timedelta(hours=24) - timedelta(seconds=1)) is False
    assert server.active == "brand"
    assert config.get_option("theme.primaryColor") == "#123456"


def test_server_theme_expire_resets_once_the_ttl_is_up(theme_config):
    config, baseline = theme_config
    server = themes.ServerTheme(ttl=timedelta(hours=24))
    server.apply("brand", {"theme.primaryColor": "#123456"}, now=_T0)

    assert server.expire(now=_T0 + timedelta(hours=24)) is True
    assert server.active is None
    assert config.get_option("theme.primaryColor") == baseline["theme.primaryColor"]
    # Already back on the default: nothing left to expire, so no second rerun.
    assert server.expire(now=_T0 + timedelta(days=2)) is False


def test_server_theme_expire_is_a_noop_on_the_default():
    assert themes.ServerTheme().expire(now=_T0) is False


def test_server_theme_expire_resets_at_once_when_the_switcher_is_off(theme_config):
    """A deployment that switches the picker off while a theme is applied gets
    the default back on the next rerun, not after the rest of the TTL."""
    config, baseline = theme_config
    server = themes.ServerTheme()
    server.apply("brand", {"theme.primaryColor": "#123456"}, now=_T0)

    assert server.expire(now=_T0, enabled=False) is True
    assert server.active is None
    assert config.get_option("theme.primaryColor") == baseline["theme.primaryColor"]
    assert server.expire(now=_T0, enabled=False) is False


@pytest.mark.parametrize(
    "environ, expected",
    [
        ({}, True),
        ({themes.SWITCHER_ENV: ""}, True),
        ({themes.SWITCHER_ENV: "1"}, True),
        ({themes.SWITCHER_ENV: "yes"}, True),
        ({themes.SWITCHER_ENV: "0"}, False),
        ({themes.SWITCHER_ENV: "false"}, False),
        ({themes.SWITCHER_ENV: " OFF "}, False),
        ({themes.SWITCHER_ENV: "No"}, False),
    ],
)
def test_switcher_enabled_unless_the_deployment_switches_it_off(environ, expected):
    assert themes.switcher_enabled(environ) is expected


def test_switcher_variable_follows_the_repo_naming():
    # Same prefix as LISTVIEW_SKIP_NPM_BUILD, so both read as this project's.
    assert themes.SWITCHER_ENV == "LISTVIEW_DEMO_THEME_SWITCHER"


def test_server_theme_ttl_defaults_to_one_day():
    assert themes.THEME_TTL == timedelta(hours=24)
    assert themes.ServerTheme().ttl == themes.THEME_TTL
