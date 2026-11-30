/**
 * Switch: turns a setting on or off as soon as it changes.
 *
 * Built on a native checkbox with `role="switch"`, so Space, focus, form
 * reset and screen readers work with no script. The label wraps the input,
 * so clicking the text toggles it too. Controlled: `checked` comes from the
 * model and `onChange` returns the message to send.
 */
import type { Html } from "@effect/ui/html"

export interface SwitchProps<Msg> {
  /** What the setting is. Stays the same when on and off. */
  readonly label: string
  readonly checked: boolean
  /** The message to send with the new value. */
  readonly onChange: (checked: boolean) => Msg
  readonly disabled?: boolean | undefined
  /** One line under the label. Read as the switch's description, not as part of its name. */
  readonly description?: string | undefined
  /** Links the description with `aria-describedby`. Needed for a description; unique on the page. */
  readonly id?: string | undefined
  /** Hide the label visually; it still names the switch for screen readers. */
  readonly hideLabel?: boolean | undefined
}

export const Switch = <Msg>(h: Html.H<Msg>, props: SwitchProps<Msg>) =>
  h.label.class("ui-switch", props.disabled === true && "is-disabled").children(
    h.input.class("ui-switch-input").attr("type", "checkbox").attr("role", "switch")
      // The label wraps the description too; name the switch by its label alone.
      .attr("aria-label", props.description === undefined ? undefined : props.label)
      .attr("aria-describedby", props.description !== undefined && props.id !== undefined ? `${props.id}-description` : undefined)
      .checked(props.checked)
      .disabled(props.disabled === true)
      .on("change", ({ checked }) => props.onChange(checked)),
    h.span.class("ui-switch-track").attr("aria-hidden", "true").children(h.span.class("ui-switch-thumb")),
    h.span.class("ui-switch-text", props.hideLabel === true && "ui-visually-hidden").children(
      h.span.class("ui-switch-label").children(props.label),
      props.description !== undefined &&
        h.span.class("ui-switch-description").attr("id", props.id === undefined ? undefined : `${props.id}-description`).children(props.description)
    )
  )
