/**
 * Dialog: a modal window over the page, for a task or a decision.
 *
 * The pattern for layers in the kit (see "Layers" in AGENTS.md).
 *
 * - Native: a `<dialog>` shown with `.modal(open)`. The browser puts it in the
 *   top layer with a backdrop, makes the page behind it inert, keeps Tab
 *   inside, moves focus to the first focusable element and gives focus back
 *   to the trigger when it closes. So no focus code, no state, and Dialog is
 *   a plain view helper like the Switch.
 * - Controlled: `open` comes from the model. Escape, a backdrop click
 *   (`closedby="any"`) and the × button send `onClose`; the app decides.
 *   A close the browser forces while `open` is still true sends `onClose`
 *   too; a close after the app set `open` to false sends nothing.
 * - ARIA: named by its title (`aria-labelledby`), described by its
 *   description when there is one. `alert: true` makes it an `alertdialog`
 *   with no × and no backdrop close; Escape still asks to close.
 * - Content: `children` is the body, `footer` the actions (right-aligned).
 * - Focus: opening focuses the first focusable element of the body (or the
 *   footer); the × comes last in the Tab order. Put `autofocus` on another
 *   element to start there.
 */
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

export interface DialogProps<Msg, C extends View.Children<Msg>, F extends View.Children<Msg>> {
  /** Prefix for the title and description ids. Unique on the page. */
  readonly id: string
  readonly open: boolean
  readonly title: string
  /** One or two lines under the title. Describes the dialog for screen readers. */
  readonly description?: string | undefined
  /** The message to send when the user asks to close: Escape, backdrop, ×. */
  readonly onClose: Msg
  /** Width: `sm` 400px, `md` 520px (default), `lg` 720px. */
  readonly size?: "sm" | "md" | "lg" | undefined
  /** An `alertdialog` for a decision: no × and no backdrop close. */
  readonly alert?: boolean | undefined
  /** The × button's accessible name. Defaults to "Close". */
  readonly closeLabel?: string | undefined
  /** The body. */
  readonly children?: C | undefined
  /** The actions, right-aligned under the body. */
  readonly footer?: F | undefined
}

export const dialogTitleId = (id: string) => `${id}-title`
export const dialogDescriptionId = (id: string) => `${id}-description`

export const Dialog = <Msg, C extends View.Children<Msg> = [], F extends View.Children<Msg> = []>(
  h: Html.H<Msg>,
  props: DialogProps<Msg, C, F>
) => {
  const alert = props.alert === true
  return h.dialog
    .class("ui-dialog", `ui-dialog-${props.size ?? "md"}`)
    .attr("role", alert ? "alertdialog" : undefined)
    .attr("aria-labelledby", dialogTitleId(props.id))
    .attr("aria-describedby", props.description === undefined ? undefined : dialogDescriptionId(props.id))
    .attr("closedby", alert ? "closerequest" : "any")
    .modal(props.open)
    .on("cancel", () => props.onClose)
    .on("close", () => props.open ? props.onClose : undefined)
    .children(
      h.div.class("ui-dialog-header").children(
        h.div.class("ui-dialog-heading").children(
          h.h2.class("ui-dialog-title").attr("id", dialogTitleId(props.id)).children(props.title),
          props.description !== undefined &&
            h.p.class("ui-dialog-description").attr("id", dialogDescriptionId(props.id)).children(props.description)
        )
      ),
      props.children !== undefined && h.div.class("ui-dialog-body").children(props.children),
      props.footer !== undefined && h.div.class("ui-dialog-footer").children(props.footer),
      // Last in the DOM, so opening focuses the first field and Tab reaches × last; CSS puts it top-right.
      !alert &&
        h.button.class("ui-dialog-close").attr("type", "button").attr("aria-label", props.closeLabel ?? "Close")
          .on("click", () => props.onClose)
          .children(
            h.svg.attr("viewBox", "0 0 16 16").attr("aria-hidden", "true").children(
              h.path.attr("d", "M4 4l8 8M12 4l-8 8").attr("stroke", "currentColor").attr("stroke-width", "1.5")
                .attr("stroke-linecap", "round")
            )
          )
    )
}

/**
 * Alert Dialog: a Dialog for a decision the user must make, such as confirming
 * a deletion. It is an `alertdialog`, has no × and doesn't close on a backdrop
 * click; Escape still asks to close. Same props as Dialog, without `alert`.
 */
export const AlertDialog = <Msg, C extends View.Children<Msg> = [], F extends View.Children<Msg> = []>(
  h: Html.H<Msg>,
  props: Omit<DialogProps<Msg, C, F>, "alert" | "closeLabel">
) => Dialog(h, { ...props, alert: true })
