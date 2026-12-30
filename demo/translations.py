"""The listview's texts in the languages that the demo offers.

An app keeps such a table for its own languages and passes one entry on:
``listview(texts=pick_texts(TEXTS, st.context.locale))``.
"""

# The entries of the language control, each with the locale it picks. None picks
# no texts, so the listview shows its own English ones.
LANGUAGES = {"English": None, "Deutsch (de-DE)": "de-DE", "Français (fr-FR)": "fr-FR"}

TEXTS = {
    "de-DE": {
        "search_placeholder": "Suchen",
        "ungrouped_label": "Sonstige",
        "no_options": "Keine Optionen verfügbar",
        "add_option": "Option hinzufügen",
        "remove_option": "Entfernen (Entf-Taste)",
        "select_all": "Alles auswählen",
        "deselect_all": "Auswahl aufheben",
        "whole_number_hint": "Nur ganze Zahlen eingeben",
        "disabled_option_hint": "Diese Option steht nicht zur Wahl",
        "max_selections_hint": "Höchstens {max_selections} auswählbar. Zuerst eine Option abwählen.",
    },
    "fr-FR": {
        "search_placeholder": "Rechercher",
        "ungrouped_label": "Autres",
        "no_options": "Aucune option disponible",
        "add_option": "Ajouter une option",
        "remove_option": "Supprimer (touche Suppr)",
        "select_all": "Tout sélectionner",
        "deselect_all": "Tout désélectionner",
        "whole_number_hint": "Saisissez un nombre entier",
        "disabled_option_hint": "Cette option est désactivée",
        "max_selections_hint": "{max_selections} au maximum. Retirez une option avant.",
    },
}
