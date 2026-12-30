import { useRef } from "react";
import type { MouseEvent, RefObject } from "react";
import type { GroupKey, UseCollapseResult } from "./useCollapse";

export interface UseHeaderClicksArgs {
  /** The scroll frame (`div.listview-body`). */
  bodyRef: RefObject<HTMLDivElement | null>;
  collapse: UseCollapseResult;
  setFocusToGroup: (group: GroupKey) => void;
  /** Holds the group's header `offset` px below the frame's top (useScrollToGroup). */
  scrollToGroup: (group: GroupKey, offset: number) => void;
}

export interface UseHeaderClicksResult {
  /** A click on a group's header: opens or closes the group and focuses it. */
  onHeaderClick: (group: GroupKey, header: HTMLElement) => void;
  /** Call on a click on a row's ×: the second click of a double-click does nothing. */
  onRemoveClick: () => void;
  /** Attach to the scroll frame, for the capture phase. */
  onMouseDownCapture: (event: MouseEvent<HTMLDivElement>) => void;
  /** Attach to the scroll frame, for the capture phase. */
  onClickCapture: (event: MouseEvent<HTMLDivElement>) => void;
}

/** What the first click of a possible double-click on a header did. */
interface FirstClick {
  group: GroupKey;
  /** The state the click gave the group. */
  collapsed: boolean;
  /** Where the header stood: px below the frame's top. */
  offset: number;
}

/**
 * Whether a click began on a × and ended elsewhere: the user took the press
 * back. The browser sends such a click to the element around both places, often
 * the row, which would select or deselect itself. A count of 0 is a click
 * without a press.
 */
function slidOffRemove(
  event: MouseEvent<HTMLDivElement>,
  pressed: Element | null,
): boolean {
  return (
    event.detail > 0 &&
    pressed !== null &&
    !pressed.contains(event.target as Node)
  );
}

/**
 * Clicks on the group headers. A click toggles its group at once; the second
 * click of a double-click gives every other group the same state.
 *
 * The scroll frame catches the second click in the capture phase, before its
 * target sees it. The first click can move the list, so the second one may hit
 * something else: another header (when the clicked one was stuck to the frame's
 * top), a row (when the shorter list no longer fills the frame's scroll range)
 * or the search field. Handled there, it would toggle that header, select that
 * row or take the focus.
 *
 * A click on a row's × moves the list too: the next row comes under the
 * pointer. The frame catches that second click as well and drops it, or it
 * would remove or select the next row.
 *
 * The browser decides what a double-click is: `event.detail` counts the clicks
 * at one place within the time set in the operating system, whatever they hit.
 * A count above 1 right after a click on a header or a × is a second click. The ref
 * tells a second click from a third, not the count: Chromium's own counter
 * (ui/events) stops at 3. A count of 0 is a click without one, such as
 * element.click().
 */
export function useHeaderClicks({
  bodyRef,
  collapse,
  setFocusToGroup,
  scrollToGroup,
}: UseHeaderClicksArgs): UseHeaderClicksResult {
  /** The click on a header or a × right before, unless a second click used it up. */
  const firstClick = useRef<FirstClick | "remove" | null>(null);
  /** True while the browser counts on from a click on a header or a ×. */
  const inRun = useRef(false);

  /** The × under the last press, or null. */
  const pressedRemove = useRef<Element | null>(null);

  const onHeaderClick = (group: GroupKey, header: HTMLElement) => {
    const body = bodyRef.current as HTMLDivElement;
    const frameTop = body.getBoundingClientRect().top + body.clientTop;
    firstClick.current = {
      group,
      collapsed: !collapse.isCollapsed(group),
      // Negative while the next group pushes the header out of the frame.
      offset: Math.max(0, header.getBoundingClientRect().top - frameTop),
    };
    inRun.current = true;
    setFocusToGroup(group);
    collapse.toggle(group);
  };

  const onRemoveClick = () => {
    firstClick.current = "remove";
    inRun.current = true;
  };

  // The default of the second press marks a word under the pointer, and moves
  // the focus into a search field there. The default of the third marks the line.
  const onMouseDownCapture = (event: MouseEvent<HTMLDivElement>) => {
    pressedRemove.current = (event.target as Element).closest(
      ".listview-item__remove",
    );
    if (event.detail > 1 && inRun.current) {
      event.preventDefault();
    }
  };

  const onClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    const isFurther = event.detail > 1;
    const first = isFurther ? firstClick.current : null;
    // Only a click on a header or a × right before counts; onHeaderClick and
    // onRemoveClick, which run after this, record it again.
    firstClick.current = null;
    inRun.current &&= isFurther;
    if (first !== null || slidOffRemove(event, pressedRemove.current)) {
      event.stopPropagation();
    }
    if (first !== null && first !== "remove") {
      collapse.setAll(first.collapsed);
      scrollToGroup(first.group, first.offset);
    }
  };

  return { onHeaderClick, onRemoveClick, onMouseDownCapture, onClickCapture };
}
