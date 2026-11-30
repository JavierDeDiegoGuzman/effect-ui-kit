import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Tooltip } from "./Tooltip.ts"

const Message = UiSchema.TaggedEnum({
  RequestedTooltip: { id: Schema.NullOr(Schema.String) },
  PressedTooltip: { name: Schema.String }
})

export const title = "Tooltip"

const icon = <Msg>(h: Html.H<Msg>, path: string) =>
  h.svg.attr("viewBox", "0 0 16 16").attr("fill", "none").attr("stroke", "currentColor").attr("stroke-width", "1.5")
    .children(h.path.attr("d", path))

const bold = "M4 3h5a2.5 2.5 0 0 1 0 5H4zM4 8h5.5a2.5 2.5 0 0 1 0 5H4z"
const italic = "M6 3h5M5 13h5M9.5 3 6.5 13"
const link = "M6.5 9.5a3 3 0 0 0 4.2 0l1.8-1.8a3 3 0 0 0-4.2-4.2l-1 1M9.5 6.5a3 3 0 0 0-4.2 0l-1.8 1.8a3 3 0 0 0 4.2 4.2l1-1"

export const Demo = Html.component({
  name: "TooltipDemo",
  model: Schema.Struct({ open: Schema.NullOr(Schema.String), clicks: Schema.Number, last: Schema.String }),
  message: Message
}).make({
  init: () => ({ open: null, clicks: 0, last: "" }),
  update: ($, message) =>
    Message.match(message, {
      RequestedTooltip: ({ id }) => $.evolve({ open: id }),
      PressedTooltip: ({ name }) => $.evolve({ clicks: (n) => n + 1, last: name })
    }),
  view: (h, model) => {
    const pressed = (name: string) => Message.PressedTooltip({ name })
    const opened = (id: string) => (open: boolean) => Message.RequestedTooltip({ id: open ? id : null })
    return h.div.class("demo-stack").children(
      h.div.class("demo-row").attr("role", "group").attr("aria-label", "Formatting").children(
        Tooltip(h, {
          id: "demo-bold",
          text: "Bold",
          open: model.open === "demo-bold",
          onOpenChange: opened("demo-bold"),
          ariaLabel: "Bold",
          icon: icon(h, bold),
          onClick: pressed("Bold")
        }),
        Tooltip(h, {
          id: "demo-italic",
          text: "Italic",
          open: model.open === "demo-italic",
          onOpenChange: opened("demo-italic"),
          ariaLabel: "Italic",
          icon: icon(h, italic),
          onClick: pressed("Italic")
        }),
        Tooltip(h, {
          id: "demo-link",
          text: "Link",
          open: model.open === "demo-link",
          onOpenChange: opened("demo-link"),
          ariaLabel: "Link",
          icon: icon(h, link),
          onClick: pressed("Link")
        })
      ),
      h.div.class("demo-row").children(
        Tooltip(h, {
          id: "demo-share",
          text: "Anyone with the link can view",
          open: model.open === "demo-share",
          onOpenChange: opened("demo-share"),
          label: "Share",
          variant: "secondary",
          placement: "bottom",
          onClick: pressed("Share")
        })
      ),
      h.p.class("demo-note").attr("role", "status").children(
        model.clicks === 0
          ? "Nothing pressed."
          : `Pressed ${model.last}, ${model.clicks} time${model.clicks === 1 ? "" : "s"}.`
      )
    )
  }
})
