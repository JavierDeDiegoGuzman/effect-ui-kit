/**
 * Separator: a line between groups of content.
 *
 * Horizontal by default, drawn with a native `hr`, which is already a
 * separator: it adds no role, focus or keyboard handling. `vertical` uses a
 * `div` with `role="separator"` and `aria-orientation="vertical"` because
 * there is no native vertical equivalent. `decorative` hides the line from
 * screen readers when it only repeats what the content already says.
 * `label` puts text in the middle of a horizontal line, as in "or" between
 * two sign-in buttons.
 */
import type { Html } from "@effect/ui/html"

export type SeparatorOrientation = "horizontal" | "vertical"

export interface SeparatorProps {
  /** `horizontal` draws a line across, `vertical` a line down a flex row. */
  readonly orientation?: SeparatorOrientation | undefined
  /** Hides the line from screen readers: it adds no information. */
  readonly decorative?: boolean | undefined
  /** Text in the middle of a horizontal line, such as "or". Ignored when vertical. */
  readonly label?: string | undefined
}

export const Separator = <Msg>(h: Html.H<Msg>, props: SeparatorProps = {}) => {
  const decorative = props.decorative === true
  if (props.orientation === "vertical") {
    return h.div
      .class("ui-separator", "ui-separator-vertical", decorative && "is-decorative")
      .attr("role", decorative ? "none" : "separator")
      .attr("aria-orientation", decorative ? undefined : "vertical")
      .attr("aria-hidden", decorative ? "true" : undefined)
  }
  if (props.label !== undefined) {
    return h.div
      .class("ui-separator", "ui-separator-horizontal", "ui-separator-labelled", decorative && "is-decorative")
      .attr("role", decorative ? "none" : "separator")
      .children(h.span.class("ui-separator-label").children(props.label))
  }
  return h.hr
    .class("ui-separator", "ui-separator-horizontal", decorative && "is-decorative")
    .attr("role", decorative ? "none" : undefined)
    .attr("aria-hidden", decorative ? "true" : undefined)
}
