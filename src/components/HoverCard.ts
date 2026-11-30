/**
 * HoverCard: a preview card next to a link, shown on hover and keyboard focus.
 *
 * The link stays a plain `<a>`: Enter follows it, and screen readers read it
 * as a link. The card is a preview, not a dialog, so nothing is modal and no
 * action is hidden inside it that the link's page lacks. It describes the
 * link through `aria-describedby` while it is open.
 *
 * The pattern for anchored layers (see "Layers" in AGENTS.md), with the
 * hover handling of Tooltip:
 *
 * - The card is a `"manual"` popover, so it sits in the top layer, never
 *   light-dismisses another popover, and only the model decides whether it
 *   shows. CSS anchor positioning places it next to the link and flips it
 *   when it doesn't fit.
 * - The root, not the link, follows the pointer (`pointerenter` and
 *   `pointerleave`), so moving the pointer from the link into the card keeps
 *   it open. Focus leaving the root (`focusout` with `within: false`) closes
 *   it, while Tab from the link into the card keeps it open.
 * - Keyboard focus on the link opens it, a click's focus doesn't. Escape on
 *   the root closes it. With focus inside the card, closing it hides the
 *   focused element and the browser moves focus out, to the page body: a
 *   view helper can't move focus back to the link. With focus on the link,
 *   Escape leaves focus on the link.
 * - A CSS-only `transition-delay` holds the card back for a moment on show,
 *   and `prefers-reduced-motion` removes both the fade and the delay.
 *
 * Controlled: `open` comes from the model and every change goes out through
 * `onOpenChange`. Nothing is kept in the DOM.
 */
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

export type HoverCardPlacement = "bottom" | "top" | "left" | "right"

export interface HoverCardProps<Msg, C extends View.Children<Msg>> {
  /** The card's id, and the anchor name. Unique on the page. */
  readonly id: string
  /** Where the link goes. */
  readonly href: string
  /** The link's text. */
  readonly label: string
  readonly open: boolean
  /** The message to send with the new state. */
  readonly onOpenChange: (open: boolean) => Msg
  /** Where the card sits. Defaults to `bottom`. It flips when it doesn't fit. */
  readonly placement?: HoverCardPlacement | undefined
  /** The card's content. */
  readonly children: C
}

export const HoverCard = <Msg, C extends View.Children<Msg>>(h: Html.H<Msg>, props: HoverCardProps<Msg, C>) =>
  h.span
    .class("ui-hovercard-root")
    .style({ "--ui-anchor": `--${props.id}` })
    .on("pointerenter", () => props.open ? undefined : props.onOpenChange(true))
    .on("pointerleave", () => props.open ? props.onOpenChange(false) : undefined)
    .on("focusout", ({ within }) => !within && props.open ? props.onOpenChange(false) : undefined)
    .on(
      "keydown",
      ({ key }) => key === "Escape" && props.open ? props.onOpenChange(false) : undefined,
      { preventDefault: true }
    )
    .children(
      h.a
        .class("ui-hovercard-link")
        .attr("href", props.href)
        .attr("aria-describedby", props.open ? props.id : undefined)
        .on("focus", ({ focusVisible }) => focusVisible && !props.open ? props.onOpenChange(true) : undefined)
        .children(props.label),
      h.div
        .class("ui-hovercard", `ui-hovercard-${props.placement ?? "bottom"}`)
        .attr("id", props.id)
        .popover("manual", props.open)
        .children(props.children)
    )
