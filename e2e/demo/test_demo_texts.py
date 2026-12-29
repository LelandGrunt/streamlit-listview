# e2e/demo/test_demo_texts.py
from playwright.sync_api import Page, expect


def test_the_language_control_replaces_the_texts_in_place(page: Page):
    """The texts are no part of the widget key, so a switch keeps the selection."""
    listview = page.get_by_test_id("stListview").first
    berlin = listview.get_by_test_id("stListviewOption-berlin")
    search = listview.get_by_test_id("stListviewSearch")
    add_field = listview.get_by_test_id("stListviewNewOption")
    code = page.get_by_test_id("stCode").filter(has_text='key="demo_listview"')

    berlin.click()
    expect(berlin).to_have_attribute("aria-selected", "true", timeout=10000)
    page.get_by_role("radio", name="Behavior", exact=True).click()
    page.get_by_text("Accept new options", exact=True).click()
    expect(add_field).to_have_attribute("placeholder", "Add option", timeout=10000)
    expect(search).to_have_attribute("placeholder", "Search")
    expect(code).not_to_contain_text("texts=")

    page.locator(
        '[data-testid="stSelectbox"]:has-text("Language of the texts")'
    ).locator('[role="combobox"]').click()
    page.get_by_test_id("stSelectboxVirtualDropdown").get_by_role(
        "option", name="Deutsch (de-DE)", exact=True
    ).click()

    expect(add_field).to_have_attribute(
        "placeholder", "Option hinzufügen", timeout=10000
    )
    expect(search).to_have_attribute("placeholder", "Suchen")
    expect(berlin).to_have_attribute("aria-selected", "true")
    expect(code).to_contain_text('"add_option": "Option hinzufügen"')
