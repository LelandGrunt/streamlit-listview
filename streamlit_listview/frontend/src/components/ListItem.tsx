import { memo } from "react";
import type { MouseEvent } from "react";
import type { Id, ListviewItem } from "../types";
import type { RowIcon } from "../utils/icons";
import { idKey } from "../utils/ids";
import { ItemIcon } from "./ItemIcon";

/** What a removable row needs; one object for all rows, with a stable identity. */
export interface RowRemoval {
  /** The tooltip of the × (the text `remove_option`). */
  text: string;
  /** The DOM id of the hidden element that describes the row to a screen reader. */
  textId: string;
  onRemove: (id: Id) => void;
}

export interface ListItemProps {
  item: ListviewItem;
  /** Stable DOM id so the listbox can target aria-activedescendant. */
  domId: string;
  /**
   * One-based place of the row in the whole, unfiltered list (aria-posinset).
   * The browser leaves the rows of a skipped render chunk out of the
   * accessibility tree, so a screen reader takes the place and the count from
   * these two rather than from the rows it can see.
   */
  posInSet: number;
  /** Number of rows in the whole, unfiltered list (aria-setsize). */
  setSize: number;
  /**
   * The row's aria-level when it is a row of a tree (collapsible_groups): it
   * then renders as a treeitem, and `posInSet` / `setSize` count its group's
   * rows. Absent in a listbox, where it renders as an option.
   */
  level?: number | undefined;
  selected: boolean;
  disabled: boolean;
  focused: boolean;
  /** Multi mode at max_selections and not selected: visually muted. */
  muted: boolean;
  onSelect: (id: Id) => void;
  /** The icon in front of the label; a stable identity while it is the same. */
  icon?: RowIcon | undefined;
  /** Set on a row that the user can remove: it then shows a ×. */
  removal?: RowRemoval | undefined;
}

/**
 * A single selectable row: role="option" in a listbox, role="treeitem" in the
 * tree that collapsible groups make of the list.
 *
 * Clicking a non-disabled item invokes onSelect(id). Disabled items are inert.
 * Selected/disabled visual state rides the aria-selected/aria-disabled
 * attributes (listview.css styles those selectors directly); focused/muted are
 * modifier classes. The row exposes the locked
 * data-testid="stListviewOption-<id>" that the e2e suite selects on.
 *
 * A removable row shows a ×. It is a span that assistive technology does not
 * see: an option may hold no control, and the × is no Tab stop. The row's
 * description names the key that does the same (`useKeyboardNav`).
 */
export const ListItem = memo(function ListItem({
  item,
  domId,
  posInSet,
  setSize,
  level,
  selected,
  disabled,
  focused,
  muted,
  onSelect,
  icon,
  removal,
}: ListItemProps) {
  const handleClick = (_event: MouseEvent<HTMLDivElement>): void => {
    if (disabled) {
      return;
    }
    onSelect(item.id);
  };

  const className =
    "listview-item" +
    (focused ? " listview-item--focused" : "") +
    (muted ? " listview-item--muted" : "") +
    (removal ? " listview-item--removable" : "");

  return (
    <div
      id={domId}
      className={className}
      data-testid={`stListviewOption-${idKey(item.id)}`}
      role={level === undefined ? "option" : "treeitem"}
      aria-level={level}
      aria-posinset={posInSet}
      aria-setsize={setSize}
      aria-selected={selected}
      aria-disabled={disabled || undefined}
      aria-describedby={removal?.textId}
      onClick={handleClick}
    >
      {icon && (
        <ItemIcon
          icon={icon}
          text={item.icon_text}
          testId={`stListviewOptionIcon-${idKey(item.id)}`}
        />
      )}
      <span className="listview-item__label">{item.label}</span>
      {removal && (
        <span
          className="listview-item__remove"
          data-testid={`stListviewRemoveOption-${idKey(item.id)}`}
          aria-hidden="true"
          title={removal.text}
          onClick={(event) => {
            // Not a click on the row, which would select it.
            event.stopPropagation();
            removal.onRemove(item.id);
          }}
        >
          {/* inline glyph (no icon dependency), as in SearchField */}
          <svg viewBox="0 0 24 24" width="1em" height="1em" focusable="false">
            <path
              d="M6 6l12 12M18 6L6 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </span>
      )}
    </div>
  );
});
