# e2e/app_uneven_rows.py
"""Harness for the scrolls in lists with rows of uneven height
(e2e/test_uneven_rows.py).

The first row has a short label and the later ones wrap. The browser takes the
height of the rows out of view from the first row, so it assumes less than they
need until they come into view.
"""

import streamlit as st

from streamlit_listview import listview

LONG = "A long label " * 12


def rows(groups: int, size: int, grouped: bool = True) -> list[dict[str, str]]:
    return [
        {
            "id": f"row-{group * size + row}",
            "label": LONG if row else "Short",
            **({"group": f"Group {group + 1:02}"} if grouped else {}),
        }
        for group in range(groups)
        for row in range(size)
    ]


st.title("streamlit-listview e2e uneven-rows app")

# First on the page, so the list shows when it mounts.
listview(
    "Default",
    rows(12, 40),
    default="row-350",
    height=300,
    key="default",
)
listview(
    "Flat",
    rows(1, 400, grouped=False),
    selection_mode="multi",
    accept_new_options=True,
    height=300,
    key="flat",
)
listview(
    "Large groups",
    rows(12, 40),
    selection_mode="multi",
    collapsible_groups=True,
    accept_new_options=True,
    height=300,
    key="large",
)
listview(
    "Small groups",
    rows(12, 4),
    selection_mode="multi",
    collapsible_groups=True,
    accept_new_options=True,
    height=300,
    key="small",
)
# Neither of these lists shows when it mounts, so the browser renders no row.
_, other_tab = st.tabs(["Open", "Other"])
with other_tab:
    listview(
        "Default in a tab",
        rows(12, 40),
        default="row-350",
        height=300,
        key="default_tab",
    )
listview(
    "Default below the fold",
    rows(12, 40),
    default="row-350",
    height=300,
    key="default_below",
)
