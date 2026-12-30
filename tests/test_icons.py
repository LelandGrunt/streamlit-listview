"""Unit tests for _icons: what icon_func may return, and what ships for it."""

import base64
import enum
from pathlib import Path

import pandas as pd
import pytest

from streamlit_listview._icons import add_icons, icon_source
from streamlit_listview._options import normalize_options

NAN = float("nan")
SVG_NAMESPACE = b'xmlns="http://www.w3.org/2000/svg"'
SVG = b"<svg " + SVG_NAMESPACE + b' viewBox="0 0 1 1"/>'


class Icon(str, enum.Enum):
    TABLE = ":material/table:"


def run(options, icon_func):
    """The items and the icons for ``options``, normalized as listview() does."""
    items, originals = normalize_options(options, None)
    return items, add_icons(items, originals.values(), icon_func)


def write(folder, name, data):
    path = folder / name
    path.write_bytes(data)
    return path


def shipped(path):
    """The media type and the bytes that ship for the image file ``path``."""
    _, icons = run(["a"], lambda _: path)
    [icon] = icons.values()
    assert icon["kind"] == "image"
    head, _, body = icon["value"].partition(";base64,")
    return head, base64.b64decode(body, validate=True)


# --- The kinds of icon ---------------------------------------------------------


@pytest.mark.parametrize(
    ("returned", "kind", "value"),
    [
        (":material/table:", "material", "table"),
        (Icon.TABLE, "material", "table"),
        ("👓", "text", "👓"),
        ("°C", "text", "°C"),
        ("https://example.com/a.svg", "image", "https://example.com/a.svg"),
        ("http://example.com/logo", "image", "http://example.com/logo"),
        ("HTTP://example.com/ü.png", "image", "HTTP://example.com/ü.png"),
        ("data:image/png;base64,AA==", "image", "data:image/png;base64,AA=="),
    ],
)
def test_each_kind_of_icon(returned, kind, value):
    items, icons = run(["a"], lambda _: returned)
    assert list(icons.values()) == [{"kind": kind, "value": value}]
    assert items == [{"id": "a", "label": "a", "icon": next(iter(icons))}]


@pytest.mark.parametrize(
    "returned",
    [None, "", NAN, pd.NA, (None, "Table"), ("", "Table"), (NAN, NAN), (pd.NA, pd.NA)],
)
def test_no_icon(returned):
    items, icons = run(["a"], lambda _: returned)
    assert (items, icons) == ([{"id": "a", "label": "a"}], {})


@pytest.mark.parametrize("text", [None, "", NAN, pd.NA])
def test_an_icon_without_a_text(text):
    items, _ = run(["a"], lambda _: ("👓", text))
    assert "icon" in items[0]
    assert "icon_text" not in items[0]


def test_a_null_cell_of_a_nullable_column_shows_no_icon():
    # itertuples() hands out pd.NA there, while to_dict("records") gives None.
    column = pd.array(["👓", None], dtype="string")
    rows = list(pd.DataFrame({"icon": column}).itertuples())
    items, _ = run([0, 1], lambda i: rows[i].icon)
    assert ["icon" in item for item in items] == [True, False]


def test_a_str_enum_member_as_the_text_counts_as_its_value():
    class Kind(str, enum.Enum):
        VIEW = "View"

    items, _ = run(["a"], lambda _: ("👓", Kind.VIEW))
    assert type(items[0]["icon_text"]) is str
    assert items[0]["icon_text"] == "View"


def test_rows_with_one_icon_and_different_texts_share_it():
    items, icons = run(["a", "b"], lambda o: ("👓", o.upper()))
    assert len(icons) == 1
    assert [item["icon_text"] for item in items] == ["A", "B"]


def test_the_key_comes_from_the_icon_not_from_its_place():
    _, icons = run(["👓", "→"], lambda o: o)
    _, swapped = run(["→", "👓"], lambda o: o)
    assert icons == swapped
    assert list(icons) == list(swapped)[::-1]


def test_the_function_gets_each_option_as_passed():
    options = ["a", 1, {"id": "c", "label": "C", "type": "View"}]
    seen = []
    run(options, seen.append)
    assert len(seen) == 3
    assert all(a is b for a, b in zip(seen, options, strict=True))


