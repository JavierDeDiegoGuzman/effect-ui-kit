/**
 * Button: runs an action when pressed.
 *
 * Built on a native `button`, so Enter, Space, focus, forms and screen
 * readers work with no script. Controlled: `onClick` is the message to send,
 * and `pending` keeps the button focusable while it ignores presses.
 */
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger"

export type ButtonSize = "sm" | "md"

export type ButtonType = "button" | "submit"

interface ButtonCommonProps<Msg> {
  /** The message to send when the button is pressed. */
  readonly onClick: Msg
  /** `primary` fills with the primary colour, `secondary` is the default, `ghost` has no border, `danger` fills with the danger colour. */
  readonly variant?: ButtonVariant | undefined
  readonly size?: ButtonSize | undefined
  /** `button` by default. `submit` submits a surrounding form. */
  readonly type?: ButtonType | undefined
  readonly disabled?: boolean | undefined
  /** Shows a spinner, sets `aria-busy="true"` and ignores presses. */
  readonly pending?: boolean | undefined
  readonly fullWidth?: boolean | undefined
  /** An element drawn before the label, such as an icon. Decorative. */
  readonly icon?: View.Content<Msg> | undefined
  /** The accessible name of an icon-only button. Ignored when there is a `label`. */
  readonly ariaLabel?: string | undefined
}

export type ButtonProps<Msg> =
  | (ButtonCommonProps<Msg> & { readonly label: string })
  | (ButtonCommonProps<Msg> & {
    readonly label?: undefined
    readonly ariaLabel: string
    readonly icon: View.Content<Msg>
  })

export const Button = <Msg>(h: Html.H<Msg>, props: ButtonProps<Msg>) =>
  h.button.class(
    "ui-button",
    `ui-button-${props.variant ?? "secondary"}`,
    props.size === "sm" && "ui-button-sm",
    props.fullWidth === true && "ui-button-full",
    props.pending === true && "is-pending"
  )
    .attr("type", props.type ?? "button")
    .attr("aria-label", props.label === undefined ? props.ariaLabel : undefined)
    .attr("aria-busy", props.pending === true ? "true" : undefined)
    .disabled(props.disabled === true)
    .on("click", () => props.pending === true ? undefined : props.onClick)
    .children(
      props.pending === true && h.span.class("ui-button-spinner").attr("aria-hidden", "true"),
      props.pending !== true && props.icon !== undefined &&
        h.span.class("ui-button-icon").attr("aria-hidden", "true").children(props.icon),
      props.label !== undefined && h.span.class("ui-button-label").children(props.label)
    )
