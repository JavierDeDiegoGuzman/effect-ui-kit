/**
 * Accordion: a list of rows, each a heading that opens its own panel.
 *
 * Every row is native `<details>` and `<summary>`, so click, Enter and Space
 * toggle it, Tab reaches an open panel's controls and skips a closed one, and
 * the browser's find in page reveals a closed panel. In single mode the rows
 * share a `name`, so the browser keeps one open at a time. Controlled:
 * `value` holds the open items' values and every change goes out as
 * `onChange`; the host writes the model's value back. A disabled row stays in
 * the tab order, so it can be found, says it is disabled and cancels its
 * activation.
 */
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

export interface AccordionItem<Msg> {
  /** Names the item in `value`. Unique in the accordion. */
  readonly value: string
  /** The heading people press. */
  readonly title: string
  /** The panel, shown while the item is open. */
  readonly content: View.Input<Msg>
  readonly disabled?: boolean | undefined
}

export interface AccordionProps<Msg> {
  /** The group name the rows share in single mode: the browser keeps one open. */
  readonly name: string
  readonly items: ReadonlyArray<AccordionItem<Msg>>
  /** The values of the open items. */
  readonly value: ReadonlyArray<string>
  /** The message to send with the new values. */
  readonly onChange: (value: ReadonlyArray<string>) => Msg
  /** Let several items stay open. Defaults to false: one at a time. */
  readonly multiple?: boolean | undefined
}

export const Accordion = <Msg>(h: Html.H<Msg>, props: AccordionProps<Msg>) => {
  const single = props.multiple !== true
  return h.div.class("ui-accordion").children(
    props.items.map((item) => {
      const open = props.value.includes(item.value)
      const disabled = item.disabled === true
      return h.details
        .class("ui-accordion-item", open && "is-open", disabled && "is-disabled")
        .attr("name", single ? props.name : undefined)
        .open(open)
        .on("toggle", ({ open: next }) => {
          if (disabled) return undefined
          if (next) {
            if (open) return undefined
            return props.onChange(single ? [item.value] : [...props.value, item.value])
          }
          // The browser closes a sibling when another opens: that one reports the change.
          if (!open) return undefined
          return props.onChange(single ? [] : props.value.filter((value) => value !== item.value))
        })
        .children(
          h.summary
            .class("ui-accordion-summary")
            .attr("aria-disabled", disabled ? "true" : undefined)
            // A disabled summary cancels the click that would toggle it, from the pointer and the keyboard.
            .on("click", () => undefined, { preventDefault: disabled ? "always" : undefined })
            .children(
              h.span.class("ui-accordion-title").children(item.title),
              h.svg.class("ui-accordion-chevron").attr("viewBox", "0 0 16 16").attr("aria-hidden", "true")
                .children(
                  h.path.attr("d", "M4 6l4 4 4-4").attr("fill", "none").attr("stroke", "currentColor")
                    .attr("stroke-width", "1.5").attr("stroke-linecap", "round").attr("stroke-linejoin", "round")
                )
            ),
          h.div.class("ui-accordion-content").children(item.content)
        )
    })
  )
}
