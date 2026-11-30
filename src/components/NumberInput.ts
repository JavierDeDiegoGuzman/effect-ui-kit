/**
 * NumberInput: a number field with − and + buttons.
 *
 * Built on a native text `<input inputmode="decimal">` with
 * `role="spinbutton"`, not `type="number"`, so ordinary text editing works
 * without the wheel and parsing quirks of a number input. Typing sends
 * nothing to the app until the edit is committed, on Enter or when focus
 * leaves: the text is parsed (`,` or `.` as the decimal separator, full-width
 * digits and the format's symbols included), clamped to `min` and `max` and
 * rounded to the step's decimals. The arrow keys, Page Up and Page Down, Home
 * and End and the − / + buttons step it; the buttons stay out of the Tab
 * order because the focused input gives the same steps. Controlled: `value`
 * comes from the model (`null` shows an empty field) and `onChange` returns
 * the message to send.
 *
 * The app never stores the text being typed: it lives in `NumberInputControl`,
 * a component whose Model holds it, as Combobox holds its query. A fully
 * controlled input would otherwise get the committed value back on every
 * keystroke. `NumberInput` is the view helper apps call; a test or an app that
 * places the field as a child component calls `NumberInputControl` itself.
 *
 * ```ts
 * NumberInput(h, {
 *   id: "quantity",
 *   label: "Quantity",
 *   value: model.quantity,
 *   min: 1,
 *   max: 10,
 *   onChange: (value) => Message.UpdatedQuantity({ value })
 * })
 * ```
 */
import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Field, fieldControlAttributes } from "./Field.ts"

/** The bounds and the step a number field moves by. */
export interface NumberInputRange {
  /** The lowest value; typed values and steps stop here. */
  readonly min?: number | undefined
  /** The highest value; typed values and steps stop here. */
  readonly max?: number | undefined
  /** How far one arrow key, Page Up or Page Down, or a step button moves. */
  readonly step: number
}

export interface NumberInputProps<Msg> {
  /** Links the label, the description and the error to the control. */
  readonly id: string
  /** What the field sets. It names the control for screen readers. */
  readonly label: string
  /** Hide the label visually; it still names the control for screen readers. */
  readonly hideLabel?: boolean | undefined
  /** The value, or `null` for an empty field. */
  readonly value: number | null
  /** The message to send with the new value, or `null` when the field is emptied. */
  readonly onChange: (value: number | null) => Msg
  /** The lowest value. Typed values and steps stop here. */
  readonly min?: number | undefined
  /** The highest value. Typed values and steps stop here. */
  readonly max?: number | undefined
  /** How far one arrow key and a step button moves. Defaults to 1. */
  readonly step?: number | undefined
  /** How far Shift with an arrow, Page Up or Page Down moves. Defaults to ten steps. */
  readonly largeStep?: number | undefined
  /** One line under the control, linked with `aria-describedby`. */
  readonly description?: string | undefined
  /** Shown in `--ui-danger`, linked with `aria-describedby`, and marks the control invalid. */
  readonly error?: string | undefined
  readonly disabled?: boolean | undefined
  /** Adds a visual `*`; the control itself carries `required`. */
  readonly required?: boolean | undefined
  /** The name the number is submitted under, unformatted. */
  readonly name?: string | undefined
  /** How the value shows in the field and as `aria-valuetext`. Defaults to `String`. */
  readonly format?: ((value: number) => string) | undefined
  readonly decrementLabel?: string | undefined
  readonly incrementLabel?: string | undefined
}

/** The options `commitValue` reads. */
export interface CommitNumberOptions extends NumberInputRange {
  /** The value to keep when the text can't be read or the field must not empty. */
  readonly value: number | null
  readonly required?: boolean | undefined
}

/** Limits `value` to `min` and `max`, backwards or forwards. */
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

/**
 * How many decimals one step needs, such as 2 for `0.01`. Handles the
 * exponent `String` writes for very small numbers.
 */
export const decimalsOf = (value: number): number => {
  if (!Number.isFinite(value) || Number.isInteger(value)) return 0
  const [mantissa = "0", exponent = "0"] = String(value).toLowerCase().split("e")
  return Math.max(0, (mantissa.split(".")[1] ?? "").length - Number(exponent))
}

/** Rounds `value` to `decimals` decimal places. */
export const roundTo = (value: number, decimals: number): number =>
  Number(value.toFixed(Math.min(Math.max(decimals, 0), 100)))

const fullWidth = /[\uFF10-\uFF19\uFF0C\uFF0E\uFF0B\uFF0D]/g
const minusSigns = /[\u2212\u2012\u2013\uFE63]/g
const halfWidth = (char: string) => String.fromCharCode(char.charCodeAt(0) - 0xfee0)

/**
 * Reads a number from typed text, or `null` when it holds none.
 *
 * Accepts `,` or `.` as the decimal separator, full-width digits and the
 * minus sign, and drops the format's symbols such as `€` wherever they sit.
 * A repeated separator whose groups are three digits long is grouping.
 */
