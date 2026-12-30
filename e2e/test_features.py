# e2e/test_features.py
from pathlib import Path
from typing import Any

import pytest
from playwright.sync_api import Locator, Page, expect

from e2e.conftest import echo, stext
from e2e.test_accessibility import _violations

# The harness e2e/conftest.py serves for this module.
APP_FILE = Path(__file__).with_name("app_features.py")

# Accessible names of the keyed listviews in app_features.py: each harness
# label names its listbox via aria-labelledby, so instances are selected by
# name and a listview added to the harness never shifts these.
_INSTANCE_NAME = {
    "search": "Search me",
    "pinned": "Pinned search",
    "collapsible": "Collapse me",
    "jump": "Jump",
    "newopt": "Add your own",
    "newopt_int": "Add a number",
    "selectall": "Bulk select",
    "sorted": "Sorted",
    "groupednew": "Grouped adds",
    "narrow_inflow": "Narrow in-flow",
    "narrow_pinned": "Narrow pinned",
    "narrow_selectall": "Narrow pinned with Select all",
    "wide_selectall": "Wide pinned with Select all",
    "german": "German texts",
    "long_word": "One long word",
    "toggle_alone": "Toggle alone",
    "long_flat": "Long texts",
    "long_tree": "Long texts in a tree",
    "long_empty": "Long and empty",
    "toggle_all": "Toggle all groups",
    "toggle_all_disabled": "Toggle all groups, disabled",
    "removable": "Remove adds",
}


def _list(page: Page, instance: str):
    """The instance's listbox, or its tree when its groups are collapsible."""
    name = _INSTANCE_NAME[instance]
    return page.get_by_role("listbox", name=name, exact=True).or_(
        page.get_by_role("tree", name=name, exact=True)
    )


def _root(page: Page, instance: str):
    """The instance's stListview root (the tests reach parts outside the
    listbox — search field, list body), found via its uniquely named list."""
    return page.get_by_test_id("stListview").filter(has=_list(page, instance))


def _header(root, group: str):
    """A group's clickable header."""
    return root.get_by_test_id("stListviewGroup").filter(has_text=group)


def test_search_filters_items(page: Page):
    root = _root(page, "search")
    root.get_by_test_id("stListviewSearch").fill("car")
    expect(root.get_by_text("Carrot")).to_be_visible()
    expect(root.get_by_text("Apple")).to_have_count(0)


def test_pinned_search_stays_visible_while_scrolling(page: Page):
    root = _root(page, "pinned")
    search = root.get_by_test_id("stListviewSearch")
    expect(search).to_be_visible()
    # scroll the body; the pinned field is outside the scroll frame, still visible
    root.locator(".listview-body").evaluate("el => el.scrollTo(0, el.scrollHeight)")
    expect(search).to_be_visible()


def test_pinned_header_seam_stays_a_divider_while_the_frame_lights(page: Page):
    # The pinned header and the scroll body are ONE control drawn as two boxes.
    # Focus paints that control's outline in the primary color — and the seam
    # between the boxes used to be the body's top border, so it lit up with the
    # outline: a primary line straight through the middle of the control. The
    # seam must keep its resting divider color, and it must be the only line
    # there: a body top border left in place would light up right under it.
    root = _root(page, "pinned")
    header, body = root.locator(".listview-header"), root.locator(".listview-body")
    rest = header.evaluate("el => getComputedStyle(el).borderTopColor")

    root.get_by_test_id("stListviewSearch").click()
    page.wait_for_timeout(300)  # the frame's border-color transition (0.15s)

    lit = header.evaluate(
        "el => { const s = getComputedStyle(el); return [s.borderTopColor, s.borderLeftColor]; }"
    )
    edges = body.evaluate(
        """el => { const s = getComputedStyle(el);
            return { left: s.borderLeftColor, bottom: s.borderBottomColor, topWidth: s.borderTopWidth }; }"""
    )
    seam = header.evaluate("el => getComputedStyle(el, '::after').backgroundColor")
    # the outline lit up around both boxes...
    assert lit[0] != rest and lit == [lit[0], lit[0]]
    assert edges["left"] == lit[0] and edges["bottom"] == lit[0]
    # ...while the seam kept the resting divider color, as the only line there
    assert seam == rest
    assert edges["topWidth"] == "0px"


