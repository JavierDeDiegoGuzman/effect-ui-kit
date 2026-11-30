/**
 * Field and Label: a label with a description and an error for any control
 * that is not a text field, such as a select, a slider or a custom widget.
 *
 * Both are plain view helpers, built on the native `<label>` with `for`, so
 * pressing the label focuses its control and screen readers name it with no
 * script. Field draws the same parts as TextField (label, control, description,
 * error) but the control is the caller's markup: `fieldControlAttributes`
 * returns the ids and ARIA links to put on it. Controlled by the caller: the
 * control keeps its value in the model and sends a message on change; these
 * helpers hold no state.
 */
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

export interface LabelProps {
  /** The `id` of the control this label names. */
  readonly htmlFor: string
  readonly label: string
  /** Adds a visual `*`; the control itself carries `required`. */
  readonly required?: boolean | undefined
  /** Hide the label visually; it still names the control for screen readers. */
  readonly hideLabel?: boolean | undefined
}

export interface FieldProps<Msg, C extends View.Children<Msg>> {
  /** The control's `id`. Give `fieldControlAttributes` the same one. */
  readonly id: string
  readonly label: string
  /** One line under the control, linked with `aria-describedby`. */
  readonly description?: string | undefined
  /** Shown in `--ui-danger`, linked with `aria-describedby`, and marks the control invalid. */
  readonly error?: string | undefined
  /** Adds a visual `*`; the control itself carries `required`. */
  readonly required?: boolean | undefined
  /** Hide the label visually; it still names the control for screen readers. */
  readonly hideLabel?: boolean | undefined
  /** The control, built with the attributes from `fieldControlAttributes`. */
  readonly children: C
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

/** The attributes that connect a control to its Field: `id`, `aria-describedby`, `aria-invalid`. */
export const fieldControlAttributes = (props: {
  id: string
  description?: string | undefined
  error?: string | undefined
}): Html.Attributes => ({
  id: props.id,
  "aria-describedby": describedBy(props.id, props.description, props.error),
  "aria-invalid": props.error === undefined ? undefined : "true"
})

const requiredMark = <Msg>(h: Html.H<Msg>, className: string) =>
  h.span.class(className).attr("aria-hidden", "true").children("*")

/**
 * A native `<label for>` for any control: a select, a slider, a custom widget.
 *
 * The browser focuses or toggles the control on a press. `required` adds a
 * visual `*`, hidden from screen readers; the control carries `required`.
 */
export const Label = <Msg>(h: Html.H<Msg>, props: LabelProps) =>
  h.label
    .class("ui-label", props.hideLabel === true && "ui-visually-hidden")
    .attr("for", props.htmlFor)
    .children(
      props.label,
      props.required === true && requiredMark(h, "ui-label-required")
    )

/**
 * A field around any control, laid out like TextField: label, control,
 * description, error. The caller builds the control with
 * `fieldControlAttributes` so the label and the messages reach it.
 */
export const Field = <Msg, C extends View.Children<Msg>>(h: Html.H<Msg>, props: FieldProps<Msg, C>) =>
  h.div
    .class("ui-field", props.error !== undefined && "is-error", props.required === true && "is-required")
    .children(
      h.label
        .class("ui-field-label", props.hideLabel === true && "ui-visually-hidden")
        .attr("for", props.id)
        .children(
          props.label,
          props.required === true && requiredMark(h, "ui-field-required")
        ),
      props.children,
      props.description !== undefined &&
        h.p.class("ui-field-description").attr("id", `${props.id}-description`).children(props.description),
      props.error !== undefined && h.p.class("ui-field-error").attr("id", `${props.id}-error`).children(props.error)
    )
