import type { FC } from "react";

export interface SelectAllToggleProps {
  /** Visible label text; also the accessible name. `hooks/useSelectAll.ts` picks it. */
  label: string;
  /** The label the toggle does not show; listview.css reserves its room. */
  otherLabel: string;
  onClick: () => void;
  disabled: boolean;
}

/**
 * A plain text toggle button for bulk select/deselect of the visible set.
 * Not a checkbox (D2). Placement-agnostic: it renders only a button and the
 * container decides where it lives. The label is always a prop, never
 * hardcoded here: Python owns the texts (`_texts.py`).
 *
 * `data-other-label` feeds a hidden `::after` in listview.css, which keeps the
 * button as large as the larger of the two labels. A pseudo-element, not a
 * second span: it stays out of the text and the accessible name.
 */
export const SelectAllToggle: FC<SelectAllToggleProps> = ({
  label,
  otherLabel,
  onClick,
  disabled,
}) => (
  <button
    type="button"
    className="listview-select-all"
    data-testid="stListviewSelectAllToggle"
    data-other-label={otherLabel}
    disabled={disabled}
    onClick={onClick}
  >
    <span>{label}</span>
  </button>
);