def _search_layout(root) -> dict[str, Any]:
    """The boxes of the search field and the Select all toggle, measured once
    the stylesheet applies: before it arrives the field is no flex container,
    and an unstyled input fits a narrow frame, so a measurement taken then
    would pass even with a broken layout."""
    expect(root.locator(".listview-search")).to_have_css("display", "flex")
    return root.get_by_test_id("stListviewSearch").evaluate(
        """input => {
            const part = input.closest('.listview-header, .listview-body');
            const box = input.getBoundingClientRect();
            const style = getComputedStyle(input);
            const toggle = part.querySelector('.listview-select-all');
            const t = toggle && toggle.getBoundingClientRect();
            // the text itself: a word that does not break runs out of its
            // button, whose own box still fits the frame
            const text = document.createRange();
            text.selectNodeContents(toggle ? toggle.firstElementChild : input);
            const l = text.getBoundingClientRect();
            return {
                frame: part.getBoundingClientRect().right,
                part_height: part.getBoundingClientRect().height,
                input: {right: box.right, bottom: box.bottom},
                // the width the typed text gets: the box minus its border and
                // the room the padding keeps for the glyph and the clear
                // button. Not clientWidth: Firefox's leaves an input's padding
                // out, Chromium's keeps it in.
                text_room: box.width
                    - parseFloat(style.borderLeftWidth)
                    - parseFloat(style.borderRightWidth)
                    - parseFloat(style.paddingLeft)
                    - parseFloat(style.paddingRight),
                toggle: t && {left: t.left, top: t.top, right: t.right},
                label: t && {left: l.left, right: l.right},
            };
        }"""
    )


@pytest.mark.parametrize(
    ("instance", "has_toggle"),
    [
        ("narrow_inflow", False),
        ("narrow_pinned", False),
        ("narrow_selectall", True),
        ("german", True),
        ("long_word", True),
    ],
)
def test_the_search_field_fits_a_narrow_frame(
    page: Page, instance: str, has_toggle: bool
):
    # The harness puts each list in a container of 180 or 240 px. The narrower
    # one is below the search input's intrinsic width. The field and the Select all toggle must
    # shrink into the part of the frame that holds them, the pinned header or
    # the scroll body, and the field must keep room for text. A pinned field
    # once kept about 230 px and ran out past the frame's right border.
    layout = _search_layout(_root(page, instance))
    controls = [layout["input"]]
    if has_toggle:
        controls += [layout["toggle"], layout["label"]]
    assert all(c["right"] <= layout["frame"] for c in controls), layout
    assert layout["text_room"] >= 48, layout  # 3rem


@pytest.mark.parametrize(
    ("instance", "wrapped", "after_click"),
    [
        ("narrow_selectall", True, "Deselect all"),
        ("wide_selectall", False, "Deselect all"),
        ("german", True, "Auswahl aufheben"),
        ("long_word", True, "Listeneintragsgesamtauswahlaufhebung"),
    ],
)
def test_the_select_all_toggle_moves_below_a_narrow_search_field(
    page: Page, instance: str, wrapped: bool, after_click: str
):
    # Beside the toggle, a 180 px frame leaves the field no room for text, so
    # the toggle takes its own line below the field there; a 300 px frame keeps
    # both English labels on one line. German labels are longer, so 240 px is
    # too narrow for them. The toggle always has the size of its larger label:
    # the other label that a click brings must not move the toggle to another
    # line or change its height, or the list would shift under the pointer.
    root = _root(page, instance)
    toggle = root.get_by_test_id("stListviewSelectAllToggle")
    # Measure both layouts at one scroll position. Firefox rounds a box's
    # height by the box's place on the page, so the click that scrolled the
    # toggle into view changed part_height by 0.00002 px.
    toggle.scroll_into_view_if_needed()
    before = _search_layout(root)
    toggle.click()
    expect(toggle).to_have_text(after_click)
    after = _search_layout(root)

    assert after["part_height"] == before["part_height"], (before, after)
    assert after["toggle"] == before["toggle"], (before, after)
    for layout in (before, after):
        field, tog = layout["input"], layout["toggle"]
        below = tog["top"] >= field["bottom"]
        assert below == wrapped, layout
        # on one line the input ends where the toggle starts, never under it
        assert below or field["right"] <= tog["left"], layout
        assert tog["left"] <= layout["label"]["left"], layout
        assert layout["label"]["right"] <= tog["right"] <= layout["frame"], layout
        # On a line of its own the label ends flush with the field above it, so
        # the shorter label does not stand indented by the room kept for the
        # longer one.
        if wrapped:
            assert abs(layout["label"]["right"] - field["right"]) < 1, layout
        assert layout["text_room"] >= 48, layout  # 3rem


