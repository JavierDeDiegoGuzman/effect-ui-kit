import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Button } from "./Button.ts"

const Message = UiSchema.TaggedEnum({ Pressed: { name: Schema.String }, ToggledPending: {} })

export const title = "Button"

const plus = <Msg>(h: Html.H<Msg>) =>
  h.svg.attr("viewBox", "0 0 16 16").attr("fill", "none").attr("stroke", "currentColor").attr("stroke-width", "1.5")
    .children(h.path.attr("d", "M8 3v10M3 8h10"))

export const Demo = Html.component({
  name: "ButtonDemo",
  model: Schema.Struct({ last: Schema.String, pending: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ last: "", pending: true }),
  update: ($, message) =>
    Message.match(message, {
      Pressed: ({ name }) => $.evolve({ last: name }),
      ToggledPending: () => $.evolve({ pending: (p) => !p })
    }),
  view: (h, model) => {
    const press = (name: string) => Message.Pressed({ name })
    return h.div.class("demo-stack").children(
      h.div.class("demo-row").children(
        Button(h, { label: "Primary", variant: "primary", onClick: press("Primary") }),
        Button(h, { label: "Secondary", onClick: press("Secondary") }),
        Button(h, { label: "Ghost", variant: "ghost", onClick: press("Ghost") }),
        Button(h, { label: "Delete", variant: "danger", onClick: press("Delete") })
      ),
      h.div.class("demo-row").children(
        Button(h, { label: "Small", size: "sm", variant: "primary", onClick: press("Small") }),
        Button(h, { label: "Small", size: "sm", onClick: press("Small") }),
        Button(h, { label: "New", icon: plus(h), onClick: press("New") }),
        Button(h, { ariaLabel: "Add", icon: plus(h), variant: "ghost", onClick: press("Add") })
      ),
      h.div.class("demo-row").children(
        Button(h, { label: "Saving…", variant: "primary", pending: model.pending, onClick: press("Save") }),
        Button(h, { label: model.pending ? "Stop pending" : "Start pending", onClick: Message.ToggledPending() }),
        Button(h, { label: "Disabled", disabled: true, onClick: press("Disabled") })
      ),
      Button(h, { label: "Full width", variant: "primary", fullWidth: true, onClick: press("Full width") }),
      h.p.attr("role", "status").class("demo-note").children(model.last === "" ? "Press a button." : `Pressed ${model.last}.`)
    )
  }
})
