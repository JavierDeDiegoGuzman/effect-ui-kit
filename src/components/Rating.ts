/**
 * Rating: a score picked from a row of stars, whole or in half steps.
 *
 * Built on a native `fieldset` (named by its `legend`) with one native radio
 * per score sharing one `name`, so the group gets a single Tab stop, the
 * arrow keys move and check by a step, disabled stars are skipped and screen
 * readers announce each star as a radio. The inputs are hidden visually and
 * each star draws the shape with an outline and a clipped fill. Hovering a
 * star previews the score up to it with CSS alone: no state, no messages.
 * A read-only rating keeps no radios and is one `img` named by its score.
 * Controlled: `value` is the checked score (`null` checks none) and
 * `onChange` returns the message to send; a deselectable rating sends `null`
 * from a click or Space on the checked star.
 */
import type { Html } from "@effect/ui/html"

export type RatingSize = "sm" | "md" | "lg"

export interface RatingProps<Msg> {
  /** Shared by every radio, so they form one group and get one Tab stop. */
  readonly name: string
  /** The question the rating answers. Names the group for screen readers. */
  readonly legend: string
  /** Hide the legend visually; it still names the group for screen readers. */
  readonly hideLegend?: boolean | undefined
  /** The checked score, or `null` when nothing is checked. */
  readonly value: number | null
  /** The message to send with the newly checked score, or `null` when cleared. */
  readonly onChange: (value: number | null) => Msg
  /** How many stars there are. Defaults to 5. */
  readonly max?: number | undefined
  /** Split every star in two: the scores step by 0.5. */
  readonly half?: boolean | undefined
  /** Show the score with no radios: one image named like "4.5 out of 5 stars". */
  readonly readonly?: boolean | undefined
  readonly disabled?: boolean | undefined
  /** A click or Space on the checked star clears the score. */
  readonly deselectable?: boolean | undefined
  /** The star's size: 16, 20 or 28 pixels. Defaults to `md`. */
  readonly size?: RatingSize | undefined
  /** Names each star's radio, such as "3 stars". Defaults to that for every score. */
  readonly valueLabel?: ((value: number) => string) | undefined
}

/** The star's outline in a 24 by 24 box. */
const STAR_PATH =
  "M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"

const defaultLabel = (value: number) => `${value} ${value === 1 ? "star" : "stars"}`

/** How much of `star` the score covers: 0, 0.5 or 1. */
const fillOf = (value: number | null, star: number): number => {
  if (value === null) return 0
  if (value >= star) return 1
  return value >= star - 0.5 ? 0.5 : 0
}

const scoreLabel = (value: number | null, max: number) =>
  value === null
    ? "No rating"
    : `${value} out of ${max} ${max === 1 ? "star" : "stars"}`

const outline = <Msg>(h: Html.H<Msg>) =>
  h.svg.class("ui-rating-icon ui-rating-outline").attr("viewBox", "0 0 24 24").attr("aria-hidden", "true")
    .children(
      h.path.attr("d", STAR_PATH).attr("fill", "none").attr("stroke", "currentColor")
        .attr("stroke-width", "1.5").attr("stroke-linejoin", "round")
    )

const filled = <Msg>(h: Html.H<Msg>) =>
  h.svg.class("ui-rating-icon").attr("viewBox", "0 0 24 24").attr("aria-hidden", "true").children(
    h.path.attr("d", STAR_PATH).attr("fill", "currentColor")
  )

export const Rating = <Msg>(h: Html.H<Msg>, props: RatingProps<Msg>) => {
  const max = props.max ?? 5
  const half = props.half === true
  const valueLabel = props.valueLabel ?? defaultLabel
  const stars = Array.from({ length: max }, (_, index) => index + 1)

  const star = (index: number) => {
    const fill = fillOf(props.value, index)
    const scores = half ? [index - 0.5, index] : [index]
    return h.span
      .class("ui-rating-star", fill === 1 && "is-full", fill === 0.5 && "is-half")
      .children(
        h.span.class("ui-rating-fill").attr("aria-hidden", "true").children(filled(h)),
        outline(h),
        props.readonly === true
          ? undefined
          : scores.map((score) => {
            const checked = props.value === score
            return h.label
              .class("ui-rating-hit", half && (score === index ? "is-right" : "is-left"))
              .children(
                h.input
                  .class("ui-rating-input")
                  .attr("type", "radio")
                  .attr("name", props.name)
                  .attr("value", String(score))
                  .attr("aria-label", valueLabel(score))
                  .checked(checked)
                  .disabled(props.disabled === true)
                  .on("change", ({ checked: next }) => next ? props.onChange(score) : undefined)
                  // A checked radio can't be unchecked natively: the app clears it.
                  .on(
                    "click",
                    () => props.deselectable === true && checked ? props.onChange(null) : undefined
                  )
                  .on(
                    "keydown",
                    ({ key }) =>
                      props.deselectable === true && checked && key === " "
                        ? props.onChange(null)
                        : undefined,
                    { preventDefault: true }
                  )
              )
          })
      )
  }

  const readonly = props.readonly === true

  return h.fieldset
    .class(
      "ui-rating",
      `is-${props.size ?? "md"}`,
      readonly && "is-readonly",
      props.disabled === true && "is-disabled",
      props.hideLegend === true && "is-legend-hidden"
    )
    .disabled(props.disabled === true && !readonly)
    .children(
      h.legend
        .class("ui-rating-legend", props.hideLegend === true && "ui-visually-hidden")
        .children(props.legend),
      readonly
        ? h.div
          .class("ui-rating-stars", "is-static")
          .attr("role", "img")
          .attr("aria-label", scoreLabel(props.value, max))
          .children(stars.map(star))
        : h.div.class("ui-rating-stars").children(stars.map(star))
    )
}