def test_a_click_on_a_toggle_without_a_search_field_moves_nothing(page: Page):
    # "Alles auswählen" fits one line of the 140 px frame and "Auswahl aufheben"
    # needs two, so the header must hold two lines from the start.
    root = _root(page, "toggle_alone")
    toggle = root.get_by_test_id("stListviewSelectAllToggle")
    toggle.scroll_into_view_if_needed()
    toggle.hover()

    def measure() -> dict[str, Any]:
        page.wait_for_timeout(200)
        return toggle.evaluate(
            """toggle => {
                const box = (e) => {
                    const {left, top, right, bottom} = e.getBoundingClientRect();
                    return {left, top, right, bottom};
                };
                const text = document.createRange();
                text.selectNodeContents(toggle.firstElementChild);
                const tinted = [toggle, ...toggle.children].filter(
                    (e) => getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)');
                return {
                    header: box(toggle.closest('.listview-header')),
                    toggle: box(toggle),
                    label: box(text),
                    tints: tinted.map(box),
                };
            }"""
        )

    before = measure()
    toggle.click()
    expect(toggle).to_have_text("Auswahl aufheben")
    after = measure()
    assert after["header"] == before["header"], (before, after)
    assert after["toggle"] == before["toggle"], (before, after)
    for layout in (before, after):
        box, label = layout["toggle"], layout["label"]
        assert label["right"] <= box["right"] <= layout["header"]["right"], layout
        middle = (box["top"] + box["bottom"]) / 2
        assert abs((label["top"] + label["bottom"]) / 2 - middle) < 1, layout
        assert len(layout["tints"]) == 1, layout
    # The room for the other label is no part of the look: the hover tint ends
    # 0.5rem past the one-line label. A label that wraps fills the frame.
    assert abs(before["tints"][0]["right"] - before["label"]["right"] - 8) < 1, before


@pytest.mark.parametrize(
    ("instance", "part"),
    [
        ("long_flat", ".listview-group-header__name"),
        ("long_flat", ".listview-new-option__hint"),
        ("long_tree", ".listview-group-header__name"),
        ("long_empty", ".listview-placeholder"),
    ],
)
def test_a_word_wider_than_the_frame_stays_inside(page: Page, instance: str, part: str):
    # A German compound has no space to break at. It ran out of the frame, or
    # made the body scroll sideways.
    root = _root(page, instance)
    if part == ".listview-new-option__hint":
        field = root.get_by_test_id("stListviewNewOption")
        field.fill("Stone")
        field.press("Enter")
    text = root.locator(part).filter(has_text="Listeneintrag")
    expect(text).to_have_text("Listeneintragsgesamtauswahlaufhebung")
    layout = text.evaluate(
        """part => {
            const root = part.closest('[data-testid="stListview"]');
            const body = root.querySelector('.listview-body');
            const text = document.createRange();
            text.selectNodeContents(part);
            return {
                frame: body.getBoundingClientRect().right,
                text: text.getBoundingClientRect().right,
                body: [body.scrollWidth, body.clientWidth],
            };
        }"""
    )
    assert layout["text"] <= layout["frame"], layout
    assert layout["body"][0] <= layout["body"][1], layout


def test_a_listview_shows_the_texts_it_is_given(page: Page):
    root = _root(page, "german")
    toggle = root.get_by_test_id("stListviewSelectAllToggle")
    field = root.get_by_test_id("stListviewNewOption")
    hint = root.get_by_test_id("stListviewNewOptionHint")
    expect(root.get_by_test_id("stListviewSearch")).to_have_attribute(
        "placeholder", "Suchen"
    )
    expect(toggle).to_have_accessible_name("Alles auswählen")
    expect(field).to_have_accessible_name("Option hinzufügen")
    field.fill("abc")
    field.press("Enter")
    expect(hint).to_have_text("Nur ganze Zahlen eingeben")
    toggle.click()
    expect(echo(page, "german")).to_contain_text("german_echo=[1, 2]")
    field.fill("42")
    field.press("Enter")
    expect(hint).to_have_text("Höchstens 2 auswählbar. Zuerst eine Option abwählen.")
    # Away from the toggle: its hover tint lowers the contrast of the label.
    page.mouse.move(0, 0)
    page.wait_for_timeout(300)  # the frame's colors transition for 0.15 s
    # axe-core rates only what the viewport shows. The one finding is the grey of
    # the hint, which is st.caption's: 3.88:1 on white, in every language.
    hint.scroll_into_view_if_needed()
    findings = [(v["rule"], v["target"]) for v in _violations(page, root)]
    assert [rule for rule, _ in findings] == ["color-contrast"], findings
    assert findings[0][1].endswith(f"#{hint.get_attribute('id')} > span"), findings


def test_collapsible_group_toggles(page: Page):
    root = _root(page, "collapsible")
    # Fish starts collapsed (collapsed_groups=["Fish"]) -> its items hidden
    expect(root.get_by_text("Salmon")).to_have_count(0)
    # expand it
    _header(root, "Fish").click()
    expect(root.get_by_text("Salmon")).to_be_visible()
    # collapse Fruit; its treeitem carries the state
    _header(root, "Fruit").click()
    expect(root.get_by_text("Apple")).to_have_count(0)
    expect(root.get_by_role("treeitem", name="Fruit")).to_have_attribute(
        "aria-expanded", "false"
    )


