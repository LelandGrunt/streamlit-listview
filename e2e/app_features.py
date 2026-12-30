# e2e/app_features.py
import streamlit as st

from streamlit_listview import listview

# Enough items that the jump target sits below the fold in a short list.
OPTIONS = [
    {"id": "apple", "label": "Apple", "group": "Fruit"},
    {"id": "banana", "label": "Banana", "group": "Fruit"},
    {"id": "cherry", "label": "Cherry", "group": "Fruit"},
    {"id": "carrot", "label": "Carrot", "group": "Vegetable"},
    {"id": "potato", "label": "Potato", "group": "Vegetable"},
    {"id": "onion", "label": "Onion", "group": "Vegetable"},
    {"id": "salmon", "label": "Salmon", "group": "Fish"},
    {"id": "tuna", "label": "Tuna", "group": "Fish"},
]

GERMAN = {
    "search_placeholder": "Suchen",
    "ungrouped_label": "Sonstige",
    "no_options": "Keine Optionen verfügbar",
    "add_option": "Option hinzufügen",
    "remove_option": "Entfernen (Entf-Taste)",
    "select_all": "Alles auswählen",
    "deselect_all": "Auswahl aufheben",
    "whole_number_hint": "Nur ganze Zahlen eingeben",
    "disabled_option_hint": "Diese Option steht nicht zur Wahl",
    "max_selections_hint": (
        "Höchstens {max_selections} auswählbar. Zuerst eine Option abwählen."
    ),
}

st.title("streamlit-listview e2e features app")

st.subheader("Search")
searched = listview(
    "Search me",
    OPTIONS,
    selection_mode="single",
    enable_search=True,
    height=200,
    key="search",
)
st.text(f"search_echo={searched!r}")

st.subheader("Pinned search")
pinned = listview(
    "Pinned search",
    OPTIONS,
    selection_mode="single",
    enable_search=True,
    pin_search=True,
    height=160,
    key="pinned",
)
st.text(f"pinned_echo={pinned!r}")

st.subheader("Collapsible")
collapsed = listview(
    "Collapse me",
    OPTIONS,
    selection_mode="multi",
    enable_search=True,
    collapsible_groups=True,
    collapsed_groups=["Fish"],
    height=240,
    key="collapsible",
)
st.text(f"collapsible_echo={collapsed!r}")

st.subheader("Jump to default")
jumped = listview(
    "Jump",
    OPTIONS,
    selection_mode="single",
    default="tuna",
    height=140,
    key="jump",
)
st.text(f"jump_echo={jumped!r}")

st.subheader("Accept new options")
created = listview(
    "Add your own",
    OPTIONS,
    selection_mode="multi",
    accept_new_options=True,
    height=200,
    key="newopt",
)
st.text(f"newopt_echo={created!r}")

st.subheader("Accept new options (int)")
# height=100 (the minimum) makes the frame overflow; the refusal hint shows in
# the footer below it all the same.
created_int = listview(
    "Add a number",
    [1, 2, 3],
    selection_mode="multi",
    accept_new_options=True,
    height=100,
    key="newopt_int",
)
st.text(f"newopt_int_echo={created_int!r}")

st.subheader("Select all")
if "selectall_runs" not in st.session_state:
    st.session_state.selectall_runs = 0


def _selectall_changed():
    st.session_state.selectall_runs += 1


selectall = listview(
    "Bulk select",
    OPTIONS,
    selection_mode="multi",
    select_all=True,
    enable_search=True,
    height=200,
    on_change=_selectall_changed,
    key="selectall",
)
st.text(f"selectall_echo={selectall!r}")
st.text(f"selectall_runs={st.session_state.selectall_runs}")

st.subheader("Sort")
sorted_ = listview(
    "Sorted",
    OPTIONS,
    selection_mode="single",
    sort="both",
    height=240,
    key="sorted",
)
st.text(f"sorted_echo={sorted_!r}")

st.subheader("Groups and new options")
# Only the first option has no group, and adding is on: the options without a
# group render last under the "Other" header, and the add field sits in a footer
# below the scroll frame. 160 px makes the frame overflow, so an added entry
# starts out of view.
grouped_new = listview(
    "Grouped adds",
    [{"id": "misc", "label": "Misc"}, *OPTIONS],
    selection_mode="multi",
    accept_new_options=True,
    height=160,
    key="groupednew",
)
st.text(f"groupednew_echo={grouped_new!r}")

