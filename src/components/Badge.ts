/**
 * Badge: a small inline label for a status or a count ("Beta", "3 new",
 * "Failed"). Not interactive.
 *
 * A plain `span`, so it adds no role of its own and a screen reader reads its
 * label as text. Give `ariaLabel` when the label alone says nothing, such as a
 * count ("3" meaning "3 unread"): the badge then becomes an image named by
 * that label. `ok` and `warn` colour only the dot, since the kit is black and
 * white.
 */
import type { Html } from "@effect/ui/html"

export type BadgeTone = "neutral" | "solid" | "outline" | "danger" | "ok" | "warn"

export interface BadgeProps {
  /** The status or count: "Beta", "3 new", "Failed". */
  readonly label: string
  /** How it is drawn. `ok` and `warn` keep the neutral look and colour the dot. */
  readonly tone?: BadgeTone | undefined
  /** A small coloured circle before the label. Hidden from screen readers. */
  readonly dot?: boolean | undefined
  readonly size?: "sm" | "md" | undefined
  /** Names the badge when its label alone doesn't say what it means. */
  readonly ariaLabel?: string | undefined
}

export const Badge = <Msg>(h: Html.H<Msg>, props: BadgeProps) =>
  h.span.class("ui-badge", `ui-badge-${props.tone ?? "neutral"}`, props.size === "sm" && "is-sm")
    .attr("role", props.ariaLabel !== undefined ? "img" : undefined)
    .attr("aria-label", props.ariaLabel)
    .children(
      props.dot === true && h.span.class("ui-badge-dot").attr("aria-hidden", "true"),
      props.label
    )