def test_the_keyboard_opens_and_closes_a_group(page: Page):
    # Collapsible groups make the list a tree: the headers are nodes of the
    # arrow-key order, ArrowLeft closes a group, ArrowRight opens it and steps
    # into its rows. The tree is one Tab stop; no header is a button.
    root = _root(page, "collapsible")
    tree = _list(page, "collapsible")
    expect(tree.get_by_role("button")).to_have_count(0)
    tree.focus()
    page.keyboard.press("ArrowDown")
    fruit = root.get_by_role("treeitem", name="Fruit")
    expect(tree).to_have_attribute(
        "aria-activedescendant", fruit.get_attribute("id") or ""
    )
    page.keyboard.press("ArrowLeft")
    expect(fruit).to_have_attribute("aria-expanded", "false")
    expect(root.get_by_text("Apple")).to_have_count(0)
    page.keyboard.press("ArrowRight")
    expect(fruit).to_have_attribute("aria-expanded", "true")
    page.keyboard.press("ArrowRight")
    expect(tree).to_have_attribute("aria-activedescendant", "listview-opt-apple")
    page.keyboard.press("Enter")
    expect(root.get_by_test_id("stListviewOption-apple")).to_have_attribute(
        "aria-selected", "true"
    )
    # Fish starts closed: Enter on its header opens it
    page.keyboard.press("End")
    expect(root.get_by_role("treeitem", name="Fish")).to_have_attribute(
        "aria-expanded", "false"
    )
    page.keyboard.press("Enter")
    expect(root.get_by_text("Salmon")).to_be_visible()


# Scrolls the list so that the clicked header stands where the test wants it.
# Rows that come into view take their real height a frame later, so it scrolls
# again until the place is right.
_PLACE_HEADER_JS = """async (header, place) => {
    const body = header.closest('.listview-body');
    const block = header.closest('.listview-group');
    for (let frame = 0; frame < 10; frame += 1) {
        if (place === 'stuck') {
            body.scrollTop +=
                block.getBoundingClientRect().top - body.getBoundingClientRect().top + 60;
        } else if (place === 'end') {
            body.scrollTop = body.scrollHeight;
        }
        await new Promise(requestAnimationFrame);
    }
}"""

# The list holds the clicked header in place for seven animation frames
# (HOLD_FRAMES in useScrollToId.ts); ten let it finish.
_SETTLE_JS = """async () => {
    for (let frame = 0; frame < 10; frame += 1) {
        await new Promise(requestAnimationFrame);
    }
}"""

# Notes what each click hits before the listview handles it: a row, or a header
# by its group's name.
_LOG_HITS_JS = """() => {
    window.hits = [];
    window.addEventListener('click', event => {
        const target = event.composedPath()[0];
        const header = target.closest('.listview-group-header');
        window.hits.push(
            header
                ? header.querySelector('.listview-group-header__name').textContent
                : target.closest('.listview-item') ? 'row' : target.className
        );
    }, true);
}"""


def _top(header: Locator) -> float:
    box = header.bounding_box()
    assert box is not None
    return box["y"]


def _double_click(page: Page, header: Locator) -> None:
    """A double-click with the mouse. Both clicks go to the point where the
    header stood, wherever the first click moves it, as a user's do.

    The rows settle before the second click. While they still move, its press and
    its release can hit two rows, and the browser then sends the click to the
    listbox that holds both."""
    box = header.bounding_box()
    assert box is not None
    page.mouse.move(box["x"] + 60, box["y"] + box["height"] / 2)
    for count in (1, 2):
        page.mouse.down(click_count=count)
        page.mouse.up(click_count=count)
        page.evaluate(_SETTLE_JS)


def _marked_text(header: Locator) -> str:
    marked = header.evaluate(
        """header => {
            const root = header.getRootNode();
            return String(root.getSelection ? root.getSelection() : getSelection());
        }"""
    )
    assert isinstance(marked, str)
    return marked


@pytest.mark.parametrize(
    ("group", "place", "second_hit"),
    [
        ("Group 01", "top", "Group 01"),
        ("Group 03", "stuck", "Group 04"),
        ("Group 12", "end", "row"),
    ],
)
def test_a_double_click_on_a_header_toggles_all_groups(
    page: Page, group: str, place: str, second_hit: str
):
    # The first click closes the group, which can bring another header or a row
    # under the pointer. Neither may take the second click.
    root = _root(page, "toggle_all")
    header = _header(root, group)
    closed = root.locator('[aria-level="1"][aria-expanded="false"]')
    opened = root.locator('[aria-level="1"][aria-expanded="true"]')
    root.scroll_into_view_if_needed()
    expect(opened).to_have_count(12)
    header.evaluate(_PLACE_HEADER_JS, place)
    page.evaluate(_LOG_HITS_JS)

    before = _top(header)
    _double_click(page, header)
    assert page.evaluate("window.hits") == [group, second_hit]
    expect(closed).to_have_count(12)
    expect(header).to_be_in_viewport()
    if place != "end":  # there the closed list is too short to hold the place
        assert _top(header) == pytest.approx(before, abs=2)

    before = _top(header)
    _double_click(page, header)
    expect(opened).to_have_count(12)
    assert _top(header) == pytest.approx(before, abs=2)

    expect(echo(page, "toggle_all")).to_have_text("toggle_all_echo=[]")
    assert _marked_text(header) == ""