export const parseNumber = (text: string): number | null => {
  const plain = text
    .replace(minusSigns, "-")
    .replace(fullWidth, halfWidth)
    .replace(/[^0-9.,+-]/g, "")
  if (!/[0-9]/.test(plain)) return null
  const negative = plain.startsWith("-") || plain.endsWith("-")
  const digits = plain.replace(/[+-]/g, "")
  const separators = digits.match(/[.,]/g) ?? []
  let whole = digits
  if (separators.length > 0) {
    const separator = separators[separators.length - 1]!
    const [head = "", ...rest] = digits.split(separator)
    const last = rest[rest.length - 1] ?? ""
    const groups = rest.slice(0, -1)
    const grouping = rest.length > 1 && last.length === 3 &&
      groups.every((group) => group.length === 3)
    whole = grouping
      ? digits.replace(/[.,]/g, "")
      : `${(head + groups.join("")).replace(/[.,]/g, "")}.${last}`
  }
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(whole)) return null
  const value = Number(`${negative && whole !== "0" ? "-" : ""}${whole}`)
  return Number.isFinite(value) ? value : null
}

/**
 * The value `amount` away from `value`, in integer units of the step's
 * decimals so `0.1 + 0.2` gives `0.3`, kept between `min` and `max`. An empty
 * field (`null`) starts from `min`, or from zero without one.
 */
export const stepValue = (value: number | null, amount: number, range: NumberInputRange): number => {
  const min = range.min ?? -Infinity
  const max = range.max ?? Infinity
  const decimals = Math.max(decimalsOf(range.step), decimalsOf(amount), decimalsOf(range.min ?? 0))
  const scale = 10 ** decimals
  const start = value ?? range.min ?? 0
  const units = Math.round(start * scale) + Math.round(amount * scale)
  return clamp(roundTo(units / scale, decimals), min, max)
}

/**
 * The value typed text asks for, or the value to keep when the text is not
 * a number: `null` for empty text unless the field is `required`, else
 * `options.value`. A number is clamped to `min` and `max` and rounded to the
 * step's decimals.
 */
export const commitValue = (text: string, options: CommitNumberOptions): number | null => {
  if (text.trim() === "") return options.required === true ? options.value : null
  const parsed = parseNumber(text)
  if (parsed === null) return options.value
  const decimals = Math.max(decimalsOf(options.step), decimalsOf(options.min ?? 0))
  return clamp(roundTo(parsed, decimals), options.min ?? -Infinity, options.max ?? Infinity)
}

/** A function prop, such as `format`: the app owns it, so it has no Schema of its own. */
const FormatSchema = Schema.declare(
  (value: unknown): value is (value: number) => string => typeof value === "function",
  { expected: "a function from a number to a string" }
)

/** The props of `NumberInputControl`: `NumberInputProps` without the message. */
export const NumberInputControlProps = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  hideLabel: Schema.optional(Schema.Boolean),
  /** The value, or `null` for an empty field. */
  value: Schema.NullOr(Schema.Number),
  min: Schema.optional(Schema.Number),
  max: Schema.optional(Schema.Number),
  /** Defaults to 1. */
  step: Schema.optional(Schema.Number),
  /** Defaults to ten steps. */
  largeStep: Schema.optional(Schema.Number),
  description: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
  disabled: Schema.optional(Schema.Boolean),
  required: Schema.optional(Schema.Boolean),
  /** Submitted under this name, as a hidden input holding the plain number. */
  name: Schema.optional(Schema.String),
  /** Defaults to `String`. */
  format: Schema.optional(FormatSchema),
  /** Defaults to "Decrease". */
  decrementLabel: Schema.optional(Schema.String),
  /** Defaults to "Increase". */
  incrementLabel: Schema.optional(Schema.String)
})
export type NumberInputControlProps = typeof NumberInputControlProps.Type

export const NumberInputControlModel = Schema.Struct({
  /** The text being typed, or `null` when the input shows the committed value. */
  draft: Schema.NullOr(Schema.String)
})
export type NumberInputControlModel = typeof NumberInputControlModel.Type

export const NumberInputControlMessage = UiSchema.TaggedEnum({
  /** The input holds new text; it commits when the edit ends. */
  TypedText: { text: Schema.String },
  /** The user committed a value with a key, the buttons or an edit. */
  PickedValue: { value: Schema.NullOr(Schema.Number) }
})
export type NumberInputControlMessage = typeof NumberInputControlMessage.Type

export const NumberInputControlEvents = UiSchema.TaggedEnum({
  /** The user committed a value: typed, stepped or emptied. */
  Committed: { value: Schema.NullOr(Schema.Number) }
})
export type NumberInputControlEvents = typeof NumberInputControlEvents.Type

const StepButton = <Msg>(
  h: Html.H<Msg>,
  props: {
    readonly className: string
    readonly label: string
    readonly glyph: string
    readonly controls: string
    readonly disabled: boolean
    readonly onPress: Msg
  }
) =>
  h.button
    .class("ui-numberinput-button", props.className)
    .attr("type", "button")
    .attr("tabindex", "-1")
    .attr("aria-label", props.label)
    .attr("aria-controls", props.controls)
    .disabled(props.disabled)
    .on("click", () => props.onPress)
    .children(h.span.class("ui-numberinput-glyph").attr("aria-hidden", "true").children(props.glyph))

