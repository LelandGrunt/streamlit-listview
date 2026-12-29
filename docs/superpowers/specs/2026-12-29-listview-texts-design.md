# Texts in the app's language: design

An app can replace every text that the listview itself shows, one listview at a time. A new parameter, `texts`, takes the replacements. A new function, `pick_texts`, picks them from a table keyed by locale, such as `de-DE`.

```python
import streamlit as st
from streamlit_listview import listview, pick_texts

TEXTS = {
    "de-DE": {"add_option": "Stadt hinzufügen", "select_all": "Alles auswählen"},
    "fr-FR": {"add_option": "Ajouter une ville", "select_all": "Tout sélectionner"},
}
texts = pick_texts(TEXTS, st.context.locale)
listview("Cities", cities, accept_new_options=True, texts=texts, key="cities")
```

## Why

The user wants the listview to speak the language of the app. The request began with one text: "Add option", the text of the add field, should be customizable. The reason behind it is multi-language support for the visible texts.

The listview shows nine texts of its own. An app can set three of them today. The other six are fixed English strings in the frontend:

| Text | Shown | Set today by |
|---|---|---|
| Search | in the empty search field | `search_placeholder` |
| Other | as the header of the options without a group | `ungrouped_label` |
| No options to select | in an empty, disabled list | `placeholder` |
| Add option | in the empty add field | nothing |
| Select all | on the toggle | nothing |
| Deselect all | on the toggle | nothing |
| Enter a whole number | below the add field | nothing |
| That option is disabled | below the add field | nothing |
| You can only select up to 3 options. Remove an option first. | below the add field | nothing |

## Goals

- One dict replaces any or all of the nine texts. A text that the dict omits stays English.
- An app with one language writes the dict inline: `texts={"add_option": "Add city"}`.
- An app with several languages keeps one table, keyed by locale, and reuses it for every listview.
- A browser that reports `de`, `de-AT` or `de-CH` gets the texts stored under `de-DE`.
- A long translation breaks no layout, down to the narrowest sidebar.

## Non-goals

- Translations in the package. The app supplies them. Ready-made dicts can follow later without a change to `texts`.
- Names that only a screen reader speaks: "Search", "Clear search", and "Help for" with the label. They stay English. The add field is the exception, as *Frontend* below describes.
- The messages of the exceptions that `listview()` raises. Developers read them, not users.
- Detection of the language inside `listview()`. The app names the locale, so the listview never differs from the rest of the app.
- Sorting and searching by the rules of a language.
- Layout from right to left.

## Anti-goals

The work fails, even if its tests pass, when:

- existing code that passes valid arguments behaves differently or raises;
- a typo in a key, such as `add_options`, leaves the English text without an error;
- a click on the toggle moves it to another line and shifts the list under the pointer.

## Constraints

- The package keeps `streamlit >= 1.51`. `st.context.locale` exists since Streamlit 1.44.
- `st.context.locale` returns the browser's `navigator.language`, or `None`.
- Every invalid argument raises `ValueError`, a wrong type included.
- `_validate_params` exceeds the complexity limit of 10. Root `CLAUDE.md` asks for the split at the next change, and this is that change. Split it and remove the suppression.
- GitHub `main` carries released library code only. The work, the demo included, ships with the next release, a minor version.

## Approaches

### How an app passes the texts

| Approach | Trade-off |
|---|---|
| **One `texts` dict** (chosen) | One new parameter. The app reuses a dict for every listview and supplies the translations. |
| One parameter per text | Matches `search_placeholder`, but adds six parameters to 29, and every call repeats them. |
| Built-in languages, `language="de"` | The least work for an app. The package must maintain every translation, and no app can write "Add city". |

### Where the locale picks the dict

| Approach | Trade-off |
|---|---|
| **A helper function, `pick_texts`** (chosen) | `texts` keeps one shape, and custom wording stays a one-liner. The package gains a second public function. |
| A `locale` parameter beside `texts` | No second function. Every call needs both, and `texts` needs two shapes or a locale for a single custom text. |
| The app looks its dict up itself | No new code. `TEXTS.get("de-AT")` misses the key `de-DE`, so the user sees English. |

## Design

### The keys

`texts` is a dict, or `None` for English. A `TypedDict` with only optional keys, `ListviewTexts`, names the keys for editors and type checkers. The parameter also accepts a plain `dict[str, str]`, such as one loaded from a JSON file.

