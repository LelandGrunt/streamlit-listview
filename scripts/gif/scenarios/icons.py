"""Row icons: Material icons, emoji and an image, and rows without one (test only)."""

from pathlib import Path

from stage import Scenario, Stage

LOGO = Path(__file__).resolve().parents[3] / "assets" / "logo" / "listview-mark.svg"

# label -> what icon_func returns for it
ICONS = {
    "Orders": (":material/table:", "Table"),
    "Customers": (":material/table:", "Table"),
    "Revenue by month": (":material/visibility:", "View"),
    "Refresh prices": (":material/function:", "Function"),
    "Sales dashboard": (LOGO, "App"),
    "Reading list": "👓",
    "Release plan": "🚀",
    "Notes": None,
    "Archive": None,
}


def page(take: str) -> None:
    from streamlit_listview import listview  # inside page(): see hero.py

    listview(
        "Icons · `icon_func`",
        list(ICONS),
        icon_func=ICONS.get,
        default="Orders",
        width=560,
        key="gif_icons",
    )


def play(stage: Stage) -> None:
    stage.snap("idle", 700)
    stage.opt("Customers").hover()
    stage.snap("hover", 700)
    with stage.rerun():
        stage.opt("Sales dashboard").click()
    stage.snap("selected", 700)


SCENARIO = Scenario(
    name="icons",
    title="Row icons: Material icons, emoji, an image and rows without an icon",
    gallery=False,
    page=page,
    play=play,
)