/**
 * The field as a child component: it owns the text being typed, as Combobox
 * owns its query. Apps call `NumberInput`; a scene test or an app that wants
 * the field's Model to survive calls this one directly.
 */
export const NumberInputControl = Html.component({
  name: "NumberInputControl",
  props: NumberInputControlProps,
  model: NumberInputControlModel,
  message: NumberInputControlMessage,
  events: NumberInputControlEvents,
  restore: false
}).make({
  init: () => ({ draft: null }),
  update: ($, message) =>
    NumberInputControlMessage.match(message, {
      TypedText: ({ text }) => $.evolve({ draft: text }),
      PickedValue: ({ value }) =>
        $.evolve({ draft: null }).emit(NumberInputControlEvents.Committed({ value }))
    }),
  view: (h, model) => {
    const props = h.props
    const value = props.value
    const step = props.step ?? 1
    const largeStep = props.largeStep ?? step * 10
    const format = props.format ?? String
    const range: NumberInputRange = { min: props.min, max: props.max, step }
    const disabled = props.disabled === true
    const text = model.draft ?? (value === null ? "" : format(value))
    const picked = (next: number | null) => NumberInputControlMessage.PickedValue({ value: next })
    const atEnd = (direction: 1 | -1) => value !== null && stepValue(value, direction * step, range) === value
    return Field(h, {
      id: props.id,
      label: props.label,
      hideLabel: props.hideLabel,
      description: props.description,
      error: props.error,
      required: props.required,
      children: [
        h.div
          .class("ui-numberinput", disabled && "is-disabled")
          .children(
            StepButton(h, {
              className: "is-decrement",
              label: props.decrementLabel ?? "Decrease",
              glyph: "−",
              controls: props.id,
              disabled: disabled || atEnd(-1),
              onPress: picked(stepValue(value, -step, range))
            }),
            h.input
              .class("ui-numberinput-input")
              .attr("type", "text")
              .attr("inputmode", "decimal")
              .attr("role", "spinbutton")
              .attrs(
                fieldControlAttributes({ id: props.id, description: props.description, error: props.error })
              )
              .attr("autocomplete", "off")
              .attr("required", props.required === true ? "" : undefined)
              .attr("aria-valuenow", value === null ? undefined : String(value))
              .attr("aria-valuemin", props.min === undefined ? undefined : String(props.min))
              .attr("aria-valuemax", props.max === undefined ? undefined : String(props.max))
              .attr("aria-valuetext", value === null ? undefined : format(value))
              .value(text)
              .disabled(disabled)
              .on(
                "input",
                ({ value: typed, composing }) =>
                  composing ? undefined : NumberInputControlMessage.TypedText({ text: typed })
              )
              .on(
                "change",
                ({ value: typed }) =>
                  picked(
                    commitValue(typed, {
                      value,
                      min: props.min,
                      max: props.max,
                      step,
                      required: props.required
                    })
                  )
              )
              .on(
                "keydown",
                ({ key, shift, ctrl, alt, meta, composing }) => {
                  if (composing || ctrl || meta || alt) return undefined
                  switch (key) {
                    case "ArrowUp":
                      return picked(stepValue(value, shift ? largeStep : step, range))
                    case "ArrowDown":
                      return picked(stepValue(value, shift ? -largeStep : -step, range))
                    case "PageUp":
                      return picked(stepValue(value, largeStep, range))
                    case "PageDown":
                      return picked(stepValue(value, -largeStep, range))
                    case "Home":
                      return props.min === undefined ? undefined : picked(props.min)
                    case "End":
                      return props.max === undefined ? undefined : picked(props.max)
                    default:
                      return undefined
                  }
                },
                { preventDefault: true }
              ),
            StepButton(h, {
              className: "is-increment",
              label: props.incrementLabel ?? "Increase",
              glyph: "+",
              controls: props.id,
              disabled: disabled || atEnd(1),
              onPress: picked(stepValue(value, step, range))
            }),
            props.name !== undefined &&
              h.input.attr("type", "hidden").attr("name", props.name).value(value === null ? "" : String(value))
          )
      ]
    })
  }
})

export const NumberInput = <Msg>(h: Html.H<Msg>, props: NumberInputProps<Msg>) =>
  NumberInputControl(h, {
    key: props.id,
    props: {
      id: props.id,
      label: props.label,
      hideLabel: props.hideLabel,
      value: props.value,
      min: props.min,
      max: props.max,
      step: props.step,
      largeStep: props.largeStep,
      description: props.description,
      error: props.error,
      disabled: props.disabled,
      required: props.required,
      name: props.name,
      format: props.format,
      decrementLabel: props.decrementLabel,
      incrementLabel: props.incrementLabel
    },
    onEmit: {
      Committed: ({ value }) => props.onChange(value)
    }
  })
