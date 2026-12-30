"""The icons in front of the labels: from what ``icon_func`` returns to the payload.

The payload carries each distinct icon once, under a key, and each item names its
icon by that key. ``add_icons`` builds both. It alone decides how the browser
draws an icon (its ``kind``), so the rule exists in one language only.
"""

import base64
import hashlib
import re
from collections.abc import Callable, Iterable
from pathlib import Path
from typing import Any

from ._options import _is_usable_label

# Matched with fullmatch, never ^...$, because $ also matches before a trailing
# newline.
_MATERIAL_ICON = re.compile(r":material/([A-Za-z0-9_-]+):")

_ADDRESS_PREFIXES = ("http://", "https://", "data:image/")

# A fixed table, not the mimetypes module: on Windows that reads the registry,
# where .svg can be missing or remapped.
_MEDIA_TYPES = {
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
}

# The name of an image file, alone or in front of an address's query or fragment.
_IMAGE_NAME = re.compile(
    rf"(.*(?:{'|'.join(map(re.escape, _MEDIA_TYPES))}))(?:[?#].*)?",
    re.IGNORECASE | re.DOTALL,
)

_SVG_NAMESPACE = b"http://www.w3.org/2000/svg"

_VALID_ICONS = (
    "an icon is ':material/<name>:', an emoji, an 'https://…' address, a "
    "'data:image/…' string, a pathlib.Path to an image file, or None"
)


def add_icons(
    items: list[dict[str, Any]],
    options: Iterable[Any],
    icon_func: Callable[[Any], Any] | None,
) -> dict[str, dict[str, str]]:
    """Give each item the key of its icon, and return the icons by key.

    ``options`` are the options the ``items`` were built from, in the same order.
    An item gets ``icon`` and, when the icon has a text, ``icon_text``; an item
    without an icon gets neither.
    """
    icons: dict[str, dict[str, str]] = {}
    if icon_func is None:
        return icons
    # The key of each icon already seen, so a run reads each file once.
    keys: dict[str | Path, str] = {}
    for item, option in zip(items, options, strict=True):
        try:
            returned = icon_func(option)
        except Exception as exc:
            raise ValueError(f"icon_func failed for option {option!r}: {exc}") from exc
        try:
            source, text = _split(returned)
            if source is None:
                continue
            if source not in keys:
                icon = _icon_for(source)
                keys[source] = _key_for(icon)
                icons[keys[source]] = icon
        except (OSError, ValueError) as exc:
            raise ValueError(
                f"icon_func returned an invalid icon for option {option!r}: {exc}"
            ) from exc
        item["icon"] = keys[source]
        if text is not None:
            item["icon_text"] = text
    return icons


def icon_source(icon: dict[str, str]) -> str:
    """The string that stands for an icon of the payload in ``icon_func``."""
    if icon["kind"] == "material":
        return f":material/{icon['value']}:"
    return icon["value"]


def _split(returned: Any) -> tuple[str | Path | None, str | None]:
    """The icon and its text, each ``None`` when ``icon_func`` left it out."""
    source, text = returned, None
    if isinstance(returned, tuple):
        if len(returned) != 2:
            raise ValueError(
                "a tuple must hold two values, the icon and its text, "
                f"not {len(returned)}: {returned!r}"
            )
        source, text = returned
    source = None if _is_null(source) else source
    text = None if _is_null(text) else text
    if not isinstance(source, (str, Path, type(None))):
        raise ValueError(f"{_VALID_ICONS}, not a {type(source).__name__}: {source!r}")
    if not isinstance(text, (str, type(None))):
        raise ValueError(
            f"the text of an icon is a str or None, not a {type(text).__name__}: "
            f"{text!r}"
        )
    # str.__str__: a member of a class(str, Enum) counts as its value.
    if isinstance(source, str):
        source = str.__str__(source)
    return source or None, str.__str__(text) if text else None


def _is_null(value: Any) -> bool:
    """True for ``None``, NaN and ``pd.NA``, the NULL cells of a DataFrame.

    ``to_dict("records")`` gives ``None`` or NaN, as for a label. ``itertuples()``
    and ``iterrows()`` give ``pd.NA`` for a nullable column. The name of its type
    tells it, so this package imports no pandas.
    """
    type_name: str = type(value).__name__
    return not _is_usable_label(value) or type_name == "NAType"


def _icon_for(source: str | Path) -> dict[str, str]:
    """The payload's icon for a non-empty string or a path."""
    if isinstance(source, Path):
        return {"kind": "image", "value": _data_uri(source)}
    material = _MATERIAL_ICON.fullmatch(source)
    if material:
        return {"kind": "material", "value": material[1]}
    if source.lower().startswith(_ADDRESS_PREFIXES):
        return {"kind": "image", "value": source}
    # An address the browser would not load, such as "ftp://…", or one with a
    # space in front. It is no file name, so the hint about Path would mislead.
    is_address = "://" in source
    # A string never reads a file. It often comes from the app's data, which
    # could then read the server's files, or name a share on another machine.
    image_name = _IMAGE_NAME.fullmatch(source.strip())
    if image_name and not is_address:
        raise ValueError(
            f"a str never reads a file, got {source!r}. For an image file, return "
            f"Path({image_name[1]!r})"
        )
    if is_address or source.isascii():
        raise ValueError(f"{_VALID_ICONS}, not {source!r}")
    return {"kind": "text", "value": source}


def _data_uri(path: Path) -> str:
    media_type = _MEDIA_TYPES.get(path.suffix.lower())
    if media_type is None:
        raise ValueError(
            f"an image file ends in {', '.join(_MEDIA_TYPES)}, not {str(path)!r}"
        )
    data = path.read_bytes()
    # A browser draws no SVG image without its namespace.
    if media_type == "image/svg+xml" and _SVG_NAMESPACE not in data:
        data = data.replace(b"<svg", b'<svg xmlns="' + _SVG_NAMESPACE + b'"', 1)
    return f"data:{media_type};base64,{base64.b64encode(data).decode('ascii')}"


def _key_for(icon: dict[str, str]) -> str:
    """A short hash of the icon's content.

    Never a number for its place. When a click changes one icon, the others would
    get new numbers, and the frontend would render every row again.
    """
    content = f"{icon['kind']}\0{icon['value']}".encode("utf-8", "surrogatepass")
    return hashlib.sha256(content).hexdigest()[:16]