def test_four_fast_clicks_on_a_header_close_and_open_all_groups(page: Page):
    # The browser counts them 1 to 4. Its default for the third press marks the
    # whole line.
    root = _root(page, "toggle_all")
    header = _header(root, "Group 01")
    root.scroll_into_view_if_needed()
    page.evaluate(_SETTLE_JS)
    box = header.bounding_box()
    assert box is not None
    page.mouse.move(box["x"] + 60, box["y"] + box["height"] / 2)
    for count in range(1, 5):
        page.mouse.down(click_count=count)
        page.mouse.up(click_count=count)
        page.evaluate(_SETTLE_JS)
        if count == 2:
            closed = root.locator('[aria-level="1"][aria-expanded="false"]')
            expect(closed).to_have_count(12)
    expect(root.locator('[aria-level="1"][aria-expanded="true"]')).to_have_count(12)
    assert _marked_text(header) == ""


@pytest.mark.parametrize("node", ["header", "row"])
def test_shift_and_an_arrow_key_toggle_all_groups(page: Page, node: str):
    # Five groups open above the focus. Their rows take their real height only
    # when they come into view, which must not push the focus out of the frame.
    root = _root(page, "toggle_all")
    tree = root.get_by_role("tree")
    tree.focus()
    tree.press("Shift+ArrowLeft")
    expect(root.locator('[aria-level="1"][aria-expanded="false"]')).to_have_count(12)
    for _ in range(6):
        tree.press("ArrowDown")
    if node == "row":
        tree.press("ArrowRight")  # opens the group
        tree.press("ArrowRight")  # steps to its first row
    page.evaluate(_SETTLE_JS)

    tree.press("Shift+ArrowRight")
    page.evaluate(_SETTLE_JS)
    expect(root.locator('[aria-level="1"][aria-expanded="true"]')).to_have_count(12)
    focused = (
        _header(root, "Group 06")
        if node == "header"
        else root.get_by_test_id("stListviewOption-6-0")
    )
    expect(tree).to_have_attribute(
        "aria-activedescendant",
        "listview-grp-Group 06" if node == "header" else "listview-opt-6-0",
    )
    frame = root.locator(".listview-body").bounding_box()
    box = focused.bounding_box()
    assert frame is not None and box is not None
    assert box["y"] >= frame["y"] - 1
    assert box["y"] + box["height"] <= frame["y"] + frame["height"] + 1


def test_a_disabled_list_keeps_its_groups(page: Page):
    # The stylesheet stops the clicks, so only a browser can tell.
    root = _root(page, "toggle_all_disabled")
    tree = root.get_by_role("tree")
    groups = root.locator('[aria-level="1"]')

    def expanded() -> list[str | None]:
        page.evaluate(_SETTLE_JS)
        return [group.get_attribute("aria-expanded") for group in groups.all()]

    root.scroll_into_view_if_needed()
    assert expanded() == ["true", "false"]
    for name in ("Fruit", "Veg"):
        box = _header(root, name).bounding_box()
        assert box is not None
        page.mouse.move(box["x"] + 60, box["y"] + box["height"] / 2)
        # Checked after each click: two clicks that each toggle the group would
        # leave it as it was.
        for count in (1, 2):
            page.mouse.down(click_count=count)
            page.mouse.up(click_count=count)
            assert expanded() == ["true", "false"]
    # Out of the Tab order, but a script can still focus the list.
    tree.focus()
    expect(tree).to_be_focused()
    for key in ("Shift+ArrowLeft", "Shift+ArrowRight"):
        page.keyboard.press(key)
        assert expanded() == ["true", "false"]


def test_search_overrides_collapse(page: Page):
    root = _root(page, "collapsible")
    # Salmon is in the collapsed Fish group; searching for it reveals the item
    # even though the group is collapsed.
    root.get_by_test_id("stListviewSearch").fill("salmon")
    expect(root.get_by_text("Salmon")).to_be_visible()


