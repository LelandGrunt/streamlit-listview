"""Read and set a listview in a test that runs an app through Streamlit's AppTest.

``AppTest`` shows a listview as a generic element without ``set_value()``.
``get_listview(at, key)`` finds a keyed listview after ``at.run()`` and returns a
``ListviewElement``, which reads the listview's options and its selection from
the latest run of ``at``.

The helper uses public Streamlit API only. It reaches keyed listviews only,
because it works through ``at.session_state[key]``. A selection it sets fires no
``on_change``, unlike ``set_value()`` on Streamlit's own widgets, and it adds no
new entries, even with ``accept_new_options``. It needs Streamlit 1.66: before
that, a selection written to ``at.session_state`` lasts one run only.
"""

from __future__ import annotations

import json
import re
import reprlib
from collections.abc import Iterable
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any, Literal, TypedDict, cast

import streamlit

from . import _COMPONENT_NAME
from ._icons import icon_source
from ._options import _id_key, _validate_id

_MIN_STREAMLIT = (1, 66)


def _streamlit_version(version: str) -> tuple[int, ...]:
    """Major and minor of a Streamlit version, a dev release included."""
    return tuple(int(number) for number in re.findall(r"\d+", version)[:2])


# The guard runs before the streamlit.testing imports below: Streamlit before
# 1.63 has no AppTestError, and its ImportError would not name the minimum.
if _streamlit_version(streamlit.__version__) < _MIN_STREAMLIT:
    raise ImportError(
        "streamlit_listview.testing needs Streamlit 1.66 or later; found "
        f"{streamlit.__version__}."
    )

from streamlit.testing.v1 import AppTestError

if TYPE_CHECKING:
    from streamlit.testing.v1 import AppTest
    from streamlit.testing.v1.element_tree import UnknownElement


class _Payload(TypedDict):
    """The keys of the data a listview ships that the helper reads."""

    label: str
    disabled: bool
    selection_mode: Literal["single", "multi"]
    max_selections: int | None
    accept_new_options: bool
    items: list[dict[str, Any]]
    icons: dict[str, dict[str, str]]


@dataclass(frozen=True)
class Option:
    """One option of a listview, as the listview ships it to the browser.

    ``icon`` is the string that ``icon_func`` returned; for a ``Path`` it is the
    ``data:`` string of the image file. ``icon_text`` is the icon's text.
    """

    id: str | int
    label: str
    group: str | None
    disabled: bool
    icon: str | None = None
    icon_text: str | None = None


class ListviewElement:
    """A keyed listview in an AppTest.

    Every attribute reads the latest run of the AppTest, so an element stays
    current across ``run()`` calls. When the latest run rendered no listview
    with this key, an attribute raises ``KeyError``, as ``get_listview`` does.
    """

    def __init__(self, at: AppTest, element: UnknownElement) -> None:
        self._at = at
        # get_listview passes keyed elements only.
        self.key: str = cast("str", element.key)

    def _payload(self) -> _Payload:
        """The data the latest run shipped to the browser for this listview."""
        return cast("_Payload", json.loads(_find(self._at, self.key).proto.json))

    @property
    def label(self) -> str:
        """The label, as Markdown source."""
        return self._payload()["label"]

    @property
    def disabled(self) -> bool:
        """True when the whole listview is disabled."""
        return self._payload()["disabled"]

    @property
    def selection_mode(self) -> Literal["single", "multi"]:
        """``"single"`` or ``"multi"``."""
        return self._payload()["selection_mode"]

    @property
    def max_selections(self) -> int | None:
        """The most ids a multi selection may hold, or None."""
        return self._payload()["max_selections"]

    @property
    def accept_new_options(self) -> bool:
        """True when a browser user may add entries."""
        return self._payload()["accept_new_options"]

    @property
    def options(self) -> list[Option]:
        """The options in the payload's order, as ``sort`` ordered them."""
        return _options_of(self._payload())

    @property
    def selection(self) -> list[Any]:
        """The ids stored in ``at.session_state[key]``.

        The value ``listview()`` returns can differ: it maps the stored ids to
        the options and corrects them against the current parameters.
        """
        _find(self._at, self.key)
        return list(self._at.session_state[self.key]["selection"])

    def set_selection(
        self,
        ids: str
        | int
        | list[str]
        | list[int]
        | list[str | int]
        | tuple[str | int, ...]
        | None,
    ) -> ListviewElement:
        """Store a selection that a browser user could make, for the next run.

        ``ids`` is one id, a list or a tuple of ids, or ``None`` to clear the
        selection. Each id is written in its option's own spelling. Raises
        ``AppTestError`` for a selection no browser user can make, and
        ``ValueError`` for an id that is not a ``str`` or an ``int``. Call
        ``run()`` next; the stored selection fires no ``on_change``.
        """
        payload = self._payload()
        if payload["disabled"]:
            raise AppTestError(
                f"Cannot change the disabled listview {self.key!r}: a browser "
                "user cannot interact with it."
            )
        chosen = self._options_for(_as_ids(ids), payload)
        self._check_count(len(chosen), payload)
        self._at.session_state[self.key] = {
            "selection": [option.id for option in chosen]
        }
        return self

    def run(self, *, timeout: float | None = None) -> AppTest:
        """Run the app again, as ``at.run()`` does, and return the AppTest."""
        return self._at.run(timeout=timeout)

    def _options_for(self, ids: list[Any], payload: _Payload) -> list[Option]:
        """The option of each id, or AppTestError for an id no user can pick.

        Ids match options by ``_id_key``, the row identity of the frontend. A
        disabled option may stay when the stored selection holds it: the
        browser locks such a row instead of dropping it.
        """
        by_key = {_id_key(option.id): option for option in _options_of(payload)}
        held = {_id_key(item_id) for item_id in self.selection}
        chosen: list[Option] = []
        for item_id in ids:
            if isinstance(item_id, dict):
                raise ValueError(_option_hint(item_id))
            _validate_id(item_id, kind="selected")
            option = by_key.get(_id_key(item_id))
            if option is None:
                raise AppTestError(self._unknown(item_id, payload))
            if option in chosen:
                raise AppTestError(
                    f"Listview {self.key!r} got the option {item_id!r} twice."
                )
            if option.disabled and _id_key(option.id) not in held:
                raise AppTestError(
                    f"Cannot select the disabled option {item_id!r} in listview "
                    f"{self.key!r}: a browser user cannot pick it."
                )
            chosen.append(option)
        return chosen

    def _unknown(self, item_id: Any, payload: _Payload) -> str:
        """The message for an id that names no option."""
        message = f"Listview {self.key!r} has no option {item_id!r}."
        if payload["accept_new_options"]:
            message += (
                " set_selection adds no new entries, even with accept_new_options."
            )
        return message

    def _check_count(self, count: int, payload: _Payload) -> None:
        """Raise AppTestError when the mode allows fewer ids than ``count``."""
        if payload["selection_mode"] == "single" and count > 1:
            raise AppTestError(
                f"Listview {self.key!r} has selection_mode='single' and takes one "
                f"id, got {count}."
            )
        maximum = payload["max_selections"]
        if maximum is not None and count > maximum:
            raise AppTestError(
                f"Listview {self.key!r} allows max_selections={maximum} ids, "
                f"got {count}."
            )


