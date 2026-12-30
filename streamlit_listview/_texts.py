from __future__ import annotations

from collections.abc import Mapping
from typing import Any, TypedDict, TypeVar


class ListviewTexts(TypedDict, total=False):
    """The texts of a listview that ``texts`` replaces; every key is optional.

    A missing key keeps the English text. A plain ``dict[str, str]`` works too.
    The class names the keys for editors and type checkers.
    """

    search_placeholder: str
    ungrouped_label: str
    no_options: str
    add_option: str
    remove_option: str
    select_all: str
    deselect_all: str
    whole_number_hint: str
    disabled_option_hint: str
    max_selections_hint: str


# The one place in a custom text that listview() fills in: the limit that
# max_selections sets.
_CAP = "{max_selections}"

# The only copy of the visible English texts. The frontend renders what
# listview() ships and holds none of its own.
ENGLISH_TEXTS: Mapping[str, str] = {
    "search_placeholder": "Search",
    "ungrouped_label": "Other",
    "no_options": "No options to select",
    "add_option": "Add option",
    "remove_option": "Remove (Delete key)",
    "select_all": "Select all",
    "deselect_all": "Deselect all",
    "whole_number_hint": "Enter a whole number",
    "disabled_option_hint": "That option is disabled",
    "max_selections_hint": (
        f"You can only select up to {_CAP} options. Remove an option first."
    ),
}

# English has a form of its own for a limit of one. A custom text has one form.
_ENGLISH_HINT_FOR_ONE = "You can only select up to 1 option. Remove an option first."

# The texts without a parameter of their own, shipped as data["texts"]. The
# other three ship under the names of their parameters.
PAYLOAD_KEYS: tuple[str, ...] = (
    "add_option",
    "remove_option",
    "select_all",
    "deselect_all",
    "whole_number_hint",
    "disabled_option_hint",
    "max_selections_hint",
)

_Texts = TypeVar("_Texts", bound=Mapping[str, object])


def validate_texts(texts: Any, name: str = "texts") -> None:
    """Reject anything but None or a mapping of known keys to non-blank texts.

    ``name`` is how the messages call the value: ``pick_texts`` checks each dict
    of its table and names the locale.
    """
    if texts is None:
        return
    if not isinstance(texts, Mapping):
        raise ValueError(f"{name} must be a dict or None, got {type(texts).__name__}.")
    # Before the keys: texts=TEXTS, a table of locales, would otherwise be
    # reported as the unknown key "de-DE".
    for key, value in texts.items():
        if isinstance(value, Mapping):
            raise ValueError(
                f"{name}[{key!r}] is a dict, so {name} looks like a table of "
                "locales. Pick one locale first: texts=pick_texts(table, locale)."
            )
    for key, value in texts.items():
        if key not in ENGLISH_TEXTS:
            raise ValueError(
                f"{name} has the unknown key {key!r}. The valid keys are "
                f"{', '.join(ENGLISH_TEXTS)}."
            )
        if not isinstance(value, str):
            raise ValueError(
                f"{name}[{key!r}] must be a str, got {type(value).__name__}."
            )
        # A blank text would leave the add field or the toggle without a name
        # for a screen reader.
        if not value.strip():
            raise ValueError(f"{name}[{key!r}] must not be empty.")


def resolve_text(
    texts: Mapping[str, Any] | None, key: str, passed: str | None = None
) -> str:
    """The text to show for ``key``: ``passed``, else ``texts``, else English.

    ``passed`` is the parameter that a text had before ``texts`` existed. An
    empty string is a passed value: ``search_placeholder=""`` empties the field.
    """
    if passed is not None:
        return passed
    text: str = (texts or {}).get(key, ENGLISH_TEXTS[key])
    return text


def payload_texts(
    texts: Mapping[str, Any] | None, max_selections: int | None
) -> dict[str, str]:
    """The texts that ship as ``data["texts"]``, with the limit filled in.

    ``str.replace``, not ``str.format``: any other brace of a custom text stays
    as written instead of raising.
    """
    shipped = {key: resolve_text(texts, key) for key in PAYLOAD_KEYS}
    if max_selections is None:
        return shipped  # no limit, so the hint never shows
    if max_selections == 1 and "max_selections_hint" not in (texts or {}):
        shipped["max_selections_hint"] = _ENGLISH_HINT_FOR_ONE
    # int(): the str() of an enum member with an int value is its name.
    shipped["max_selections_hint"] = shipped["max_selections_hint"].replace(
        _CAP, str(int(max_selections))
    )
    return shipped


