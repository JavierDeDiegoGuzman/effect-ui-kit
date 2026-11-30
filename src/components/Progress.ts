/**
 * Progress: how far a task has come, or that it's under way with an unknown
 * amount left.
 *
 * A `div` with `role="progressbar"` rather than `<progress>`: the native bar
 * paints its track, fill and indeterminate sweep with browser-specific shadow
 * parts, so a 6px rounded track with a border can't look the same in every
 * browser. The role, `aria-valuemin`/`max`/`now` and `aria-valuetext` say the
 * same thing to a screen reader. Controlled: `value` comes from the model,
 * `null` means indeterminate, and values outside the range are clamped.
 *
 * ```ts
 * Progress(h, { id: "upload", label: "Uploading photos", value: 40, showValue: true })
 * ```
 */
import type { Html } from "@effect/ui/html"

export interface ProgressProps {
  /** Id of the label element, which also names the bar with `aria-labelledby`. Unique on the page. */
  readonly id: string
  /** What the task is: "Uploading photos". */
  readonly label: string
  /** How far it has come, between 0 and `max`. `null` while the amount is unknown. */
  readonly value: number | null
  /** The value that counts as complete. Defaults to 100. */
  readonly max?: number | undefined
  /** Hide the label visually; it still names the bar for screen readers. */
  readonly hideLabel?: boolean | undefined
  /** Show the formatted value, such as "40%", at the right of the label row. */
  readonly showValue?: boolean | undefined
  /** What a screen reader announces instead of the percentage, such as "Step 2 of 5". */
  readonly valueLabel?: string | undefined
  /** The bar height: 6px, or 4px with `sm`. */
  readonly size?: "sm" | "md" | undefined
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(Number.isFinite(value) ? value : min, min), max)

const percentOf = (value: number, min: number, max: number) =>
  max > min ? (value - min) / (max - min) * 100 : 0

const percentText = (percent: number) => `${Math.round(percent)}%`

export const Progress = <Msg>(h: Html.H<Msg>, props: ProgressProps) => {
  // A missing or non-positive max would make the percentage meaningless.
  const max = props.max !== undefined && props.max > 0 ? props.max : 100
  const indeterminate = props.value === null
  const now = props.value === null ? 0 : clamp(props.value, 0, max)
  const percent = indeterminate ? 0 : percentOf(now, 0, max)
  return h.div.class(
    "ui-progress",
    props.size === "sm" && "is-sm",
    indeterminate && "is-indeterminate"
  ).children(
    h.div.class("ui-progress-header").children(
      h.span.class("ui-progress-label", props.hideLabel === true && "ui-visually-hidden")
        .attr("id", props.id)
        .children(props.label),
      indeterminate !== true && props.showValue === true &&
        h.span.class("ui-progress-value").attr("aria-hidden", "true").children(percentText(percent))
    ),
    h.div.class("ui-progress-track")
      .attr("role", "progressbar")
      .attr("aria-labelledby", props.id)
      .attr("aria-valuemin", "0")
      .attr("aria-valuemax", String(max))
      .attr("aria-valuenow", indeterminate ? undefined : String(now))
      .attr("aria-valuetext", indeterminate || props.valueLabel === undefined ? undefined : props.valueLabel)
      .children(
        h.div.class("ui-progress-fill").style({ width: indeterminate ? undefined : `${percent}%` })
      )
  )
}
