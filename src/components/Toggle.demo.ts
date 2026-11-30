import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Toggle } from "./Toggle.ts"

const Message = UiSchema.TaggedEnum({
  ToggledBold: { pressed: Schema.Boolean },
  ToggledPin: { pressed: Schema.Boolean },
  ToggledNotify: { pressed: Schema.Boolean }
})

export const title = "Toggle"

const bold = <Msg>(h: Html.H<Msg>) =>
  h.svg.attr("viewBox", "0 0 16 16").attr("fill", "none").attr("stroke", "currentColor")
    .attr("stroke-width", "1.5").attr("stroke-linejoin", "round")
    .children(h.path.attr("d", "M5 2.5h4a2.75 2.75 0 0 1 0 5.5H5zM5 8h4.75a2.75 2.75 0 0 1 0 5.5H5z"))

export const Demo = Html.component({
  name: "ToggleDemo",
  model: Schema.Struct({ bold: Schema.Boolean, pinned: Schema.Boolean, notify: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ bold: true, pinned: false, notify: false }),
  update: ($, message) =>
    Message.match(message, {
      ToggledBold: ({ pressed }) => $.evolve({ bold: pressed }),
      ToggledPin: ({ pressed }) => $.evolve({ pinned: pressed }),
      ToggledNotify: ({ pressed }) => $.evolve({ notify: pressed })
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      h.div.class("demo-row").children(
        Toggle(h, {
          ariaLabel: "Bold",
          icon: bold(h),
          pressed: model.bold,
          onChange: (pressed) => Message.ToggledBold({ pressed })
        }),
        Toggle(h, {
          label: "Pin",
          pressed: model.pinned,
          onChange: (pressed) => Message.ToggledPin({ pressed })
        }),
        Toggle(h, {
          label: "Notify",
          size: "sm",
          pressed: model.notify,
          onChange: (pressed) => Message.ToggledNotify({ pressed })
        }),
        Toggle(h, { label: "Archive", pressed: true, disabled: true, onChange: () => Message.ToggledPin({ pressed: true }) })
      ),
      h.p.class("demo-note").attr("role", "status").children(
        `Bold ${model.bold ? "on" : "off"} · Pin ${model.pinned ? "on" : "off"} · Notify ${
          model.notify ? "on" : "off"
        }`
      )
    )
})