| Key | English text |
|---|---|
| `search_placeholder` | `Search` |
| `ungrouped_label` | `Other` |
| `no_options` | `No options to select` |
| `add_option` | `Add option` |
| `select_all` | `Select all` |
| `deselect_all` | `Deselect all` |
| `whole_number_hint` | `Enter a whole number` |
| `disabled_option_hint` | `That option is disabled` |
| `max_selections_hint` | `You can only select up to 3 options. Remove an option first.` |

Every text displays as plain text, not as Markdown.

`max_selections_hint` can contain `{max_selections}`, which becomes the number. A plain string replacement does this, not `str.format`, so any other brace stays as written. The English text keeps its two forms, "1 option" and "3 options". A custom text has one form, so the README recommends wording that suits every number, such as "Höchstens {max_selections} auswählbar".

### The three existing parameters

`search_placeholder`, `ungrouped_label` and `placeholder` keep working, and each wins over `texts`. The first match decides:

1. The parameter, when the call passes a value other than `None`.
2. The entry in `texts`.
3. The English text.

To tell a passed value from an omitted one, `search_placeholder` and `ungrouped_label` change their default from the English text to `None`. `None` raised `ValueError` before, so no valid call changes its meaning.

`no_options` replaces only the English text that `placeholder=None` shows today: with no options and `accept_new_options=False`. It has a name of its own because `placeholder` shows in every empty list.

The resolved `ungrouped_label` is the header's name everywhere. `sort`, `collapsed_groups`, and the rule that a group of the same name joins the block all use it. The README tells apps to name the translated header in `collapsed_groups`. It also warns that a group named like the translated header joins that block.

### Validation

`listview()` raises `ValueError` when `texts`:

- is neither a mapping nor `None`;
- has an unknown key; the message names the key and lists the valid ones;
- has a value that is not a `str`, or is empty or blank.

An empty text would leave the add field or the toggle without a name for a screen reader. An app that wants an empty search field still passes `search_placeholder=""`.

A table keyed by locale is a likely mistake: `texts=TEXTS`. When a value is itself a mapping, the message points to `pick_texts`.

### `pick_texts(texts, locale)`

The function returns the dict of the best matching locale. It needs no Streamlit runtime. It compares keys without regard to case and treats `_` as `-`, so `de_DE` equals `de-DE`. The first match decides:

1. The key that equals `locale`.
2. The key that equals `locale` after its last part is dropped, one part at a time: `zh-Hant-TW`, `zh-Hant`, `zh`.
3. The first key, in the order of the table, with the same language: `de-AT` finds `de-DE`.
4. No match, or `locale=None`: `None`, which leaves every text English.

An app can choose another fallback. An empty entry for English then keeps English users out of it, because the function returns that entry and not `None`:

```python
TEXTS = {"en": {}, "de-DE": {"add_option": "Stadt hinzufügen"}}
texts = pick_texts(TEXTS, st.context.locale)
if texts is None:  # neither English nor German
    texts = TEXTS["de-DE"]
```

Step 3 can pick a poor match. A `zh-TW` user reads Traditional Chinese and would get the Simplified Chinese of `zh-CN`. The README tells apps with such a pair to add both keys.

The function raises `ValueError` when:

- the table is not a mapping, or a key is not a non-empty `str`;
- two keys are equal under the comparison above, such as `de-DE` and `de_DE`;
- `locale` is neither a `str` nor `None`;
- any dict in the table fails the checks of *Validation*; the message names its locale.

It checks every dict, not only the one it picks. A developer with a German browser then sees the typo in the French texts.

### Python and the payload

A new module, `streamlit_listview/_texts.py`, holds `ListviewTexts`, the English texts, the checks, the resolution, and `pick_texts`. `__init__.py` exports `ListviewTexts` and `pick_texts`.

Python owns every English text. `data` gains one key, `texts`, which always holds the six texts that had no parameter, resolved, with the number filled in. `search_placeholder`, `ungrouped_label` and `placeholder` keep their keys in `data` and carry the resolved values.

### Frontend

- `types.ts` declares `texts` in `ListviewData`.
- `NewOptionInput`, `useAddNewOption` and `useSelectAll` take their texts from `data.texts` and hold no English string.
- The add field uses `add_option` as its placeholder and as its accessible name, as today.
- A hint on screen while the app switches the language keeps its old text until the user edits the entry.

A keyed listview keeps its selection, its search text and its open groups when `texts` changes. An unkeyed one remounts, as it does for every parameter.

### The toggle in a pinned header

With `pin_search` and `select_all`, the search field and the toggle share one line. Below a fixed header width of 13.5rem the toggle takes its own line. That width fits "Deselect all" only.

