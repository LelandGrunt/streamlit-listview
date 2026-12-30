import type { CSSProperties } from "react";
import { transformUri } from "../markdown/links";
import type { IconKind, ListviewData, ListviewIcon } from "../types";

/** An icon as a row draws it (`components/ItemIcon.tsx`). */
export interface RowIcon {
  kind: IconKind;
  /** The Material icon's name or the text; empty for an image. */
  content: string;
  /** The image, as a background; undefined for the other kinds. */
  style: CSSProperties | undefined;
}

export type RowIcons = Readonly<Record<string, RowIcon>>;

/**
 * `address` as a CSS `url("…")` that it cannot leave: a quote, a backslash or a
 * line break in it would end the string and let the rest add values of its own.
 * `transformUri` is the one URL gate; "src" admits the `data:` images.
 */
export function cssUrl(address: string): string {
  const escaped = transformUri(address, "src").replace(
    /["\\\n\r\f]/g,
    (character) => `\\${character.charCodeAt(0).toString(16)} `,
  );
  return `url("${escaped}")`;
}

function rowIcon({ kind, value }: ListviewIcon): RowIcon {
  return kind === "image"
    ? { kind, content: "", style: { backgroundImage: cssUrl(value) } }
    : { kind, content: value, style: undefined };
}

/**
 * The payload's icons as the rows draw them, with `prev`'s own object for every
 * icon that stays, and `prev` itself when all of them do.
 *
 * Every rerun that changes the payload delivers `icons` as new objects, and a
 * memoized row bails out only while it gets the same one. The key is a hash of
 * the icon's content (`_icons.py`), so equal keys mean equal icons.
 */
export function reuseIcons(
  prev: RowIcons,
  next: ListviewData["icons"],
): RowIcons {
  const entries = Object.entries(next);
  if (
    entries.length === Object.keys(prev).length &&
    entries.every(([key]) => prev[key] !== undefined)
  ) {
    return prev;
  }
  return Object.fromEntries(
    entries.map(([key, icon]) => [key, prev[key] ?? rowIcon(icon)]),
  );
}