def test_without_icon_func_nothing_changes():
    assert run(["a"], None) == ([{"id": "a", "label": "a"}], {})


@pytest.mark.parametrize(
    "icon", [":material/table:", "👓", "https://example.com/a.svg"]
)
def test_icon_source_gives_back_the_string(icon):
    _, icons = run(["a"], lambda _: icon)
    assert [icon_source(entry) for entry in icons.values()] == [icon]


# --- Image files ---------------------------------------------------------------


@pytest.mark.parametrize(
    ("name", "media_type"),
    [
        ("logo.svg", "data:image/svg+xml"),
        ("logo.png", "data:image/png"),
        ("logo.PNG", "data:image/png"),
        ("logo.jpg", "data:image/jpeg"),
        ("logo.jpeg", "data:image/jpeg"),
        ("logo.gif", "data:image/gif"),
        ("logo.webp", "data:image/webp"),
        ("logo.ico", "data:image/x-icon"),
    ],
)
def test_a_path_ships_the_file(tmp_path, name, media_type):
    assert shipped(write(tmp_path, name, SVG)) == (media_type, SVG)


@pytest.mark.parametrize(
    "svg",
    [
        b'<svg viewBox="0 0 1 1"/>',
        b'<?xml version="1.0"?><svg xmlns:xlink="http://www.w3.org/1999/xlink"/>',
    ],
)
def test_an_svg_without_xmlns_gets_it(tmp_path, svg):
    _, data = shipped(write(tmp_path, "logo.svg", svg))
    assert data == svg.replace(b"<svg", b"<svg " + SVG_NAMESPACE)


def test_a_relative_path_starts_at_the_working_directory(tmp_path, monkeypatch):
    write(tmp_path, "logo.svg", SVG)
    monkeypatch.chdir(tmp_path)
    assert shipped(Path("logo.svg")) == ("data:image/svg+xml", SVG)


def test_a_file_is_read_once_per_run(tmp_path, monkeypatch):
    path = write(tmp_path, "logo.svg", SVG)
    reads = []
    read_bytes = Path.read_bytes

    def counting(self):
        reads.append(self)
        return read_bytes(self)

    monkeypatch.setattr(Path, "read_bytes", counting)
    run(["a", "b", "c"], lambda _: Path(path))
    assert reads == [path]


# --- Errors --------------------------------------------------------------------


@pytest.mark.parametrize(
    ("returned", "message"),
    [
        ("table", "':material/"),
        (":apple:", "':material/"),
        (":material/table:\n", "':material/"),
        ("<svg/>", "':material/"),
        ("data:text/html,x", "':material/"),
        ("logo.svg", r"Path\('logo\.svg'\)"),
        ("löwe.SVG", r"Path\('löwe\.SVG'\)"),
        ("C#.svg", r"Path\('C#\.svg'\)"),
        ("löwe.svg ", r"Path\('löwe\.svg'\)"),
        ("löwe.svg?v=1", r"Path\('löwe\.svg'\)"),
        (" https://example.com/a.png", "':material/"),
        (" https://example.com/löwe", "':material/"),
        ("ftp://example.com/a.png", "':material/"),
        (5, "int"),
        (True, "bool"),
        (["👓", "Report"], "list"),
        (("👓",), "two values"),
        (("👓", 5), "int"),
        ((None, 5), "int"),
        (Path("missing.svg"), r"missing\.svg"),
        (Path("notes.txt"), r"\.txt"),
        (Path("a\0.svg"), "null"),
    ],
)
def test_an_invalid_icon_names_the_option(tmp_path, monkeypatch, returned, message):
    monkeypatch.chdir(tmp_path)
    write(tmp_path, "logo.svg", SVG)  # a string must not find it
    with pytest.raises(ValueError, match=message) as raised:
        run([{"id": "orders"}], lambda _: returned)
    assert "{'id': 'orders'}" in str(raised.value)


def test_a_failing_icon_func_names_the_option():
    with pytest.raises(ValueError, match="icon_func failed for option 'a': 'x'"):
        run(["a"], lambda _: {}["x"])
