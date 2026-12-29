# e2e/test_uneven_rows.py
"""A scroll keeps its target in view in a list with rows of uneven height.

Regression: the browser sizes the rows out of view by the height of the first
row. A scroll brings some of them into view, and they take their real height a
frame later. The list scrolled once, so the rows that grew above the target
pushed it out of the frame: by up to 2,240 px after End, and by 2,000 px after
one ArrowUp in WebKit.

The browser renders no row of a list that does not show. The jump to `default`
then ran too early: in a tab that was not open it had no effect, and in Chromium
the rows of a list below the fold grew only when the user got there.
"""

from pathlib import Path

import pytest
from playwright.sync_api import Locator, Page, expect

# The harness e2e/conftest.py serves for this module.
APP_FILE = Path(__file__).with_name("app_uneven_rows.py")

LISTS = ["Flat", "Large groups", "Small groups"]

# Waits until the scroll, its repeats and the rows' real heights have settled.
_SETTLE_JS = """async () => {
    for (let frame = 0; frame < 20; frame += 1) {
        await new Promise(requestAnimationFrame);
    }
}"""

# How many px of the row lie outside the part of the frame that shows rows: from
# the bottom of the group's sticky header to the frame's bottom edge.
_HIDDEN_JS = """row => {
    const body = row.closest('.listview-body');
    const first = row.closest('.listview-group').firstElementChild;
    const header = first.classList.contains('listview-group-header')
        ? first.getBoundingClientRect().height
        : 0;
    const top = body.getBoundingClientRect().top + body.clientTop;
    const box = row.getBoundingClientRect();
    return Math.max(
        0, top + header - box.top, box.bottom - top - body.clientHeight
    );
}"""

# Scrolls the row to the middle of the frame, as a user would: the rows around
# it render, and the rows further up keep their assumed height.
_SCROLL_TO_JS = """async row => {
    const body = row.closest('.listview-body');
    for (let round = 0; round < 6; round += 1) {
        body.scrollTop += row.getBoundingClientRect().top
            - body.getBoundingClientRect().top - body.clientHeight / 2;
        for (let frame = 0; frame < 3; frame += 1) {
            await new Promise(requestAnimationFrame);
        }
    }
}"""


def _root(page: Page, name: str) -> Locator:
    keys = page.get_by_role("listbox", name=name, exact=True).or_(
        page.get_by_role("tree", name=name, exact=True)
    )
    return page.get_by_test_id("stListview").filter(has=keys)


def _hidden(page: Page, row: Locator) -> float:
    """How many px of the row lie outside the frame once the list rests."""
    page.evaluate(_SETTLE_JS)
    hidden = row.evaluate(_HIDDEN_JS)
    assert isinstance(hidden, int | float)
    return hidden


# ArrowUp starts at the last row while nothing has the focus.
@pytest.mark.parametrize("key", ["End", "ArrowUp"])
@pytest.mark.parametrize("name", LISTS)
def test_a_key_to_the_last_row_keeps_it_in_view(page: Page, name: str, key: str):
    root = _root(page, name)
    keys = root.locator(".listview-listbox")
    root.scroll_into_view_if_needed()
    # The listbox is taller than the window, and a plain focus() in WebKit
    # scrolls the page until the list's frame lies above the window.
    keys.evaluate("keys => keys.focus({ preventScroll: true })")
    page.keyboard.press(key)
    last = root.locator(".listview-item").last
    dom_id = last.get_attribute("id")
    assert dom_id is not None
    expect(keys).to_have_attribute("aria-activedescendant", dom_id)
    assert _hidden(page, last) <= 1


@pytest.mark.parametrize("name", ["Flat", "Large groups"])
def test_an_arrow_key_keeps_the_focus_in_view(page: Page, name: str):
    # Row 300 is the first of its render chunk. The step onto it, or the one
    # before, brings the chunk above into view.
    root = _root(page, name)
    keys = root.locator(".listview-listbox")
    start = root.get_by_test_id("stListviewOption-row-304")
    start.evaluate(_SCROLL_TO_JS)
    start.click()
    for number in range(303, 295, -1):
        keys.press("ArrowUp")
        expect(keys).to_have_attribute(
            "aria-activedescendant", f"listview-opt-row-{number}"
        )
        row = root.get_by_test_id(f"stListviewOption-row-{number}")
        assert _hidden(page, row) <= 1, f"row {number}"


def test_the_jump_to_a_default_keeps_it_in_view(page: Page):
    row = _root(page, "Default").get_by_test_id("stListviewOption-row-350")
    assert _hidden(page, row) <= 1


def test_the_jump_to_a_default_waits_for_its_tab(page: Page):
    page.evaluate(_SETTLE_JS)
    page.get_by_role("tab", name="Other").click()
    row = _root(page, "Default in a tab").get_by_test_id("stListviewOption-row-350")
    assert _hidden(page, row) <= 1


@pytest.mark.parametrize("step", [2000, 40])
def test_the_jump_to_a_default_waits_until_the_list_shows(page: Page, step: int):
    # The page moves in one leap, or in steps that show the list bit by bit.
    root = _root(page, "Default below the fold")
    page.evaluate(_SETTLE_JS)
    expect(root).not_to_be_in_viewport()
    page.mouse.move(5, 450)  # beside the lists, so that the wheel moves the page
    for _ in range(4000 // step):
        page.mouse.wheel(0, step)
        page.evaluate("() => new Promise(requestAnimationFrame)")
    expect(root).to_be_in_viewport(ratio=1)
    assert _hidden(page, root.get_by_test_id("stListviewOption-row-350")) <= 1


@pytest.mark.parametrize("name", LISTS)
def test_an_added_row_stays_in_view(page: Page, name: str):
    root = _root(page, name)
    field = root.get_by_test_id("stListviewNewOption")
    field.fill("Mango")
    field.press("Enter")
    row = root.get_by_test_id("stListviewOption-Mango")
    expect(row).to_have_attribute("aria-selected", "true")
    assert _hidden(page, row) <= 1