def test_jump_scrolls_default_into_view(page: Page):
    root = _root(page, "jump")
    # "tuna" is the last item in a short (140px) list, so reaching it proves the
    # jump scrolled. It scrolls THE LIST BODY ONLY (container-relative scrollTop
    # math) — Element.scrollIntoView would also scroll every scrollable ancestor
    # and yank the host page away from whatever the user was reading — so the
    # proof is a non-zero body scrollTop plus the row lying inside the body's
    # frame, NOT to_be_in_viewport(): this listview is the 4th of 7 on the page
    # and stays below the fold. Polled, because the jump runs in a rAF after the
    # first commit; the tolerance absorbs subpixel row heights.
    body = root.locator(".listview-body")
    page.wait_for_function(
        """(body) => {
            const row = body.querySelector('[data-testid="stListviewOption-tuna"]');
            if (!row) return false;
            const frame = body.getBoundingClientRect();
            const box = row.getBoundingClientRect();
            return (
                body.scrollTop > 0 &&
                box.top >= frame.top - 1 &&
                box.bottom <= frame.bottom + 1
            );
        }""",
        arg=body.element_handle(),
    )


def test_accept_new_options_adds_and_selects(page: Page):
    root = _root(page, "newopt")
    inp = root.get_by_test_id("stListviewNewOption")
    inp.fill("Mango")
    inp.press("Enter")
    expect(root.get_by_text("Mango")).to_be_visible()
    # Dict options: the new entry comes back as a dict, like every other option.
    expect(echo(page, "newopt")).to_contain_text("{'id': 'Mango', 'label': 'Mango'}")


def test_accept_new_options_with_int_options_returns_an_int(page: Page):
    root = _root(page, "newopt_int")
    inp = root.get_by_test_id("stListviewNewOption")
    inp.fill("42")
    inp.press("Enter")
    expect(root.get_by_test_id("stListviewOption-42")).to_have_attribute(
        "aria-selected", "true"
    )
    # An int, like every other option — not the string "42".
    expect(echo(page, "newopt_int")).to_contain_text("newopt_int_echo=[42]")


def test_accept_new_options_with_int_options_refuses_text_with_a_hint(page: Page):
    root = _root(page, "newopt_int")
    inp = root.get_by_test_id("stListviewNewOption")
    inp.fill("abc")
    inp.press("Enter")
    expect(root.get_by_test_id("stListviewNewOptionHint")).to_have_text(
        "Enter a whole number"
    )
    expect(inp).to_have_value("abc")
    expect(inp).to_have_attribute("aria-invalid", "true")
    expect(echo(page, "newopt_int")).to_contain_text("newopt_int_echo=[]")
    # The hint sits in the footer below the 100 px scroll frame, so it shows
    # without the frame having to scroll.
    expect(
        root.locator(".listview-footer").get_by_test_id("stListviewNewOptionHint")
    ).to_be_visible()
    assert root.locator(".listview-body").evaluate("el => el.scrollTop") == 0


def test_select_all_selects_all_visible_and_flips_label(page: Page):
    root = _root(page, "selectall")
    toggle = root.get_by_test_id("stListviewSelectAllToggle")
    expect(toggle).to_have_text("Select all")
    toggle.click()
    # every matching row becomes selected
    expect(root.get_by_test_id("stListviewOption-apple")).to_have_attribute(
        "aria-selected", "true"
    )
    expect(root.get_by_test_id("stListviewOption-banana")).to_have_attribute(
        "aria-selected", "true"
    )
    # label flips to Deselect all
    expect(toggle).to_have_text("Deselect all")
    # committed once: the echoed selection now lists the ids ...
    expect(echo(page, "selectall")).to_contain_text("'apple'")
    expect(echo(page, "selectall")).to_contain_text("'banana'")
    # ... and exactly one rerun fired for the single click (spec §10).
    expect(stext(page, "selectall_runs")).to_have_text("selectall_runs=1")


def test_select_all_with_search_scopes_to_matches(page: Page):
    root = _root(page, "selectall")
    search = root.get_by_test_id("stListviewSearch")
    search.fill("Apple")  # filters to only id apple
    root.get_by_test_id("stListviewSelectAllToggle").click()
    # the echo carries apple only (the single visible match)
    expect(echo(page, "selectall")).to_contain_text("'apple'")
    expect(echo(page, "selectall")).not_to_contain_text("'banana'")
    # clear search: previously out-of-scope rows are revealed and still unselected
    search.fill("")
    expect(root.get_by_test_id("stListviewOption-banana")).to_have_attribute(
        "aria-selected", "false"
    )


def test_deselect_all_preserves_out_of_view_selection(page: Page):
    root = _root(page, "selectall")
    # select everything first
    toggle = root.get_by_test_id("stListviewSelectAllToggle")
    toggle.click()
    expect(toggle).to_have_text("Deselect all")
    # filter to a single match, then Deselect all only that match
    search = root.get_by_test_id("stListviewSearch")
    search.fill("Apple")
    root.get_by_test_id("stListviewSelectAllToggle").click()
    # the out-of-view id (banana) is preserved in the echoed selection
    expect(echo(page, "selectall")).to_contain_text("'banana'")


