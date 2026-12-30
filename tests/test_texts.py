import enum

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


class Cap(int, enum.Enum):
    TWO = 2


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
            + "Pick one locale first: texts=pick_texts(table, locale).",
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
        ({"max_selections_hint": "Max. {max_selections}"}, Cap.TWO, "Max. 2"),
    ],
)
def test_the_cap_hint_names_the_number(texts, cap, hint):
    assert payload_texts(texts, cap)["max_selections_hint"] == hint


def test_the_payload_always_holds_the_seven_texts():
    texts = payload_texts(DE, None)
    assert tuple(texts) == PAYLOAD_KEYS
    assert len(texts) == 7
    assert texts["add_option"] == "Neu"
    assert texts["remove_option"] == "Remove (Delete key)"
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
