import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Alert } from "./Alert.ts"

const Message = UiSchema.TaggedEnum({ Retried: {}, Dismissed: {}, Restored: {} })

export const title = "Alert"

export const Demo = Html.component({
  name: "AlertDemo",
  model: Schema.Struct({ visible: Schema.Boolean, last: Schema.String }),
  message: Message
}).make({
  init: () => ({ visible: true, last: "" }),
  update: ($, message) =>
    Message.match(message, {
      Retried: () => $.evolve({ last: "Retry sent." }),
      Dismissed: () => $.evolve({ visible: false, last: "Dismiss sent." }),
      Restored: () => $.evolve({ visible: true, last: "" })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "14px" }).children(
      Alert(h, { text: "Your changes are saved." }),
      model.visible
        ? Alert(h, {
          tone: "danger",
          title: "Connection lost",
          text: "Retrying in 5 seconds…",
          action: { label: "Retry", onClick: Message.Retried() },
          onDismiss: Message.Dismissed()
        })
        : Alert(h, {
          text: "Dismissed. Bring it back?",
          action: { label: "Restore", onClick: Message.Restored() }
        }),
      Alert(h, { tone: "ok", title: "Deployment finished", text: "Version 2.4 is live." }),
      Alert(h, { tone: "warn", text: "You are at 90% of your monthly quota." }),
      model.last !== "" && h.p.attr("role", "status").children(model.last)
    )
})