def _options_of(payload: _Payload) -> list[Option]:
    """The payload's items as Options."""
    sources = {key: icon_source(icon) for key, icon in payload["icons"].items()}
    return [
        Option(
            id=item["id"],
            label=item["label"],
            group=item.get("group"),
            disabled=item.get("disabled", False),
            icon=sources.get(item.get("icon")),
            icon_text=item.get("icon_text"),
        )
        for item in payload["items"]
    ]


def _as_ids(ids: Any) -> list[Any]:
    """``ids`` as a list: ``None`` is empty, a list or a tuple is its items.

    A dict or another container raises ValueError with the fix, because the
    id gate would only say that it is not a str or an int.
    """
    if ids is None:
        return []
    if isinstance(ids, (list, tuple)):
        return list(ids)
    if isinstance(ids, dict):
        raise ValueError(_option_hint(ids))
    if isinstance(ids, Iterable) and not isinstance(ids, str):
        raise ValueError(
            "set_selection takes one id, a list or a tuple of ids, or None, not "
            f"a {type(ids).__name__}. Pass list(...), in the order the user "
            "picks the ids."
        )
    return [ids]


def _option_hint(option: dict[Any, Any]) -> str:
    """The message for an option dict passed where an id belongs."""
    return (
        f"set_selection takes ids, not options: got {reprlib.repr(option)}. "
        "Pass the option's id, its 'id' value, not the dict listview() returns."
    )


def _find(at: AppTest, key: str) -> UnknownElement:
    """The listview element with ``key`` in the latest run, or KeyError."""
    # The component name identifies a listview, whatever element class AppTest
    # gives a Components V2 element.
    listviews = [
        cast("UnknownElement", element)
        for element in at.get("bidi_component")
        if getattr(getattr(element, "proto", None), "component_name", None)
        == _COMPONENT_NAME
    ]
    for element in listviews:
        if element.key == key:
            return element
    keys = sorted(element.key for element in listviews if element.key is not None)
    message = f"No listview with key {key!r}; the keyed listviews are {keys}."
    if at.exception:
        raised = "; ".join(str(exception.value) for exception in at.exception)
        message += f" The last run raised: {raised}"
    elif not _has_run(at):
        message += " Call at.run() before get_listview()."
    raise KeyError(message)


def _has_run(at: AppTest) -> bool:
    """True once ``at`` has run: before that, its tree has no main block."""
    try:
        return at.main is not None
    except KeyError:
        return False


def get_listview(at: AppTest, key: str) -> ListviewElement:
    """The listview with ``key`` in the latest run of ``at``.

    Raises ``KeyError`` when the latest run rendered no listview with that key.
    """
    return ListviewElement(at, _find(at, key))
