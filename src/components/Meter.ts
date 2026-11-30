/**
 * Meter: a measurement inside a known range, such as storage used or a
 * battery level. For a task working toward completion, use `Progress`.
 *
 * A `div` with `role="meter"` rather than `<meter>`: the native meter paints
 * its zones with browser-specific shadow parts, so it can't share the 6px
 * rounded track with `Progress`. The fill follows the native low/high/optimum
 * rules: values in the optimum zone use the primary colour, the next zone
 * `warn`, and the far zone `danger`. A value outside the range is clamped.
 *
 * ```ts
 * Meter(h, { id: "storage", label: "Storage used", value: 75, low: 50, high: 80, optimum: 0, showValue: true })
 * ```
 */
import type { Html } from "@effect/ui/html"

export interface MeterProps {
  /** Id of the label element, which also names the meter with `aria-labelledby`. Unique on the page. */
  readonly id: string
  /** What is measured: "Storage used". */
  readonly label: string
  /** The reading, between `min` and `max`. */
  readonly value: number
  /** The low end of the range. Defaults to 0. */
  readonly min?: number | undefined
  /** The high end of the range. Defaults to 100. */
  readonly max?: number | undefined
  /** Below this is the low end of the range. Defaults to `min`. */
  readonly low?: number | undefined
  /** Above this is the high end of the range. Defaults to `max`. */
  readonly high?: number | undefined
  /** Where the best reading sits, which colours the zones. Defaults to the middle of `low` and `high`. */
  readonly optimum?: number | undefined
  /** Hide the label visually; it still names the meter for screen readers. */
  readonly hideLabel?: boolean | undefined
  /** Show the formatted value, such as "75%", at the right of the label row. */
  readonly showValue?: boolean | undefined
  /** What a screen reader announces instead of the percentage, such as "750 of 1,000 requests". */
  readonly valueLabel?: string | undefined
  /** The bar height: 6px, or 4px with `sm`. */
  readonly size?: "sm" | "md" | undefined
}

type MeterZone = "optimum" | "warn" | "danger"

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(Number.isFinite(value) ? value : min, min), max)

const percentOf = (value: number, min: number, max: number) =>
  max > min ? (value - min) / (max - min) * 100 : 0

const percentText = (percent: number) => `${Math.round(percent)}%`

/** Which zone the reading falls in, as a native meter decides it. */
const zoneOf = (
  value: number,
  low: number,
  high: number,
  optimum: number
): MeterZone => {
  if (optimum < low) return value < low ? "optimum" : value < high ? "warn" : "danger"
  if (optimum > high) return value > high ? "optimum" : value > low ? "warn" : "danger"
  return value >= low && value <= high ? "optimum" : "warn"
}

export const Meter = <Msg>(h: Html.H<Msg>, props: MeterProps) => {
  const min = props.min ?? 0
  const max = props.max ?? 100
  const span = max > min ? max - min : 0
  const now = span === 0 ? min : clamp(props.value, min, max)
  const percent = percentOf(now, min, max)
  const low = props.low ?? min
  const high = props.high ?? max
  const optimum = props.optimum ?? (low + high) / 2
  return h.div.class("ui-meter", props.size === "sm" && "is-sm").children(
    h.div.class("ui-meter-header").children(
      h.span.class("ui-meter-label", props.hideLabel === true && "ui-visually-hidden")
        .attr("id", props.id)
        .children(props.label),
      props.showValue === true &&
        h.span.class("ui-meter-value").attr("aria-hidden", "true").children(percentText(percent))
    ),
    h.div.class("ui-meter-track")
      .attr("role", "meter")
      .attr("aria-labelledby", props.id)
      .attr("aria-valuemin", String(min))
      .attr("aria-valuemax", String(max))
      .attr("aria-valuenow", String(now))
      .attr("aria-valuetext", props.valueLabel)
      .children(
        h.div.class("ui-meter-fill", `is-${zoneOf(now, low, high, optimum)}`).style({ width: `${percent}%` })
      )
  )
}
