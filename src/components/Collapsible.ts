/**
 * Collapsible: a summary that shows and hides one panel under it.
 *
 * Built on native `<details>` and `<summary>`, so the summary is a disclosure
 * control for free: click, Enter and Space toggle it, the open state is the
 * element's own, Tab reaches the content only while it is open, and the
 * browser's find in page reveals a closed panel. So it is a plain view helper,
 * like the Switch. Controlled: `open` comes from the model and a toggle sends
 * `onOpenChange`; the host writes the model's value back. A disabled summary
 * stays visible but is out of the tab order, says it is disabled and cancels
 * its activation.
 */
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

export interface CollapsibleProps<Msg, C extends View.Children<Msg>> {
  /** The line people press. Always visible. */
  readonly summary: string
  readonly open: boolean
  /** The message to send with the new state. */
  readonly onOpenChange: (open: boolean) => Msg
  /** The panel. */
  readonly children: C
  readonly disabled?: boolean | undefined
}

export const Collapsible = <Msg, C extends View.Children<Msg>>(
  h: Html.H<Msg>,
  props: CollapsibleProps<Msg, C>
) => {
  const disabled = props.disabled === true
  return h.details
    .class("ui-collapsible", props.open && "is-open", disabled && "is-disabled")
    .open(props.open)
    .on("toggle", ({ open }) => disabled || open === props.open ? undefined : props.onOpenChange(open))
    .children(
      h.summary
        .class("ui-collapsible-summary")
        .attr("aria-disabled", disabled ? "true" : undefined)
        .attr("tabindex", disabled ? "-1" : undefined)
        // A disabled summary cancels the click that would toggle it, from the pointer and the keyboard.
        .on("click", () => undefined, { preventDefault: disabled ? "always" : undefined })
        .children(
          h.span.class("ui-collapsible-label").children(props.summary),
          h.svg.class("ui-collapsible-chevron").attr("viewBox", "0 0 16 16").attr("aria-hidden", "true")
            .children(
              h.path.attr("d", "M4 6l4 4 4-4").attr("fill", "none").attr("stroke", "currentColor")
                .attr("stroke-width", "1.5").attr("stroke-linecap", "round").attr("stroke-linejoin", "round")
            )
        ),
      h.div.class("ui-collapsible-content").children(props.children)
    )
}
