/**
 * Slider and RangeSlider: pick one number, or two ends of a range, along a
 * scale.
 *
 * Built on native `<input type="range">`, so the slider role, the arrow keys,
 * Page Up and Page Down, Home and End, dragging, focus, forms and screen
 * readers work with no script. The input keeps the value in the model and
 * sends every change with `onChange` as it happens, not only when the drag
 * ends. `appearance: none` and the track and thumb pseudo-elements draw the
 * black and white look. `RangeSlider` overlays two range inputs, each named by
 * its own `labels` entry, so either thumb can be dragged or focused on its
 * own; a thumb never passes the other.
 *
 * ```ts
 * Slider(h, { id: "volume", label: "Volume", value: model.volume, showValue: true, onChange: (value) => Message.MovedVolume({ value }) })
 * RangeSlider(h, {
 *   id: "price",
 *   label: "Price",
 *   values: [model.low, model.high],
 *   labels: ["Minimum price", "Maximum price"],
 *   valueLabel: (value) => `${value} €`,
 *   onChange: ([low, high]) => Message.MovedPrice({ low, high })
 * })
 * ```
 */
import type { Html } from "@effect/ui/html"
import { Field, fieldControlAttributes } from "./Field.ts"

/** A labelled point under the track, such as "50". */
export interface SliderMark {
  readonly value: number
  readonly label: string
}

/** The parts `Slider` and `RangeSlider` share. */
interface SliderCommonProps<Msg> {
  /** Links the label, the description and the error to the control. */
  readonly id: string
  /** What the slider sets. It names the control for screen readers. */
  readonly label: string
  /** Hide the label visually; it still names the control for screen readers. */
  readonly hideLabel?: boolean | undefined
  /** The lowest value. Defaults to 0. */
  readonly min?: number | undefined
  /** The highest value. Defaults to 100. */
  readonly max?: number | undefined
  /** How far one arrow key moves. Defaults to 1. */
  readonly step?: number | undefined
  readonly disabled?: boolean | undefined
  /** One line under the control, linked with `aria-describedby`. */
  readonly description?: string | undefined
  /** Shown in `--ui-danger`, linked with `aria-describedby`, and marks the control invalid. */
  readonly error?: string | undefined
  /** Show the formatted value at the right of the label row. */
  readonly showValue?: boolean | undefined
  /** What a screen reader announces instead of the number, such as "40 %". */
  readonly valueLabel?: ((value: number) => string) | undefined
  /** Labels under the track at their positions, hidden from screen readers. */
  readonly marks?: ReadonlyArray<SliderMark> | undefined
}

export interface SliderProps<Msg> extends SliderCommonProps<Msg> {
  readonly value: number
  /** The message to send with the new value, on every step of the drag. */
  readonly onChange: (value: number) => Msg
}

export interface RangeSliderProps<Msg> extends SliderCommonProps<Msg> {
  /** The low and high ends, in that order. */
  readonly values: readonly [number, number]
  /** Names the group, and the two thumbs, such as "Price" and ["Minimum price", "Maximum price"]. */
  readonly labels: readonly [string, string]
  /** The message to send with the new ends. */
  readonly onChange: (values: readonly [number, number]) => Msg
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(Number.isFinite(value) ? value : min, min), max)

/** Where `value` sits between `min` and `max`, from 0 to 100. */
const percentOf = (value: number, min: number, max: number) =>
  max > min ? (clamp(value, min, max) - min) / (max - min) * 100 : 0

const formatValue = (valueLabel: ((value: number) => string) | undefined, value: number) =>
  valueLabel === undefined ? String(value) : valueLabel(value)

const describedBy = (
  id: string,
  description: string | undefined,
  error: string | undefined
): string | undefined => {
  const ids = [
    description === undefined ? undefined : `${id}-description`,
    error === undefined ? undefined : `${id}-error`
  ].filter((value): value is string => value !== undefined)
  return ids.length === 0 ? undefined : ids.join(" ")
}

const Marks = <Msg>(
  h: Html.H<Msg>,
  props: { readonly min: number; readonly max: number; readonly marks: ReadonlyArray<SliderMark> }
) =>
  h.div.class("ui-slider-marks").attr("aria-hidden", "true").children(
    props.marks.map((mark) => {
      const percent = percentOf(mark.value, props.min, props.max)
      return h.span.class(
        "ui-slider-mark",
        percent <= 0 && "is-start",
        percent >= 100 && "is-end"
      ).style({ left: `${percent}%` }).children(mark.label)
    })
  )

const valueRow = <Msg>(
  h: Html.H<Msg>,
  props: {
    readonly id: string
    readonly label: string
    readonly hideLabel: boolean | undefined
    readonly text: string
    readonly asLabel: boolean
  }
) =>
  h.div.class("ui-slider-row").children(
    props.asLabel
      ? h.label.class("ui-field-label", props.hideLabel === true && "ui-visually-hidden")
        .attr("for", props.id).children(props.label)
      : h.span.class("ui-field-label", props.hideLabel === true && "ui-visually-hidden")
        .attr("id", `${props.id}-label`).children(props.label),
    h.span.class("ui-slider-value").attr("aria-hidden", "true").children(props.text)
  )

