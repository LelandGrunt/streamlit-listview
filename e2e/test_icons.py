# e2e/test_icons.py
"""The icon of a row, measured where a stylesheet, a font and an accessibility
tree exist: it adds no height, the labels line up, and a screen reader gets its
text. test_icons_dark.py re-collects the module under the dark theme."""

import io
from pathlib import Path

import pytest
from PIL import Image
from playwright.sync_api import FloatRect, Locator, Page, expect

from e2e.conftest import echo
from e2e.test_accessibility import _assert_accessible

APP_FILE = Path(__file__).with_name("app_icons.py")

IDS = ("orders", "view", "app", "long", "notes", "Mango")
WITH_ICON = ("orders", "view", "app", "long")


def _box(locator: Locator) -> FloatRect:
    box = locator.bounding_box()
    assert box is not None
    return box


def _middle(box: FloatRect) -> float:
    return box["y"] + box["height"] / 2


def _row(root: Locator, item_id: str) -> Locator:
    return root.get_by_test_id(f"stListviewOption-{item_id}")


def _icon(root: Locator, item_id: str) -> Locator:
    return root.get_by_test_id(f"stListviewOptionIcon-{item_id}")


def _label_left(root: Locator, item_id: str) -> float:
    return _box(_row(root, item_id).locator(".listview-item__label"))["x"]


def _with_mango(root: Locator) -> Locator:
    """`root` with a sixth row, an entry that the user added."""
    field = root.get_by_test_id("stListviewNewOption")
    field.fill("Mango")
    field.press("Enter")
    expect(_row(root, "Mango")).to_be_visible()
    return root


@pytest.fixture
def with_icons(page: Page) -> Locator:
    return page.get_by_test_id("stListview").nth(0)


@pytest.fixture
def without_icons(page: Page) -> Locator:
    return page.get_by_test_id("stListview").nth(1)


def test_a_row_with_an_icon_is_as_high_as_one_without(
    with_icons: Locator, without_icons: Locator
):
    _with_mango(with_icons)
    _with_mango(without_icons)
    # `long` has less room beside an icon, so its label may wrap once more.
    for item_id in IDS:
        if item_id != "long":
            assert _box(_row(with_icons, item_id))["height"] == pytest.approx(
                _box(_row(without_icons, item_id))["height"], abs=0.5
            ), item_id


def test_the_labels_line_up(with_icons: Locator, without_icons: Locator):
    _with_mango(with_icons)
    left = _label_left(with_icons, "orders")
    for item_id in IDS:
        assert _label_left(with_icons, item_id) == pytest.approx(left, abs=0.5), item_id
    for item_id in WITH_ICON:
        icon = _box(_icon(with_icons, item_id))
        assert icon["x"] + icon["width"] < left, item_id
    # A list without icons keeps no room for one: the row's own 0.75rem.
    row = _box(_row(without_icons, "orders"))
    assert _label_left(without_icons, "orders") - row["x"] == pytest.approx(12, abs=1)


def test_the_icons_are_drawn(page: Page, with_icons: Locator):
    # The font draws a name it knows as one glyph of 1em, else as its letters.
    page.evaluate("document.fonts.ready")
    material = _icon(with_icons, "orders")
    expect(material).to_have_js_property(
        "scrollWidth", material.evaluate("(element) => element.clientWidth")
    )
    picture = Image.open(io.BytesIO(_icon(with_icons, "app").screenshot()))
    colors = picture.convert("RGB").getcolors(maxcolors=1 << 16)
    assert colors is not None
    assert len(colors) > 1


def test_a_wide_emoji_stays_centered(with_icons: Locator):
    # Segoe UI Emoji draws 👓 wider than the box, which cuts off what stands out.
    offset = _icon(with_icons, "view").evaluate(
        """(element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          const text = range.getBoundingClientRect();
          const box = element.getBoundingClientRect();
          return (text.left + text.right - box.left - box.right) / 2;
        }"""
    )
    assert offset == pytest.approx(0, abs=0.5)


def test_a_screen_reader_gets_the_text(with_icons: Locator):
    for item_id, name in (
        ("orders", "Table Orders"),
        ("view", "View OrdersView"),
        ("app", "App Sales app"),
        # No text: the name of the Material icon must not show up.
        ("long", "A label that is longer than one line of this list"),
        ("notes", "Notes"),
    ):
        expect(_row(with_icons, item_id)).to_have_accessible_name(name)


def test_a_click_on_an_icon_selects_its_row(page: Page, with_icons: Locator):
    _icon(with_icons, "app").click()
    expect(echo(page, "with_icons")).to_have_text(
        "with_icons_echo=[{'id': 'app', 'label': 'Sales app'}]"
    )


def test_a_long_label_wraps_beside_its_icon(with_icons: Locator):
    row = _box(_row(with_icons, "long"))
    icon = _box(_icon(with_icons, "long"))
    assert row["height"] > 1.5 * _box(_row(with_icons, "orders"))["height"]
    assert _label_left(with_icons, "long") > icon["x"] + icon["width"]
    assert _middle(icon) == pytest.approx(_middle(row), abs=1)


def test_icons_are_accessible(page: Page, with_icons: Locator):
    _assert_accessible(page, _with_mango(with_icons))
