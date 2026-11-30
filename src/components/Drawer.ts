/**
 * Drawer: a modal panel that slides in from an edge of the screen.
 *
 * A Drawer is Dialog pushed against a side: it copies Dialog's native layer
 * (see "Layers" in AGENTS.md) and only changes where the `<dialog>` sits.
 *
 * - Native: a `<dialog>` shown with `.modal(open)`. The browser puts it in
 *   the top layer with a backdrop, makes the page behind it inert, keeps Tab
 *   inside, moves focus to the first focusable element and gives focus back
 *   to the trigger when it closes. So no focus code, no state, and Drawer is
 *   a plain view helper like the Switch.
 * - Controlled: `open` comes from the model. Escape, a backdrop click
 *   (`closedby="any"`) and the × button send `onClose`; the app decides.
 *   A close the browser forces while `open` is still true sends `onClose`
 *   too; a close after the app set `open` to false sends nothing.
 * - ARIA: named by its title (`aria-labelledby`), described by its
 *   description when there is one. A bottom sheet's grab bar is decorative
 *   (`aria-hidden`) and not a control.
 * - Sides: `side` picks the edge. `size` is the width for `left` and `right`
 *   (sm 320px, md 400px, lg 560px) and the max height for `bottom` (50, 70
 *   and 90dvh). It slides in from that edge; with reduced motion it just
 *   appears.
 * - Content: `children` is the body, which scrolls on its own so the header
 *   and the footer stay visible; `footer` holds the actions (right-aligned).
 * - Focus: opening focuses the first focusable element of the body (or the
 *   footer); the × comes last in the Tab order. Put `autofocus` on another
 *   element to start there.
 *
 * Out of scope: dragging the sheet, snap points and a resize handle. A
 * Drawer opens at its size and closes with Escape, the backdrop, the × or
 * the app.
 */
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

export type DrawerSide = "right" | "left" | "bottom"

/** The width of a side drawer, or the max height of a bottom sheet. */
export type DrawerSize = "sm" | "md" | "lg"

export interface DrawerProps<Msg, C extends View.Children<Msg>, F extends View.Children<Msg>> {
  /** Prefix for the title and description ids. Unique on the page. */
  readonly id: string
  readonly open: boolean
  readonly title: string
  /** One or two lines under the title. Describes the drawer for screen readers. */
  readonly description?: string | undefined
  /** The message to send when the user asks to close: Escape, backdrop, ×. */
  readonly onClose: Msg
  /** The edge it comes from. Defaults to `right`. */
  readonly side?: DrawerSide | undefined
  /** Width for `left` and `right` (sm 320px, md 400px, lg 560px); max height for `bottom` (50, 70, 90dvh). Defaults to `md`. */
  readonly size?: DrawerSize | undefined
  /** The × button's accessible name. Defaults to "Close". */
  readonly closeLabel?: string | undefined
  /** The body. It scrolls while the header and the footer stay visible. */
  readonly children?: C | undefined
  /** The actions, right-aligned under the body. */
  readonly footer?: F | undefined
}

export const drawerTitleId = (id: string) => `${id}-title`
export const drawerDescriptionId = (id: string) => `${id}-description`

export const Drawer = <Msg, C extends View.Children<Msg> = [], F extends View.Children<Msg> = []>(
  h: Html.H<Msg>,
  props: DrawerProps<Msg, C, F>
) => {
  const side = props.side ?? "right"
  return h.dialog
    .class("ui-drawer", `ui-drawer-${side}`, `ui-drawer-size-${props.size ?? "md"}`)
    .attr("aria-labelledby", drawerTitleId(props.id))
    .attr("aria-describedby", props.description === undefined ? undefined : drawerDescriptionId(props.id))
    .attr("closedby", "any")
    .modal(props.open)
    .on("cancel", () => props.onClose)
    .on("close", () => props.open ? props.onClose : undefined)
    .children(
      // Decorative: a bottom sheet's grab affordance. The border-radius does the rest.
      side === "bottom" && h.div.class("ui-drawer-grab").attr("aria-hidden", "true"),
      h.div.class("ui-drawer-header").children(
        h.div.class("ui-drawer-heading").children(
          h.h2.class("ui-drawer-title").attr("id", drawerTitleId(props.id)).children(props.title),
          props.description !== undefined &&
            h.p.class("ui-drawer-description").attr("id", drawerDescriptionId(props.id)).children(props.description)
        )
      ),
      props.children !== undefined && h.div.class("ui-drawer-body").children(props.children),
      props.footer !== undefined && h.div.class("ui-drawer-footer").children(props.footer),
      // Last in the DOM, so opening focuses the first field and Tab reaches × last; CSS puts it top-right.
      h.button.class("ui-drawer-close").attr("type", "button").attr("aria-label", props.closeLabel ?? "Close")
        .on("click", () => props.onClose)
        .children(
          h.svg.attr("viewBox", "0 0 16 16").attr("aria-hidden", "true").children(
            h.path.attr("d", "M4 4l8 8M12 4l-8 8").attr("stroke", "currentColor").attr("stroke-width", "1.5")
              .attr("stroke-linecap", "round")
          )
        )
    )
}
