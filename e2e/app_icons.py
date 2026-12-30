# e2e/app_icons.py
"""Harness for the row icons (e2e/test_icons.py): two keyed lists with the same
options, one with ``icon_func`` and one without."""

from pathlib import Path

import streamlit as st

from streamlit_listview import listview

LOGO = Path(__file__).parents[1] / "assets" / "logo" / "listview-mark.svg"

ICONS = {
    "orders": (":material/table:", "Table"),
    "view": ("👓", "View"),
    "app": (LOGO, "App"),
    "long": ":material/description:",
}
OPTIONS = [
    {"id": "orders", "label": "Orders"},
    {"id": "view", "label": "OrdersView"},
    {"id": "app", "label": "Sales app"},
    {"id": "long", "label": "A label that is longer than one line of this list"},
    {"id": "notes", "label": "Notes"},
]

st.title("streamlit-listview e2e icons app")

for name, icon_func in (
    ("with_icons", lambda option: ICONS.get(option["id"])),
    ("without_icons", None),
):
    value = listview(
        name,
        OPTIONS,
        selection_mode="multi",
        icon_func=icon_func,
        accept_new_options=True,
        width=260,
        height=320,
        key=name,
    )
    st.text(f"{name}_echo={value!r}")