def _normalize_locale(locale: str) -> str:
    """A locale in the spelling that ``pick_texts`` compares: ``de_DE`` -> ``de-de``."""
    return locale.replace("_", "-").lower()


def _keys_by_locale(texts: Any) -> dict[str, str]:
    """Check a table of locales; map each normalized locale to its key.

    The check covers every dict, not only the one that ``pick_texts`` returns. A
    developer with a German browser then sees the typo in the French texts.
    """
    if not isinstance(texts, Mapping):
        raise ValueError(
            "pick_texts: texts must be a dict keyed by locale, got "
            f"{type(texts).__name__}."
        )
    keys: dict[str, str] = {}
    for key, value in texts.items():
        if not isinstance(key, str) or not key:
            raise ValueError(
                f"pick_texts: a locale must be a non-empty str, got {key!r}."
            )
        if not isinstance(value, Mapping):
            raise ValueError(
                f"pick_texts: texts[{key!r}] must be a dict of texts, got "
                f"{type(value).__name__}."
            )
        validate_texts(value, f"texts[{key!r}]")
        normalized = _normalize_locale(key)
        if normalized in keys:
            raise ValueError(
                f"pick_texts: {keys[normalized]!r} and {key!r} name the same locale."
            )
        keys[normalized] = key
    return keys


def pick_texts(texts: Mapping[str, _Texts], locale: str | None) -> _Texts | None:
    """Return the texts of the locale that matches best, for ``listview(texts=...)``.

    The comparison ignores case and treats ``_`` as ``-``. The first match
    decides:

    1. The key that equals ``locale``.
    2. The key that equals ``locale`` without its last part, one part at a time:
       ``zh-Hant-TW``, ``zh-Hant``, ``zh``.
    3. The first key of the same language: ``de-AT`` finds ``de-DE``.

    Parameters
    ----------
    texts : dict of str to dict
        The texts of each language, keyed by locale, such as ``"de-DE"`` or
        ``"fr"``. Each value is a dict as ``listview(texts=...)`` takes it.

    locale : str or None
        The locale of the user, such as ``st.context.locale``.

    Returns
    -------
    dict or None
        The dict from ``texts``, not a copy. ``None`` if no key matches or
        ``locale`` is ``None``; ``listview()`` then shows the English texts. An
        empty dict comes back as it is. With ``{"en": {}}`` in the table, the
        result therefore tells a user who reads English from one whose language
        the table lacks.

    Raises
    ------
    ValueError
        If ``texts`` is not a dict of dicts keyed by locale; if two keys name
        the same locale; if ``locale`` is neither a ``str`` nor ``None``; or if
        any dict in ``texts`` holds an unknown key or an invalid text.

    Examples
    --------
    >>> import streamlit as st
    >>> from streamlit_listview import listview, pick_texts
    >>>
    >>> TEXTS = {
    ...     "de-DE": {"add_option": "Stadt hinzufügen"},
    ...     "fr-FR": {"add_option": "Ajouter une ville"},
    ... }
    >>>
    >>> city = listview(
    ...     "City",
    ...     ["Berlin", "Paris"],
    ...     accept_new_options=True,
    ...     texts=pick_texts(TEXTS, st.context.locale),
    ...     key="city",
    ... )
    """
    keys = _keys_by_locale(texts)
    if locale is None:
        return None
    if not isinstance(locale, str):
        raise ValueError(
            f"pick_texts: locale must be a str or None, got {type(locale).__name__}."
        )
    wanted = _normalize_locale(locale)
    language = wanted.split("-")[0]
    while wanted:
        if wanted in keys:
            return texts[keys[wanted]]
        wanted = wanted.rpartition("-")[0]
    for normalized, key in keys.items():
        if normalized.split("-")[0] == language:
            return texts[key]
    return None
