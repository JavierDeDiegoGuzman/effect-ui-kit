/**
 * TextField and TextArea: a native text input (or textarea) with a label, a
 * description and an error.
 *
 * The label names the control through `for`, and the description and the
 * error are linked with `aria-describedby`, so screen readers read them in
 * order. An error also sets `aria-invalid`. Controlled: `value` comes from
 * the model and `onInput` returns the message to send.
 */
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

/** What kind of text the field takes. `search` gets the searchbox role. */
export type TextFieldType = "text" | "password" | "url" | "search" | "email"

export type TextFieldSize = "sm" | "md"

/** The parts TextField and TextArea share. */
export interface TextFieldCommonProps<Msg> {
  /** Links the label, the description and the error to the control. */
  readonly id: string
  readonly label: string
  /** Hide the label visually; it still names the field for screen readers. */
  readonly hideLabel?: boolean | undefined
  readonly value: string
  /** The message to send with the new value. */
  readonly onInput: (value: string) => Msg
  readonly placeholder?: string | undefined
  /** One line under the control, linked with `aria-describedby`. */
  readonly description?: string | undefined
  /** Shown in `--ui-danger`, linked with `aria-describedby`, and marks the field invalid. */
  readonly error?: string | undefined
  readonly disabled?: boolean | undefined
  readonly autocomplete?: string | undefined
  readonly autocapitalize?: "none" | "sentences" | "words" | "characters" | undefined
  /** The message to send on Enter (TextField) or Ctrl/Cmd+Enter (TextArea, where Enter adds a line). */
  readonly onEnter?: Msg | undefined
  readonly size?: TextFieldSize | undefined
}

export interface TextFieldProps<Msg> extends TextFieldCommonProps<Msg> {
  readonly type?: TextFieldType | undefined
}

export interface TextAreaProps<Msg> extends TextFieldCommonProps<Msg> {
  readonly rows?: number | undefined
}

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

const Field = <Msg>(h: Html.H<Msg>, props: TextFieldCommonProps<Msg>, control: View.Input<Msg>) =>
  h.div.class(
    "ui-textfield",
    props.error !== undefined && "is-error",
    props.disabled === true && "is-disabled",
    (props.size ?? "md") === "sm" && "is-sm"
  ).children(
    h.label.class("ui-textfield-label", props.hideLabel === true && "ui-visually-hidden")
      .attr("for", props.id).children(props.label),
    control,
    props.description !== undefined && h.p.class("ui-textfield-description").attr("id", `${props.id}-description`)
      .children(props.description),
    props.error !== undefined && h.p.class("ui-textfield-error").attr("id", `${props.id}-error`).children(props.error)
  )

const commonAttributes = <Msg>(props: TextFieldCommonProps<Msg>): Html.Attributes => ({
  id: props.id,
  "aria-describedby": describedBy(props.id, props.description, props.error),
  "aria-invalid": props.error === undefined ? undefined : "true"
})

/**
 * A single-line text field with a label, a description and an error.
 *
 * Built on a native `<input>`, so focus, keyboard, forms and screen readers
 * work with no script. Controlled: `value` comes from the model and
 * `onInput` returns the message to send.
 */
export const TextField = <Msg>(h: Html.H<Msg>, props: TextFieldProps<Msg>) =>
  Field(
    h,
    props,
    h.input.class("ui-textfield-input")
      .attr("type", props.type ?? "text")
      .attrs(commonAttributes(props))
      .attr("placeholder", props.placeholder)
      .attr("autocomplete", props.autocomplete)
      .attr("autocapitalize", props.autocapitalize)
      .value(props.value)
      .disabled(props.disabled === true)
      .on("input", ({ value }) => props.onInput(value))
      .on(
        "keydown",
        ({ key, composing }) => key === "Enter" && !composing ? props.onEnter : undefined,
        { preventDefault: true }
      )
  )

/**
 * A multi-line text field: a native `<textarea>` with a label, a description
 * and an error, sized with `rows`.
 */
export const TextArea = <Msg>(h: Html.H<Msg>, props: TextAreaProps<Msg>) =>
  Field(
    h,
    props,
    h.textarea.class("ui-textarea-input")
      .attrs(commonAttributes(props))
      .attr("rows", props.rows === undefined ? undefined : `${props.rows}`)
      .attr("placeholder", props.placeholder)
      .attr("autocomplete", props.autocomplete)
      .attr("autocapitalize", props.autocapitalize)
      .value(props.value)
      .disabled(props.disabled === true)
      .on("input", ({ value }) => props.onInput(value))
      .on(
        "keydown",
        ({ key, ctrl, meta, composing }) => key === "Enter" && (ctrl || meta) && !composing ? props.onEnter : undefined,
        { preventDefault: true }
      )
  )
