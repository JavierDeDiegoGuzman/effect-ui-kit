/**
 * OtpInput: a one-time code drawn as N slots over one native input.
 *
 * The native `<input>` holds the whole code, so screen readers hear one field
 * and paste, undo, autofill and form submission work with no script. The slots
 * are drawn under it and hidden from assistive technology; they only show the
 * characters of `value` and the slot typing goes to while the field has focus.
 *
 * Controlled: `value` comes from the model and `onChange` returns the message
 * to send. When a change fills every slot, `onComplete` (if given) is sent
 * instead of `onChange`: store the value in both handlers. Typed, pasted or
 * autofilled text is normalised with `normalizeCode`, so characters the pattern
 * rejects are dropped and the code never exceeds `length`.
 */
import type { Html } from "@effect/ui/html"
import { Field, fieldControlAttributes } from "./Field.ts"

/** Which characters the field keeps. `alphanumeric` also uppercases them. */
export type OtpInputPattern = "digits" | "alphanumeric"

export interface OtpInputProps<Msg> {
  /** The control's `id`. The description and the error use it as their prefix. */
  readonly id: string
  readonly label: string
  /** Hide the label visually; it still names the field for screen readers. */
  readonly hideLabel?: boolean | undefined
  /** The code, one character per slot. */
  readonly value: string
  /** The message to send with the new value. */
  readonly onChange: (value: string) => Msg
  /** How many slots, and how many characters the code takes. Defaults to 6. */
  readonly length?: number | undefined
  /** What the code accepts. Defaults to `digits`. */
  readonly pattern?: OtpInputPattern | undefined
  /**
   * The message to send instead of `onChange` when a change fills every slot.
   * Store the value here too: this handler replaces `onChange` for that change.
   */
  readonly onComplete?: ((value: string) => Msg) | undefined
  /** One line under the control, linked with `aria-describedby`. */
  readonly description?: string | undefined
  /** Shown in `--ui-danger`, linked with `aria-describedby`, and marks the field invalid. */
  readonly error?: string | undefined
  readonly disabled?: boolean | undefined
  /** The name the code is submitted under. */
  readonly name?: string | undefined
  /** Draw a gap with a dash after every N slots, such as `3` for "123 – 456". */
  readonly groupSize?: number | undefined
}

/** The default number of slots. */
const defaultLength = 6

/**
 * Keeps only the characters the pattern accepts, uppercases an alphanumeric
 * code and cuts the result to `length`. `"123-456"` with `digits` gives
 * `"123456"`.
 */
export const normalizeCode = (
  text: string,
  pattern: OtpInputPattern,
  length: number
): string => {
  const kept = pattern === "digits"
    ? text.replace(/[^0-9]/gu, "")
    : text.toUpperCase().replace(/[^0-9A-Z]/gu, "")
  return kept.slice(0, length)
}

/** The slot that typing goes to: the first empty one, or the last when full. */
const activeIndex = (value: string, length: number): number =>
  Math.min(value.length, length - 1)

export const OtpInput = <Msg>(h: Html.H<Msg>, props: OtpInputProps<Msg>) => {
  const length = Math.max(1, props.length ?? defaultLength)
  const pattern = props.pattern ?? "digits"
  const groupSize = props.groupSize !== undefined && props.groupSize > 0 ? props.groupSize : undefined
  const active = activeIndex(props.value, length)
  const slots = Array.from({ length }, (_, index) => {
    const slot = h.span
      .class("ui-otp-slot", index === active && "is-active")
      .children(props.value.charAt(index))
    return groupSize !== undefined && index > 0 && index % groupSize === 0
      ? [h.span.class("ui-otp-separator").children("–"), slot]
      : [slot]
  }).flat()
  return Field(h, {
    id: props.id,
    label: props.label,
    hideLabel: props.hideLabel,
    description: props.description,
    error: props.error,
    children: [
      h.div
        .class(
          "ui-otp",
          props.error !== undefined && "is-error",
          props.disabled === true && "is-disabled"
        )
        .children(
          h.div.class("ui-otp-slots").attr("aria-hidden", "true").children(slots),
          h.input
            .class("ui-otp-input")
            .attr("type", "text")
            .attrs(
              fieldControlAttributes({
                id: props.id,
                description: props.description,
                error: props.error
              })
            )
            .attr("name", props.name)
            .attr("autocomplete", "one-time-code")
            .attr("inputmode", pattern === "digits" ? "numeric" : "text")
            .attr("autocapitalize", pattern === "digits" ? undefined : "characters")
            .attr("spellcheck", "false")
            .value(props.value)
            .disabled(props.disabled === true)
            .on("input", ({ value }) => {
              const next = normalizeCode(value, pattern, length)
              return next.length === length && props.onComplete !== undefined
                ? props.onComplete(next)
                : props.onChange(next)
            })
        )
    ]
  })
}