These are the measurements with the shipped stylesheet on a bare page in Chromium. The frame is 240 px wide, as in Streamlit's default sidebar. The goal for the text room is 48 px.

| Language | Labels | Text room today |
|---|---|---|
| English | Select all / Deselect all | 67 px / 52 px |
| German | Alles auswählen / Auswahl aufheben | 23 px / 9 px |
| French | Tout sélectionner / Tout désélectionner | 18 px / 3 px |
| Russian | Выбрать все / Снять выделение | 42 px / 9 px |

A label of 31 characters also runs under the field, and in a narrow frame past the border.

The new layout replaces the fixed width:

- Beside a pinned search field, the toggle always takes the width and the height of its larger label, whichever it shows. A click therefore never changes the layout.
- The field gets a flex basis that holds 3rem of text. The line wraps when field and toggle do not both fit.
- The toggle is never wider than the frame. A longer label wraps inside it.

A throwaway version passed in Chromium for every language above and for a pair of labels of about 30 characters, at ten frame widths from 140 px to 400 px. It kept 48 px or more of text room, no text left the frame, and no click changed the toggle's place or the header's height. Firefox and WebKit are not tested yet; the e2e suite covers them.

German, French and Russian then take the second line in a sidebar of default width, which makes the header one line taller there.

**This changes the English look in one place.** Beside a pinned search field, the toggle is about 15 px wider while it reads "Select all", its hover tint included, and the field is that much narrower. In return, the field's right edge no longer moves at the click. A header without a pinned search field keeps its look.

### Demo

- The demo gains one control, *Language of the texts*: English, German (`de-DE`), and French (`fr-FR`). It passes the matching dict as `texts`.
- The generated snippet shows that dict as a literal.
- `SIGNATURE` and `PARAMS` gain `texts` and the two changed defaults.
- The fields for `search_placeholder` and `ungrouped_label` start empty instead of with "Search cities…" and "Other". An empty field passes `None`, so that `texts` applies, and the snippet omits it.
- The labels that the README tour depends on stay as they are.

### Docs

- `README.md`: a section on texts and languages under *API*, with the table of keys, a complete German dict, the matching rule, and the English names for screen readers. The signature and the parameter table gain `texts`.
- The docstring of `listview()` documents `texts` and the two changed defaults. `pick_texts` gets a docstring in the same layout.
- `CHANGELOG.md`: *Added* for `texts` and `pick_texts`, *Changed* for the pinned header.
- `HARNESS.md`: the row *i18n lint* says that the widget's strings are English only "by design", and *UI prose lint* counts them as a few English strings. Describe the new state in both.
- The `CLAUDE.md` files: list `_texts.py`, and add the rule that Python owns the English texts.
- The hero GIF: run the visual comparison, and commit a new GIF only if its frames change.

### Tests

- **Python:** each key, each error message, the order of precedence for the three parameters, the number in `max_selections_hint`, and a stray brace. Two tests expect `ValueError` for `search_placeholder=None` and `ungrouped_label=None`; they change with the defaults. Coverage stays at 100 %.
- **`pick_texts`:** a table of locales and keys that covers the four steps, case, `_`, `None`, and each error.
- **Frontend:** each of the six texts renders from `data.texts`, and the components hold no copy of them. The payload tests in both languages gain the key. The test in `listview-css.test.ts` that pins the 13.5rem rule changes with the layout.
- **e2e:** a listview with German texts in a narrow frame. The existing checks for text room and for the toggle's line run on it, in English and in German.
- **Accessibility:** the axe-core scan covers the listview with German texts.
- **Spelling:** the typos hook must accept the German and French texts in the README, the demo, and the tests. It reads one common German word for "all" as a misspelled English one, so the examples here say "Alles auswählen".

## Decisions

The user decided:

- the goal: multi-language support for the visible texts, custom wording included;
- one `texts` dict;
- keys in the form of a locale, such as `de-DE`;
- the helper function that picks the dict.

The designer decided, and the user can overrule:

- all nine texts in one dict, with the existing parameters winning over it;
- the names `texts`, `pick_texts`, `ListviewTexts`, and the nine keys;
- the matching rule, and `None` for no match, which means English;
- an error for an unknown key and for an empty text;
- the pinned header's new layout, and its 15 px change to the English look;
- English names for screen readers, except on the add field;
- the demo's control with two example languages, and its two text fields that start empty.

## Left to the builder

- The names of private functions, and how `_validate_params` splits.
- The CSS that reserves the wider label's width, and the exact flex basis.
- The section of the demo that holds the control.
- The wording of the docs, the error messages, and the example translations.