const fieldMessages = <Msg>(h: Html.H<Msg>, props: SliderCommonProps<Msg>) => [
  props.description !== undefined &&
  h.p.class("ui-field-description").attr("id", `${props.id}-description`).children(props.description),
  props.error !== undefined &&
  h.p.class("ui-field-error").attr("id", `${props.id}-error`).children(props.error)
]

/**
 * One number along a scale, named by its label. Controlled: `value` comes from
 * the model and `onChange` returns the message to send.
 */
export const Slider = <Msg>(h: Html.H<Msg>, props: SliderProps<Msg>) => {
  const min = props.min ?? 0
  const max = props.max ?? 100
  const value = clamp(props.value, min, max)
  const control = h.div.class("ui-slider-control").children(
    h.input.class("ui-slider-input")
      .attr("type", "range")
      .attr("min", String(min))
      .attr("max", String(max))
      .attr("step", String(props.step ?? 1))
      .attr("aria-valuetext", props.valueLabel === undefined ? undefined : props.valueLabel(value))
      .style({ "--ui-slider-fill": `${percentOf(value, min, max)}%` })
      .attrs(fieldControlAttributes({ id: props.id, description: props.description, error: props.error }))
      .value(String(value))
      .disabled(props.disabled === true)
      .on("input", ({ value }) => {
        const next = Number(value)
        return Number.isFinite(next) ? props.onChange(clamp(next, min, max)) : undefined
      }),
    props.marks !== undefined && props.marks.length > 0 &&
      Marks(h, { min, max, marks: props.marks })
  )
  if (props.showValue !== true) {
    return Field(h, {
      id: props.id,
      label: props.label,
      hideLabel: props.hideLabel,
      description: props.description,
      error: props.error,
      children: [control]
    })
  }
  return h.div.class("ui-field", props.error !== undefined && "is-error").children(
    valueRow(h, {
      id: props.id,
      label: props.label,
      hideLabel: props.hideLabel,
      text: formatValue(props.valueLabel, value),
      asLabel: true
    }),
    control,
    fieldMessages(h, props)
  )
}

/**
 * Two ends of a range, each on its own native range input so either thumb can
 * be focused and moved, and neither passes the other. The group is named by
 * `label`; each thumb by its own entry in `labels`. Controlled: `values` comes
 * from the model and `onChange` returns the message to send.
 */
export const RangeSlider = <Msg>(h: Html.H<Msg>, props: RangeSliderProps<Msg>) => {
  const min = props.min ?? 0
  const max = props.max ?? 100
  const step = props.step ?? 1
  const low = clamp(props.values[0], min, max)
  const high = clamp(props.values[1], min, max)
  const start = Math.min(low, high)
  const end = Math.max(low, high)
  const described = describedBy(props.id, props.description, props.error)
  const invalid = props.error === undefined ? undefined : "true"
  const thumb = (index: 0 | 1, value: number, other: number) =>
    h.input.class("ui-slider-input", "ui-range-slider-input")
      .attr("type", "range")
      .attr("min", String(min))
      .attr("max", String(max))
      .attr("step", String(step))
      .attr("aria-label", props.labels[index])
      .attr("aria-valuetext", props.valueLabel === undefined ? undefined : props.valueLabel(value))
      .attr("aria-describedby", described)
      .attr("aria-invalid", invalid)
      .value(String(value))
      .disabled(props.disabled === true)
      .on("input", ({ value: raw }) => {
        const next = Number(raw)
        if (!Number.isFinite(next)) return undefined
        // Each thumb stops at the other one, so the two never cross.
        const bounded = index === 0 ? Math.min(next, other) : Math.max(next, other)
        const moved = clamp(bounded, min, max)
        return props.onChange(index === 0 ? [moved, high] : [low, moved])
      })
  return h.div
    .class("ui-field", "ui-slider", "ui-range-slider", props.error !== undefined && "is-error")
    .attr("role", "group")
    .attr("aria-labelledby", `${props.id}-label`)
    .attr("aria-describedby", described)
    .attr("aria-invalid", invalid)
    .children(
      valueRow(h, {
        id: props.id,
        label: props.label,
        hideLabel: props.hideLabel,
        text: `${formatValue(props.valueLabel, low)} – ${formatValue(props.valueLabel, high)}`,
        asLabel: false
      }),
      h.div.class("ui-slider-control", "ui-range-slider-control").children(
        h.div.class("ui-range-slider-rail").attr("aria-hidden", "true"),
        h.div.class("ui-range-slider-fill").attr("aria-hidden", "true").style({
          left: `${percentOf(start, min, max)}%`,
          right: `${100 - percentOf(end, min, max)}%`
        }),
        thumb(0, low, high),
        thumb(1, high, low)
      ),
      props.marks !== undefined && props.marks.length > 0 &&
        Marks(h, { min, max, marks: props.marks }),
      fieldMessages(h, props)
    )
}
