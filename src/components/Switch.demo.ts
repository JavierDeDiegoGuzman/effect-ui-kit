import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Switch } from "./Switch.ts"

const Message = UiSchema.TaggedEnum({ ToggledDebug: { on: Schema.Boolean }, ToggledSync: { on: Schema.Boolean } })

export const title = "Switch"

export const Demo = Html.component({
  name: "SwitchDemo",
  model: Schema.Struct({ debug: Schema.Boolean, sync: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ debug: false, sync: true }),
  update: ($, message) =>
    Message.match(message, {
      ToggledDebug: ({ on }) => $.evolve({ debug: on }),
      ToggledSync: ({ on }) => $.evolve({ sync: on })
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      Switch(h, { label: "Debug", checked: model.debug, onChange: (on) => Message.ToggledDebug({ on }) }),
      Switch(h, { id: "demo-sync", label: "Sync", description: "Keep apps in sync on every device.", checked: model.sync, onChange: (on) => Message.ToggledSync({ on }) }),
      Switch(h, { label: "Disabled", checked: true, disabled: true, onChange: (on) => Message.ToggledSync({ on }) })
    )
})
