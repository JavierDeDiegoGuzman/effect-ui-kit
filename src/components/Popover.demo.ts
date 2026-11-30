import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Popover } from "./Popover.ts"
import { Switch } from "./Switch.ts"

const Message = UiSchema.TaggedEnum({
  ToggledFilters: { open: Schema.Boolean },
  ToggledInfo: { open: Schema.Boolean },
  ToggledArchived: { on: Schema.Boolean }
})

export const title = "Popover"

export const Demo = Html.component({
  name: "PopoverDemo",
  model: Schema.Struct({ filters: Schema.Boolean, info: Schema.Boolean, archived: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ filters: false, info: false, archived: false }),
  update: ($, message) =>
    Message.match(message, {
      ToggledFilters: ({ open }) => $.evolve({ filters: open }),
      ToggledInfo: ({ open }) => $.evolve({ info: open }),
      ToggledArchived: ({ on }) => $.evolve({ archived: on })
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      h.div.class("demo-row").children(
        Popover(h, {
          id: "demo-filters",
          open: model.filters,
          onOpenChange: (open) => Message.ToggledFilters({ open }),
          trigger: "Filters",
          title: "Filters",
          children: [
            Switch(h, { label: "Show archived", checked: model.archived, onChange: (on) => Message.ToggledArchived({ on }) })
          ]
        }),
        Popover(h, {
          id: "demo-info",
          open: model.info,
          onOpenChange: (open) => Message.ToggledInfo({ open }),
          trigger: "About this page",
          triggerVariant: "ghost",
          placement: "bottom-end",
          children: [h.p.style({ margin: "0" }).children("Notes sync every few seconds. Press Escape or click outside to close.")]
        })
      ),
      h.p.class("demo-note").attr("role", "status").children(
        `Filters ${model.filters ? "open" : "closed"}. Archived ${model.archived ? "shown" : "hidden"}.`
      )
    )
})
