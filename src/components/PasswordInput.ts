/**
 * PasswordInput: a password field with a button that shows and hides what is
 * typed.
 *
 * Built on a native `<input type="password">`, which becomes `type="text"`
 * while the password is shown, and a native toggle `button` with
 * `aria-pressed`, so focus, keyboard, password managers and screen readers
 * work with no script. The button keeps its name when pressed; `aria-pressed`
 * says whether the password is shown. Controlled: `value` and `visible` come
 * from the model, and `onInput` and `onVisibleChange` return the messages to
 * send.
 *
 * A pointer press on the toggle cancels its `pointerdown`, so focus and the
 * caret stay in the input; a press from the keyboard keeps focus on the
 * toggle. Enter in the input sends `onEnter` and never presses the toggle.
 */
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Field, fieldControlAttributes } from "./Field.ts"

export interface PasswordInputProps<Msg> {
  /** Links the label, the description and the error to the input. */
  readonly id: string
  readonly label: string
  /** Hide the label visually; it still names the field for screen readers. */
  readonly hideLabel?: boolean | undefined
  readonly value: string
  /** The message to send with the new value. */
  readonly onInput: (value: string) => Msg
  readonly visible: boolean
  /** The message to send with the new visibility. */
  readonly onVisibleChange: (visible: boolean) => Msg
  /** One line under the control, linked with `aria-describedby`. */
  readonly description?: string | undefined
  /** Shown in `--ui-danger`, linked with `aria-describedby`, and marks the field invalid. */
  readonly error?: string | undefined
  readonly disabled?: boolean | undefined
  /** The value can be read but not edited; the toggle still shows and hides it. */
  readonly readonly?: boolean | undefined
  readonly required?: boolean | undefined
  readonly name?: string | undefined
  /** `current-password` by default, for signing in; use `new-password` for sign-up. */
  readonly autocomplete?: string | undefined
  readonly placeholder?: string | undefined
  /** The message to send when Enter is pressed in the input. */
  readonly onEnter?: Msg | undefined
  /** The toggle's accessible name. Stays the same when pressed. */
  readonly toggleLabel?: string | undefined
}

/**
 * An eye while the password is hidden, and an eye with a slash while it is
 * shown. Decorative: the button's name says what pressing it does.
 */
const Icon = <Msg>(h: Html.H<Msg>, visible: boolean): View.Content<Msg> => {
  const svg = h.svg.class("ui-passwordinput-icon").attrs({
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "2",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true"
  })
  return visible
    ? svg.children(
      h.path.attr("d", "M9.88 9.88a3 3 0 1 0 4.24 4.24"),
      h.path.attr("d", "M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"),
      h.path.attr("d", "M6.61 6.61A13.53 13.53 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61"),
      h.line.attrs({ x1: "2", y1: "2", x2: "22", y2: "22" })
    )
    : svg.children(
      h.path.attr("d", "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"),
      h.circle.attrs({ cx: "12", cy: "12", r: "3" })
    )
}

/** One bordered box: the input, then the toggle at its right. */
const Box = <Msg>(h: Html.H<Msg>, props: PasswordInputProps<Msg>): View.Content<Msg> =>
  h.div.class(
    "ui-passwordinput",
    props.error !== undefined && "is-error",
    props.disabled === true && "is-disabled"
  ).children(
    h.input.class("ui-passwordinput-input")
      .attr("type", props.visible ? "text" : "password")
      .attrs(fieldControlAttributes({ id: props.id, description: props.description, error: props.error }))
      .attr("name", props.name)
      .attr("autocomplete", props.autocomplete ?? "current-password")
      .attr("autocapitalize", "none")
      .attr("spellcheck", "false")
      .attr("placeholder", props.placeholder)
      .attr("required", props.required === true ? "" : undefined)
      .attr("readonly", props.readonly === true ? "" : undefined)
      .value(props.value)
      .disabled(props.disabled === true)
      .on("input", ({ value }) => props.onInput(value))
      .on(
        "keydown",
        ({ key, composing }) => key === "Enter" && !composing ? props.onEnter : undefined,
        { preventDefault: true }
      ),
    h.button.class("ui-passwordinput-toggle")
      .attr("type", "button")
      .attr("aria-label", props.toggleLabel ?? "Show password")
      .attr("aria-pressed", props.visible ? "true" : "false")
      .attr("aria-controls", props.id)
      .disabled(props.disabled === true)
      // A pointer press must not take focus or the caret from the input.
      .on("pointerdown", () => undefined, { preventDefault: "always" })
      .on("click", () => props.onVisibleChange(!props.visible))
      .children(Icon(h, props.visible))
  )

/**
 * A password field with a show/hide toggle, a label, a description and an
 * error. Controlled: `value` and `visible` come from the model, and
 * `onInput` and `onVisibleChange` return the messages to send.
 */
export const PasswordInput = <Msg>(h: Html.H<Msg>, props: PasswordInputProps<Msg>) =>
  Field(h, {
    id: props.id,
    label: props.label,
    hideLabel: props.hideLabel,
    description: props.description,
    error: props.error,
    required: props.required,
    children: [Box(h, props)]
  })
