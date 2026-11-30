/**
 * Popover: a panel anchored to a button, for extra controls or details.
 *
 * The pattern for anchored layers (see "Layers" in AGENTS.md): Menu, Select,
 * Hover Card, Combobox and the rest build on the same three native pieces.
 *
 * - The `popover="auto"` attribute: the browser puts the panel in the top
 *   layer and closes it on Escape, a click outside or another popover
 *   opening ("light dismiss"). Each change comes back as `toggle`, which
 *   sends `onOpenChange`; the model follows the browser.
 * - `popovertarget` on the trigger: the browser opens and closes the panel
 *   on click, Enter and Space, sets `aria-expanded`, puts the panel next in
 *   the Tab order after the trigger, and gives focus back to the trigger
 *   when Escape closes it from inside. No focus code.
 * - CSS anchor positioning: the trigger is the anchor (`anchor-name`) and
 *   the panel sits next to it (`position-area`), flipping when it doesn't fit.
 *
 * It is a plain view helper like the Switch: it returns one wrapper element
 * with the trigger and the panel. `open` comes from the model.
 */
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

export type PopoverPlacement = "bottom-start" | "bottom-end" | "bottom" | "top-start" | "top-end" | "top"

export interface PopoverProps<Msg, C extends View.Children<Msg>> {
  /** The panel's id, and the anchor name. Unique on the page. */
  readonly id: string
  readonly open: boolean
  /** The message to send with the new state, after the browser opened or closed it. */
  readonly onOpenChange: (open: boolean) => Msg
  /** The trigger button's text. */
  readonly trigger: string
  /** The trigger's look, as Button's `variant`. Defaults to `secondary`. */
  readonly triggerVariant?: "primary" | "secondary" | "ghost" | undefined
  /** A heading inside the panel. Names it; without one the trigger's text does. */
  readonly title?: string | undefined
  /** Where the panel sits. Defaults to `bottom-start`. It flips when it doesn't fit. */
  readonly placement?: PopoverPlacement | undefined
  readonly children: C
}

export const popoverTitleId = (id: string) => `${id}-title`

export const Popover = <Msg, C extends View.Children<Msg>>(h: Html.H<Msg>, props: PopoverProps<Msg, C>) =>
  h.span.class("ui-popover-root").style({ "--ui-anchor": `--${props.id}` }).children(
    h.button
      .class("ui-button", `ui-button-${props.triggerVariant ?? "secondary"}`, "ui-popover-trigger")
      .attr("type", "button")
      .attr("popovertarget", props.id)
      .attr("aria-haspopup", "dialog")
      .children(props.trigger),
    h.div
      .class("ui-popover", `ui-popover-${props.placement ?? "bottom-start"}`)
      .attr("id", props.id)
      .attr("role", "dialog")
      .attr("aria-labelledby", props.title === undefined ? undefined : popoverTitleId(props.id))
      .attr("aria-label", props.title === undefined ? props.trigger : undefined)
      .popover("auto", props.open)
      .on("toggle", ({ open }) => open === props.open ? undefined : props.onOpenChange(open))
      .children(
        props.title !== undefined && h.h3.class("ui-popover-title").attr("id", popoverTitleId(props.id)).children(props.title),
        props.children
      )
  )