def test_sort_orders_groups_and_items(page: Page):
    root = _root(page, "sorted")
    rows = root.locator("[data-testid^='stListviewOption-']")
    # OPTIONS groups Fruit/Vegetable/Fish with out-of-order items; sort="both"
    # ascending => groups Fish, Fruit, Vegetable; items sorted within each.
    expected = [
        "Salmon",
        "Tuna",
        "Apple",
        "Banana",
        "Cherry",
        "Carrot",
        "Onion",
        "Potato",
    ]
    expect(rows).to_have_count(len(expected))
    for i, label in enumerate(expected):
        expect(rows.nth(i)).to_contain_text(label)


def test_rows_without_a_group_render_last_under_their_own_header(page: Page):
    root = _root(page, "groupednew")
    headers = root.get_by_test_id("stListviewGroup")
    expect(headers).to_have_count(4)
    expect(headers.nth(3)).to_contain_text("Other")
    rows = root.locator("[data-testid^='stListviewOption-']")
    expect(rows.last).to_contain_text("Misc")
    expect(
        root.get_by_role("group", name="Other").get_by_test_id("stListviewOption-misc")
    ).to_have_count(1)


def test_the_add_field_stays_in_place_while_the_list_scrolls(page: Page):
    root = _root(page, "groupednew")
    field = root.get_by_test_id("stListviewNewOption")
    expect(
        root.locator(".listview-footer").get_by_test_id("stListviewNewOption")
    ).to_have_count(1)
    expect(
        root.locator(".listview-body").get_by_test_id("stListviewNewOption")
    ).to_have_count(0)
    before = field.bounding_box()
    body = root.locator(".listview-body")
    body.evaluate("el => el.scrollTo(0, el.scrollHeight)")
    # the frame overflows, so the list really did scroll
    assert body.evaluate("el => el.scrollTop") > 0
    # scrolling the list moves the rows, not the field
    assert field.bounding_box() == before


def test_an_added_entry_scrolls_into_view_under_other(page: Page):
    root = _root(page, "groupednew")
    body = root.locator(".listview-body")
    body.evaluate("el => el.scrollTo(0, 0)")
    inp = root.get_by_test_id("stListviewNewOption")
    inp.fill("Mango")
    inp.press("Enter")
    # Polled: the scroll runs in a frame after the commit that renders the row.
    page.wait_for_function(
        """(body) => {
            const row = body.querySelector('[data-testid="stListviewOption-Mango"]');
            if (!row) return false;
            const frame = body.getBoundingClientRect();
            const box = row.getBoundingClientRect();
            return (
                body.scrollTop > 0 &&
                box.top >= frame.top - 1 &&
                box.bottom <= frame.bottom + 1
            );
        }""",
        arg=body.element_handle(),
    )
    expect(
        root.get_by_role("group", name="Other").get_by_test_id("stListviewOption-Mango")
    ).to_have_count(1)


def test_footer_seam_stays_a_divider_while_the_frame_lights(page: Page):
    # The footer mirrors the pinned header: focus paints the control's outline
    # in the primary color, and the seam between body and footer keeps its
    # resting color as the only line there.
    root = _root(page, "groupednew")
    footer, body = root.locator(".listview-footer"), root.locator(".listview-body")
    rest = footer.evaluate("el => getComputedStyle(el).borderBottomColor")

    root.get_by_test_id("stListviewNewOption").click()
    page.wait_for_timeout(300)  # the frame's border-color transition (0.15s)

    lit = footer.evaluate(
        "el => { const s = getComputedStyle(el); return [s.borderBottomColor, s.borderLeftColor]; }"
    )
    edges = body.evaluate(
        """el => { const s = getComputedStyle(el);
            return { left: s.borderLeftColor, top: s.borderTopColor, bottomWidth: s.borderBottomWidth }; }"""
    )
    seam = footer.evaluate("el => getComputedStyle(el, '::before').backgroundColor")
    assert lit[0] != rest and lit == [lit[0], lit[0]]
    assert edges["left"] == lit[0] and edges["top"] == lit[0]
    assert seam == rest
    assert edges["bottomWidth"] == "0px"


def _option(root: Locator, id_: str) -> Locator:
    return root.get_by_test_id(f"stListviewOption-{id_}")


def _x(root: Locator, id_: str) -> Locator:
    """The × of an added entry."""
    return root.get_by_test_id(f"stListviewRemoveOption-{id_}")


def _expect_in_frame(part: Locator) -> None:
    """Waits until the list has scrolled `part` into its frame."""
    part.page.wait_for_function(
        """el => {
            const frame = el.closest(".listview-body").getBoundingClientRect();
            const box = el.getBoundingClientRect();
            return box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1;
        }""",
        arg=part.element_handle(),
    )


