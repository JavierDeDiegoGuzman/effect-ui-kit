import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { ScrollArea } from "./ScrollArea.ts"

export const title = "ScrollArea"

const rows = Array.from({ length: 40 }, (_, index) => `Row ${index + 1}`)
const cards = Array.from({ length: 20 }, (_, index) => `Card ${index + 1}`)
const columns = Array.from({ length: 12 }, (_, index) => index + 1)

const cell = { padding: "6px 12px", borderBottom: "1px solid var(--ui-border)", whiteSpace: "nowrap", textAlign: "left" }

export const Demo = Html.component({
  name: "ScrollAreaDemo",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.class("demo-stack").children(
      h.div.style({ display: "grid", gap: "14px", width: "100%" }).children(
        h.p.class("demo-note").children("40 rows, vertical"),
        ScrollArea(h, {
          label: "Rows",
          children: [
            h.ul.style({ margin: "0", padding: "0", listStyle: "none" }).children(
              ...rows.map((row) => h.li.style({ padding: "6px 0", borderBottom: "1px solid var(--ui-border)" }).children(row))
            )
          ]
        })
      ),
      h.div.style({ display: "grid", gap: "14px", width: "100%" }).children(
        h.p.class("demo-note").children("20 cards, horizontal"),
        ScrollArea(h, {
          label: "Palette",
          orientation: "horizontal",
          children: [
            h.div.style({ display: "flex", gap: "10px", width: "max-content" }).children(
              ...cards.map((card) =>
                h.div.style({
                  display: "grid",
                  placeItems: "center",
                  width: "96px",
                  height: "64px",
                  border: "1px solid var(--ui-border)",
                  borderRadius: "var(--ui-radius-sm)",
                  background: "var(--ui-subtle)",
                  fontSize: "var(--ui-text-sm)"
                }).children(card)
              )
            )
          ]
        })
      ),
      h.div.style({ display: "grid", gap: "14px", width: "100%" }).children(
        h.p.class("demo-note").children("12 columns by 30 rows, both axes"),
        ScrollArea(h, {
          label: "Releases",
          orientation: "both",
          children: [
            h.table.style({ borderCollapse: "collapse", width: "max-content", fontVariantNumeric: "tabular-nums" }).children(
              h.thead.children(
                h.tr.children(
                  ...columns.map((column) => h.th.style(cell).attr("scope", "col").children(`Column ${column}`))
                )
              ),
              h.tbody.children(
                ...Array.from({ length: 30 }, (_, row) =>
                  h.tr.children(
                    ...columns.map((column) => h.td.style(cell).children(`${row + 1}.${column}`))
                  )
                )
              )
            )
          ]
        })
      ),
      h.div.style({ display: "grid", gap: "14px", width: "100%" }).children(
        h.p.class("demo-note").children("Short content, nothing to scroll"),
        ScrollArea(h, {
          label: "Summary",
          maxHeight: "96px",
          children: [h.p.style({ margin: "0" }).children("This box is short, so no scrollbar appears.")]
        })
      )
    )
})
