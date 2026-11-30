import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Button } from "./Button.ts"
import { Collapsible } from "./Collapsible.ts"
import { Switch } from "./Switch.ts"

const Message = UiSchema.TaggedEnum({
  ToggledAdvanced: { open: Schema.Boolean },
  ToggledDebug: { on: Schema.Boolean },
  ToggledSync: { on: Schema.Boolean },
  ClickedReset: {}
})

export const title = "Collapsible"

export const Demo = Html.component({
  name: "CollapsibleDemo",
  model: Schema.Struct({ advanced: Schema.Boolean, debug: Schema.Boolean, sync: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ advanced: true, debug: true, sync: false }),
  update: ($, message) =>
    Message.match(message, {
      ToggledAdvanced: ({ open }) => $.evolve({ advanced: open }),
      ToggledDebug: ({ on }) => $.evolve({ debug: on }),
      ToggledSync: ({ on }) => $.evolve({ sync: on }),
      ClickedReset: () => $.evolve({ debug: true, sync: false })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "20px" }).children(
      Collapsible(h, {
        summary: "Show advanced settings",
        open: model.advanced,
        onOpenChange: (open) => Message.ToggledAdvanced({ open }),
        children: [
          h.p.class("demo-note").children("Only change these when support asks you to."),
          h.div.style({ display: "grid", gap: "12px" }).children(
            Switch(h, { label: "Debug", checked: model.debug, onChange: (on) => Message.ToggledDebug({ on }) }),
            Switch(h, { id: "demo-collapsible-sync", label: "Sync", description: "Keep apps in sync on every device.", checked: model.sync, onChange: (on) => Message.ToggledSync({ on }) })
          )
        ]
      }),
      Collapsible(h, {
        summary: "Gift options are not available on this plan",
        open: false,
        disabled: true,
        onOpenChange: (open) => Message.ToggledAdvanced({ open }),
        children: [h.p.class("demo-note").children("Add a gift message and wrapping.")]
      }),
      h.div.children(
        Button(h, { label: "Reset to defaults", size: "sm", onClick: Message.ClickedReset() })
      ),
      h.p.class("demo-note").attr("role", "status").children(
        `Advanced settings: ${model.advanced ? "open" : "closed"}`
      )
    )
})