st.subheader("Narrow frame")
# 180 px is narrower than the search field's minimum width without the fix:
# the input's intrinsic width of about 20 characters makes the field about
# 230 px wide. Each search field below must shrink to fit its frame instead,
# and the Select all toggle must take its own line below the field.
with st.container(width=180):
    listview(
        "Narrow in-flow",
        OPTIONS,
        selection_mode="single",
        enable_search=True,
        height=120,
        key="narrow_inflow",
    )
    listview(
        "Narrow pinned",
        OPTIONS,
        selection_mode="single",
        enable_search=True,
        pin_search=True,
        height=120,
        key="narrow_pinned",
    )
    listview(
        "Narrow pinned with Select all",
        OPTIONS,
        selection_mode="multi",
        enable_search=True,
        pin_search=True,
        select_all=True,
        height=120,
        key="narrow_selectall",
    )

# 300 px, wider than Streamlit's default sidebar (a 240 px listview), keeps the
# field and the Select all toggle on one line.
with st.container(width=300):
    listview(
        "Wide pinned with Select all",
        OPTIONS,
        selection_mode="multi",
        enable_search=True,
        pin_search=True,
        select_all=True,
        height=120,
        key="wide_selectall",
    )

st.subheader("German texts")
# 240 px is a listview in Streamlit's default sidebar. Beside the German labels
# the search field has no room for text there, so the toggle takes its own line.
with st.container(width=240):
    german = listview(
        "German texts",
        [1, 2, 3],
        selection_mode="multi",
        enable_search=True,
        pin_search=True,
        select_all=True,
        accept_new_options=True,
        max_selections=2,
        height=120,
        texts=GERMAN,
        key="german",
    )
st.text(f"german_echo={german!r}")
# A German compound has no space to break at, and this one is wider than the
# frame, so the toggle must break inside the word.
with st.container(width=180):
    listview(
        "One long word",
        OPTIONS,
        selection_mode="multi",
        enable_search=True,
        pin_search=True,
        select_all=True,
        height=120,
        texts={
            "select_all": "Listeneintragsgesamtauswahl",
            "deselect_all": "Listeneintragsgesamtauswahlaufhebung",
        },
        key="long_word",
    )
# Without a search field the toggle stands alone in the header, here in the
# frame that the narrowest sidebar leaves. Only its second label wraps.
with st.container(width=140):
    listview(
        "Toggle alone",
        [1, 2, 3],
        selection_mode="multi",
        select_all=True,
        height=120,
        texts=GERMAN,
        key="toggle_alone",
    )
# The same long word in the texts that show outside the header. The flat list has
# a static group header, the tree one that collapses.
LONG_WORD = "Listeneintragsgesamtauswahlaufhebung"
for name, tree in (("Long texts", False), ("Long texts in a tree", True)):
    with st.container(width=180):
        listview(
            name,
            [
                {"id": "apple", "label": "Apple", "group": "Fruit"},
                {"id": "stone", "label": "Stone", "disabled": True},
            ],
            collapsible_groups=tree,
            accept_new_options=True,
            texts={"ungrouped_label": LONG_WORD, "disabled_option_hint": LONG_WORD},
            key="long_tree" if tree else "long_flat",
        )
with st.container(width=180):
    listview("Long and empty", [], texts={"no_options": LONG_WORD}, key="long_empty")

st.subheader("Toggle all groups")
# Twelve groups of four rows: closed, their headers are still taller than the
# frame, so the list can hold a header in place. Only the first row of each
# group is short, so the height the browser assumes for a group out of view,
# which it takes from the first row of the list, is too small.
toggled = listview(
    "Toggle all groups",
    [
        {
            "id": f"{group}-{row}",
            "label": "A long label " * 12 if row else "Row 0",
            "group": f"Group {group:02}",
        }
        for group in range(1, 13)
        for row in range(4)
    ],
    selection_mode="multi",
    collapsible_groups=True,
    height=300,
    key="toggle_all",
)
st.text(f"toggle_all_echo={toggled!r}")

st.subheader("Toggle all groups, disabled")
listview(
    "Toggle all groups, disabled",
    [
        {"id": "apple", "label": "Apple", "group": "Fruit"},
        {"id": "carrot", "label": "Carrot", "group": "Veg"},
    ],
    collapsible_groups=True,
    collapsed_groups=["Veg"],
    disabled=True,
    key="toggle_all_disabled",
)

st.subheader("Remove an added entry")
# 160 px makes the frame overflow, so an added entry starts out of view, and the
# list shrinks under the pointer when one goes.
if "removable_runs" not in st.session_state:
    st.session_state.removable_runs = 0


def _removable_changed():
    st.session_state.removable_runs += 1


removable = listview(
    "Remove adds",
    OPTIONS,
    selection_mode="multi",
    accept_new_options=True,
    collapsible_groups=True,
    height=160,
    on_change=_removable_changed,
    key="removable",
)
st.text(f"removable_echo={removable!r}")
st.text(f"removable_runs={st.session_state.removable_runs}")
