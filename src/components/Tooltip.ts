/**
 * Tooltip: a short text label that shows on hover and keyboard focus.
 *
 * Meant for icon-only buttons, where the hint is the only thing that says
 * what the button does. The trigger is a native `button`, so Enter, Space,
 * focus and screen readers work with no script; the bubble is a `role="tooltip"`
 * element that describes it through `aria-describedby`.
 *
 * The bubble is a `"manual"` popover, so it sits in the top layer, never
 * light-dismisses another popover, and only the model decides whether it
 * shows. CSS anchor positioning places it next to the trigger, and a CSS
 * only delay holds it back for a moment after a hover.
 *
 * Controlled: `open` comes from the model, `onOpenChange` returns the
 * message to send for a hover, a focus or an Escape, and `onClick` is the
 * button's own action. Nothing is kept in the DOM.
 */
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

export type TooltipPlacement = "top" | "bottom" | "left" | "right"

export type TooltipVariant = "secondary" | "ghost"

interface TooltipCommonProps<Msg> {
  /** The tooltip's id, and the anchor name. Unique on the page. */
  readonly id: string
  /** The short text the bubble shows and the trigger is described by. */
  readonly text: string
  readonly open: boolean
  /** The message to send with the new state. */
  readonly onOpenChange: (open: boolean) => Msg
  /** The message to send when the trigger is pressed. */
  readonly onClick: Msg
  /** The trigger's look, as Button's `variant`. Defaults to `ghost`. */
  readonly variant?: TooltipVariant | undefined
  /** Where the bubble sits. Defaults to `top`. It flips when it doesn't fit. */
  readonly placement?: TooltipPlacement | undefined
}

export type TooltipProps<Msg> =
  | (TooltipCommonProps<Msg> & { readonly label: string })
  | (TooltipCommonProps<Msg> & {
    readonly label?: undefined
    readonly ariaLabel: string
    readonly icon: View.Content<Msg>
  })

export const Tooltip = <Msg>(h: Html.H<Msg>, props: TooltipProps<Msg>) =>
  h.span.class("ui-tooltip-root").style({ "--ui-anchor": `--${props.id}` }).children(
    h.button
      .class("ui-button", `ui-button-${props.variant ?? "ghost"}`, "ui-tooltip-trigger")
      .attr("type", "button")
      .attr("aria-label", props.label === undefined ? props.ariaLabel : undefined)
      // When the tooltip only repeats the button's name, describing it too would read it twice.
      .attr("aria-describedby", (props.label ?? props.ariaLabel) === props.text ? undefined : props.id)
      .on("click", () => props.onClick)
      .on("pointerenter", () => props.open ? undefined : props.onOpenChange(true))
      .on("pointerleave", () => props.open ? props.onOpenChange(false) : undefined)
      .on("focus", ({ focusVisible }) => focusVisible && !props.open ? props.onOpenChange(true) : undefined)
      .on("blur", () => props.open ? props.onOpenChange(false) : undefined)
      .on(
        "keydown",
        ({ key }) => key === "Escape" && props.open ? props.onOpenChange(false) : undefined,
        { preventDefault: true }
      )
      .children(
        props.label === undefined && props.icon !== undefined &&
          h.span.class("ui-button-icon").attr("aria-hidden", "true").children(props.icon),
        props.label !== undefined && h.span.class("ui-button-label").children(props.label)
      ),
    h.div
      .class("ui-tooltip", `ui-tooltip-${props.placement ?? "top"}`)
      .attr("id", props.id)
      .attr("role", "tooltip")
      .popover("manual", props.open)
      .children(props.text)
  )
