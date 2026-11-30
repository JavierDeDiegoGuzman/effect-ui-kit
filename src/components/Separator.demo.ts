import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Button } from "./Button.ts"
import { Separator } from "./Separator.ts"

const Message = UiSchema.TaggedEnum({ Pressed: {} })

export const title = "Separator"

export const Demo = Html.component({
  name: "SeparatorDemo",
  model: Schema.Struct({}),
  message: Message
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.style({ display: "grid", gap: "22px" }).children(
      h.div.style({ display: "grid", gap: "12px" }).children(
        h.p.class("demo-note").children("Designs the billing and onboarding flows."),
        Separator(h),
        h.p.class("demo-note").children("Reviews every new pricing page.")
      ),
      h.div.class("demo-row").children(
        Button(h, { label: "Undo", variant: "ghost", onClick: Message.Pressed() }),
        Separator(h, { orientation: "vertical" }),
        Button(h, { label: "Redo", variant: "ghost", onClick: Message.Pressed() }),
        Separator(h, { orientation: "vertical" }),
        Button(h, { label: "Clear", variant: "ghost", onClick: Message.Pressed() })
      ),
      h.div.style({ display: "grid", gap: "12px" }).children(
        Button(h, { label: "Continue with passkey", fullWidth: true, onClick: Message.Pressed() }),
        Separator(h, { label: "or" }),
        Button(h, { label: "Email me a link", fullWidth: true, onClick: Message.Pressed() })
      ),
      h.div.style({ display: "grid", gap: "12px" }).children(
        h.p.class("demo-note").children("A decorative line adds no information."),
        Separator(h, { decorative: true }),
        h.p.class("demo-note").children("A screen reader goes straight to this sentence.")
      )
    )
})