def _add_entry(root: Locator, text: str) -> Locator:
    """Types a new entry; returns its row, selected and scrolled into view."""
    field = root.get_by_test_id("stListviewNewOption")
    # WebKit does not scroll the page to a field that takes the focus, and rows
    # off the screen have an estimated height.
    field.scroll_into_view_if_needed()
    field.fill(text)
    field.press("Enter")
    row = _option(root, text)
    expect(row).to_have_attribute("aria-selected", "true")
    _expect_in_frame(row)
    return row


def test_the_x_removes_an_added_entry(page: Page):
    root = _root(page, "removable")
    row = _add_entry(root, "Manog")
    expect(stext(page, "removable_runs")).to_have_text("removable_runs=1")
    _x(root, "Manog").click()
    expect(row).to_have_count(0)
    # The removal deselects the entry: one rerun, and listview() returns no trace.
    expect(echo(page, "removable")).to_have_text("removable_echo=[]")
    expect(stext(page, "removable_runs")).to_have_text("removable_runs=2")


def test_a_double_click_on_the_x_removes_one_entry(page: Page):
    # At the end of its scroll range the list shrinks from above, so the row
    # above comes under the pointer before the second click.
    root = _root(page, "removable")
    kept = _add_entry(root, "Manog")
    row = _add_entry(root, "Pear")
    root.locator(".listview-body").evaluate("el => el.scrollTo(0, el.scrollHeight)")
    _x(root, "Pear").dblclick()
    expect(row).to_have_count(0)
    expect(echo(page, "removable")).to_have_text(
        "removable_echo=[{'id': 'Manog', 'label': 'Manog'}]"
    )
    expect(kept).to_have_attribute("aria-selected", "true")


@pytest.mark.parametrize("key", ["Delete", "Backspace"])
def test_a_key_removes_an_added_entry(page: Page, key: str):
    root = _root(page, "removable")
    runs = stext(page, "removable_runs")
    # One step per rerun: Streamlit joins the changes of steps that overlap one.
    above = _add_entry(root, "Manog")
    expect(runs).to_have_text("removable_runs=1")
    row = _add_entry(root, "Pear")
    expect(runs).to_have_text("removable_runs=2")
    row.click()  # focuses the row and deselects it
    expect(runs).to_have_text("removable_runs=3")
    page.keyboard.down(key)
    page.keyboard.down(key)  # a held key repeats
    page.keyboard.up(key)
    expect(row).to_have_count(0)
    expect(_list(page, "removable")).to_have_attribute(
        "aria-activedescendant", "listview-opt-Manog"
    )
    _expect_in_frame(above)
    # The removed entry was not selected, so the app does not run again.
    page.wait_for_timeout(300)
    expect(runs).to_have_text("removable_runs=3")
    expect(above).to_have_attribute("aria-selected", "true")


def test_the_x_shows_without_a_hover_and_adds_no_height(page: Page):
    root = _root(page, "removable")
    row = _add_entry(root, "Manog")
    page.mouse.move(0, 0)
    expect(_x(root, "Manog")).to_be_visible()
    _expect_in_frame(_x(root, "Manog"))
    height = "el => el.getBoundingClientRect().height"
    assert row.evaluate(height) == pytest.approx(
        _option(root, "tuna").evaluate(height), abs=0.5
    )


def test_a_long_added_entry_breaks_beside_the_x(page: Page):
    root = _root(page, "removable")
    row = _add_entry(root, "Donaudampfschiff" * 20)
    boxes = row.evaluate(
        """el => {
            const box = (part) => el.querySelector(part).getBoundingClientRect();
            const body = el.closest(".listview-body");
            return {
                labelEnd: box(".listview-item__label").right,
                iconStart: box(".listview-item__remove svg").left,
                overflow: body.scrollWidth - body.clientWidth,
            };
        }"""
    )
    assert boxes["labelEnd"] <= boxes["iconStart"]
    assert boxes["overflow"] == 0


@pytest.mark.parametrize("instance", ["removable", "newopt"])  # a tree, a listbox
def test_a_listview_with_an_added_entry_is_accessible(page: Page, instance: str):
    root = _root(page, instance)
    _add_entry(root, "Manog")
    page.wait_for_timeout(300)  # the color transitions of the rows and the frame
    assert _violations(page, root) == []


def test_a_press_on_the_x_that_slides_off_does_nothing(page: Page):
    # Press, slide off, release: the usual way to take a press back. The browser
    # sends the click to the row, which is around both places.
    root = _root(page, "removable")
    row = _add_entry(root, "Manog")
    expect(stext(page, "removable_runs")).to_have_text("removable_runs=1")
    _x(root, "Manog").hover()
    page.mouse.down()
    row.locator(".listview-item__label").hover()
    page.mouse.up()
    page.wait_for_timeout(300)
    expect(row).to_have_attribute("aria-selected", "true")
    expect(stext(page, "removable_runs")).to_have_text("removable_runs=1")
