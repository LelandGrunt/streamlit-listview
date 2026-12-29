import { useRef } from "react";
import type { MouseEvent, RefObject } from "react";
import type { GroupKey, UseCollapseResult } from "./useCollapse";

export interface UseHeaderClicksArgs {
  /** The scroll frame (`div.listview-body`). */
  bodyRef: RefObject<HTMLDivElement | null>;
  collapse: UseCollapseResult;
  setFocusToGroup: (group: GroupKey) => void;
  /** With `offset`, puts the group's header that many px below the frame's top. */
  scrollToGroup: (group: GroupKey, offset?: number) => void;
}

export interface UseHeaderClicksResult {
  /** A click on a group's header: opens or closes the group and focuses it. */
  onHeaderClick: (group: GroupKey, header: HTMLElement) => void;
  /** Attach to the scroll frame, for the capture phase. */
  onMouseDownCapture: (event: MouseEvent<HTMLDivElement>) => void;
  /** Attach to the scroll frame, for the capture phase. */
  onClickCapture: (event: MouseEvent<HTMLDivElement>) => void;
}

/** What the first click of a possible double-click did. */
interface FirstClick {
  group: GroupKey;
  /** The state the click gave the group. */
  collapsed: boolean;
  /** Where the header stood: px below the frame's top. */
  offset: number;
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
 * The browser decides what a double-click is: `event.detail` counts the clicks
 * at one place within the time set in the operating system, whatever they hit.
 * An even count is a second click; 0 is a click without a count, such as
 * element.click().
 */
export function useHeaderClicks({
  bodyRef,
  collapse,
  setFocusToGroup,
  scrollToGroup,
}: UseHeaderClicksArgs): UseHeaderClicksResult {
  const firstClick = useRef<FirstClick | null>(null);

  const firstOfPair = (event: MouseEvent): FirstClick | null =>
    event.detail > 0 && event.detail % 2 === 0 ? firstClick.current : null;

  const onHeaderClick = (group: GroupKey, header: HTMLElement) => {
    const body = bodyRef.current as HTMLDivElement;
    const frameTop = body.getBoundingClientRect().top + body.clientTop;
    firstClick.current = {
      group,
      collapsed: !collapse.isCollapsed(group),
      // Negative while the next group pushes the header out of the frame.
      offset: Math.max(0, header.getBoundingClientRect().top - frameTop),
    };
    setFocusToGroup(group);
    collapse.toggle(group);
  };

  // The default of the second press marks a word under the pointer, and moves
  // the focus into a search field there.
  const onMouseDownCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (firstOfPair(event) !== null) {
      event.preventDefault();
    }
  };

  const onClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    const first = firstOfPair(event);
    // Only a click on a header right before counts; onHeaderClick, which runs
    // after this, records it again.
    firstClick.current = null;
    if (first !== null) {
      event.stopPropagation();
      collapse.setAll(first.collapsed);
      scrollToGroup(first.group, first.offset);
    }
  };

  return { onHeaderClick, onMouseDownCapture, onClickCapture };
}
