/**
 * ScrollArea: a box with its own scrolling region, for a long list, a wide
 * table or a row of cards.
 *
 * - Native: the box is the real scroller, so the wheel, touch, keyboard,
 *   scroll chaining and find in page work as usual. Its scrollbars are the
 *   browser's own, restyled with CSS (`scrollbar-width`, `scrollbar-color`
 *   and `::-webkit-scrollbar` for older WebKit). Custom draggable thumbs,
 *   track paging and edge fades are out of scope: use native scrolling.
 * - Keyboard: a scrolling box that holds nothing focusable is a tab stop of
 *   its own, so keyboard users can reach it (axe's
 *   "scrollable-region-focusable"). `focusable: false` takes it out of the
 *   tab order when the content inside already has controls. Arrow keys,
 *   Page Up and Down, Home and End scroll it once it has focus.
 * - ARIA: the box is a `region` named by `label`, so screen readers can find
 *   it in the landmark list. No scrollbar is exposed; the screen reader
 *   scrolls the region itself.
 * - Sizing: `maxHeight` defaults to 240px where the vertical axis scrolls
 *   (vertical and both), and `maxWidth` applies when given. The content sits
 *   in an inner box with padding, so it never touches the border.
 */
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

export interface ScrollAreaProps<Msg, C extends View.Children<Msg>> {
  /** Names the region for screen readers and the landmark list. */
  readonly label: string
  /** The content that scrolls. */
  readonly children: C
  /** Longest the box grows vertically. A CSS length. Defaults to "240px" when the vertical axis scrolls. */
  readonly maxHeight?: string | undefined
  /** Longest the box grows horizontally. A CSS length. */
  readonly maxWidth?: string | undefined
  /** Which axes scroll. `vertical` (default), `horizontal` or `both`. */
  readonly orientation?: "vertical" | "horizontal" | "both" | undefined
  /**
   * Whether the box is a tab stop. Defaults to true: a scrolling region with
   * nothing focusable inside must be reachable from the keyboard. Turn it off
   * when the content already has controls, since Tab reaches those. Chromium
   * makes scrolling boxes focusable on its own, so `false` writes
   * `tabindex="-1"` instead of leaving the attribute out.
   */
  readonly focusable?: boolean | undefined
}

export const ScrollArea = <Msg, C extends View.Children<Msg>>(h: Html.H<Msg>, props: ScrollAreaProps<Msg, C>) => {
  const orientation = props.orientation ?? "vertical"
  const scrollsVertically = orientation !== "horizontal"
  return h.div
    .class("ui-scroll-area", `ui-scroll-area-${orientation}`)
    .attr("role", "region")
    .attr("aria-label", props.label)
    .attr("tabindex", props.focusable === false ? "-1" : "0")
    .style({
      maxHeight: scrollsVertically ? props.maxHeight ?? "240px" : props.maxHeight,
      maxWidth: props.maxWidth
    })
    .children(
      h.div.class("ui-scroll-area-content").children(props.children)
    )
}
