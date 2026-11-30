/**
 * Checkbox: one choice that is on or off, with a label, a description and an
 * error.
 *
 * Built on a native `<input type="checkbox">` inside a `label`, so Space,
 * focus, forms and screen readers work with no script, and clicking the text
 * toggles it. The input is hidden visually and a drawn box shows the tick.
 * The mixed state is the input's own `indeterminate` property, which screen
 * readers report as "mixed". Controlled: `checked` comes from the model and
 * `onChange` returns the message to send.
 */
import type { Html } from "@effect/ui/html"

export interface CheckboxProps<Msg> {
  /** The input's id. The description and the error use it as their prefix. */
  readonly id: string
  /** The text next to the box. It names the checkbox. */
  readonly label: string
  readonly checked: boolean
  /** The message to send with the new value. A mixed box sends `true` when pressed. */
  readonly onChange: (checked: boolean) => Msg
  /** Partly checked: shows a dash and reads as "mixed". */
  readonly indeterminate?: boolean | undefined
  readonly disabled?: boolean | undefined
  /** One line under the label, linked with `aria-describedby`. */
  readonly description?: string | undefined
  /** Hide the label visually; it still names the checkbox for screen readers. */
  readonly hideLabel?: boolean | undefined
  readonly name?: string | undefined
  readonly value?: string | undefined
  readonly required?: boolean | undefined
  /** Shown in `--ui-danger`, linked with `aria-describedby`, and marks the checkbox invalid. */
  readonly error?: string | undefined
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

export const Checkbox = <Msg>(h: Html.H<Msg>, props: CheckboxProps<Msg>) =>
  h.div.class(
    "ui-checkbox-field",
    props.error !== undefined && "is-error",
    props.disabled === true && "is-disabled",
    props.hideLabel === true && "is-label-hidden"
  ).children(
    h.label.class("ui-checkbox").attr("for", props.id).children(
      h.input.class("ui-checkbox-input")
        .attr("type", "checkbox")
        .attr("id", props.id)
        .attr("name", props.name)
        .attr("value", props.value)
        .attr("required", props.required === true ? "" : undefined)
        .attr("aria-describedby", describedBy(props.id, props.description, props.error))
        .attr("aria-invalid", props.error === undefined ? undefined : "true")
        .checked(props.checked)
        .prop("indeterminate", props.indeterminate === true)
        .disabled(props.disabled === true)
        .on("change", ({ checked }) => props.onChange(checked)),
      h.span.class("ui-checkbox-box").attr("aria-hidden", "true"),
      h.span.class("ui-checkbox-text", props.hideLabel === true && "ui-visually-hidden").children(props.label)
    ),
    props.description !== undefined &&
      h.p.class("ui-checkbox-description").attr("id", `${props.id}-description`).children(props.description),
    props.error !== undefined && h.p.class("ui-checkbox-error").attr("id", `${props.id}-error`).children(props.error)
  )
