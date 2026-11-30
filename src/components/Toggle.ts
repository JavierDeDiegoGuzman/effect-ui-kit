/**
 * Toggle: a button that stays pressed until it is pressed again.
 *
 * Built on a native `button` with `aria-pressed`, so Enter, Space, focus and
 * screen readers work with no script, and it never submits a form. The label
 * stays the same in both states, so screen readers hear what the button is,
 * and whether it is pressed. Controlled: `pressed` comes from the model and
 * `onChange` returns the message to send with the new value.
 */
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

export type ToggleSize = "sm" | "md"

interface ToggleCommonProps<Msg> {
  /** Whether the toggle is pressed. */
  readonly pressed: boolean
  /** The message to send with the new value. */
  readonly onChange: (pressed: boolean) => Msg
  readonly size?: ToggleSize | undefined
  readonly disabled?: boolean | undefined
  /** An element drawn before the label, such as an icon. Decorative. */
  readonly icon?: View.Content<Msg> | undefined
  /** The accessible name of an icon-only toggle. Ignored when there is a `label`. */
  readonly ariaLabel?: string | undefined
}

export type ToggleProps<Msg> =
  | (ToggleCommonProps<Msg> & { readonly label: string })
  | (ToggleCommonProps<Msg> & {
    readonly label?: undefined
    readonly ariaLabel: string
    readonly icon: View.Content<Msg>
  })

export const Toggle = <Msg>(h: Html.H<Msg>, props: ToggleProps<Msg>) =>
  h.button.class(
    "ui-toggle",
    props.size === "sm" && "ui-toggle-sm",
    props.pressed && "is-pressed"
  )
    .attr("type", "button")
    .attr("aria-pressed", props.pressed ? "true" : "false")
    .attr("aria-label", props.label === undefined ? props.ariaLabel : undefined)
    .disabled(props.disabled === true)
    .on("click", () => props.onChange(!props.pressed))
    .children(
      props.icon !== undefined &&
        h.span.class("ui-toggle-icon").attr("aria-hidden", "true").children(props.icon),
      props.label !== undefined && h.span.class("ui-toggle-label").children(props.label)
    )
