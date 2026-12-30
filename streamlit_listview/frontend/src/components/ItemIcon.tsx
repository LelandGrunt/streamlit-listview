import type { FC } from "react";
import type { RowIcon } from "../utils/icons";

export interface ItemIconProps {
  icon: RowIcon;
  /** What the icon means, or undefined when `icon_func` gave no text. */
  text: string | undefined;
  testId: string;
}

/**
 * The icon in front of a row's label.
 *
 * Its text is the tooltip, and a screen reader speaks it before the label.
 * Without a text the icon is decoration: a screen reader would otherwise speak
 * the name of a Material icon ("table"), which the app never wrote for it.
 *
 * An image is the span's background, never an `<img>`: 5,000 rows took 15 ms to
 * draw with one and 110 ms with the other (11 ms without icons, Chromium).
 */
export const ItemIcon: FC<ItemIconProps> = ({ icon, text, testId }) => (
  <span
    className={`listview-item__icon listview-item__icon--${icon.kind}`}
    data-testid={testId}
    style={icon.style}
    role={text === undefined ? undefined : "img"}
    aria-hidden={text === undefined ? true : undefined}
    aria-label={text}
    title={text}
  >
    {icon.content}
  </span>
);
