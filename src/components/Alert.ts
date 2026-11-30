/**
 * Alert: a message box for the top of a panel, like an error or a status.
 *
 * The tone picks the meaning and the ARIA role: `danger` is an assertive
 * `role="alert"`, the rest are a polite `role="status"`. `ok` and `warn`
 * stay neutral boxes with a small colour-coded dot, so colour only appears
 * where it carries meaning. Controlled: the action and dismiss buttons send
 * the messages the app gives them, and the model decides whether the alert
 * is still shown.
 */
import type { Html } from "@effect/ui/html"

export interface AlertProps<Msg> {
  /** The meaning of the message. Defaults to "neutral". */
  readonly tone?: "neutral" | "danger" | "ok" | "warn" | undefined
  /** A bold first line. Optional. */
  readonly title?: string | undefined
  /** The message itself. */
  readonly text: string
  /** A small button on the right, such as "Retry". */
  readonly action?: { readonly label: string; readonly onClick: Msg } | undefined
  /** Shows an "×" button; the message is sent when it is clicked. */
  readonly onDismiss?: Msg | undefined
}

export const Alert = <Msg>(h: Html.H<Msg>, props: AlertProps<Msg>) => {
  const tone = props.tone ?? "neutral"
  const action = props.action
  const onDismiss = props.onDismiss
  return h.div.class("ui-alert", `ui-alert-${tone}`)
    .attr("role", tone === "danger" ? "alert" : "status")
    .children(
      (tone === "ok" || tone === "warn") && h.span.class("ui-alert-dot").attr("aria-hidden", "true"),
      h.div.class("ui-alert-content").children(
        props.title !== undefined && h.strong.class("ui-alert-title").children(props.title),
        h.span.class("ui-alert-text").children(props.text)
      ),
      action !== undefined &&
        h.button.class("ui-alert-action").attr("type", "button")
          .on("click", () => action.onClick)
          .children(action.label),
      onDismiss !== undefined &&
        h.button.class("ui-alert-dismiss").attr("type", "button").attr("aria-label", "Dismiss")
          .on("click", () => onDismiss)
          .children("×")
    )
}
