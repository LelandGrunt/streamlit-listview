/**
 * An option id as it crosses the Python/JSON boundary: exactly a string or a
 * number, because Python's `_validate_id` admits exactly `str` or `int` (bool,
 * float, None and everything else are rejected there). ONE declaration, imported
 * everywhere an id is typed — a private `type Id = string | number` per file
 * still typechecks after a change to this union, so the compiler would not find
 * the copies left behind.
 */
export type Id = string | number;

export interface ListviewItem {
  id: Id;
  label: string; // display text; format_func already applied server-side
  group?: string;
  disabled?: boolean;
  icon?: string; // the key of the row's icon in `ListviewData.icons`
  icon_text?: string; // what the icon means: its tooltip and accessible name
}

/** How the browser draws an icon. Python decides it (`_icons.py`). */
export type IconKind = "material" | "text" | "image";

export interface ListviewIcon {
  kind: IconKind;
  value: string; // the Material icon's name, the text, or the image's address
}

export type SelectionMode = "single" | "multi";
export type LabelVisibility = "visible" | "hidden" | "collapsed";

/**
 * The type a new `accept_new_options` entry comes back as in Python, decided by
 * `_options.new_option_kind` from the options as passed. The frontend acts on
 * "int" only: the add field then accepts only whole numbers.
 */
export type NewOptionKind = "dict" | "int" | "str";

/**
 * The texts that no parameter of `listview()` names, resolved in Python
 * (`_texts.payload_texts`): the caller's text, else the English one, with the
 * selection cap filled in. Python owns the English texts; no copy lives here.
 */
export interface ListviewTexts {
  add_option: string; // placeholder and accessible name of the add field
  remove_option: string; // tooltip of the × and description of its row
  select_all: string;
  deselect_all: string;
  whole_number_hint: string;
  disabled_option_hint: string;
  max_selections_hint: string;
}

export interface ListviewData {
  label: string;
  help: string | null;
  items: ListviewItem[];
  icons: Record<string, ListviewIcon>; // each distinct icon once, by a hash of its content; {} without icon_func
  selection_mode: SelectionMode;
  default_ids: Id[]; // initial-render selection display (A) + jump-to-default scroll (C); source of truth is the V2 default= state, never written back
  state_selection: Id[] | null; // the persisted st.session_state selection (keyed instances; null when absent) — re-seeds a remount that kept the Python-side widget state, e.g. a sidebar/main move
  enable_search: boolean;
  pin_search: boolean;
  search_placeholder: string;
  collapsible_groups: boolean;
  collapsed_groups: string[] | "all" | null;
  ungrouped_label: string; // header of the rows without a group, shown only in a grouped list
  accept_new_options: boolean;
  new_option_kind: NewOptionKind | null; // the type a new entry comes back as; null when accept_new_options is off
  max_selections: number | null;
  placeholder: string | null;
  texts: ListviewTexts;
  height: number;
  item_height: number | null;
  content_font_size: number | null;
  width: "stretch" | number;
  show_grid_lines: boolean;
  select_all: boolean;
  disabled: boolean;
  label_visibility: LabelVisibility;
}

export interface ListviewState {
  selection: Id[]; // selected ids, in selection order
  [key: string]: unknown; // satisfies FrontendState = Record<string, unknown>
}
