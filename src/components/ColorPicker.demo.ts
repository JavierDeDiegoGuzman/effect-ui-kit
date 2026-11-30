import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { ColorPicker } from "./ColorPicker.ts"

const Message = UiSchema.TaggedEnum({
  ChangedBrand: { value: Schema.String },
  ChangedAlpha: { value: Schema.String },
  ChangedLocked: { value: Schema.String }
})

const swatch = {
  width: "28px",
  height: "28px",
  border: "1px solid var(--ui-border)",
  borderRadius: "8px",
  flex: "none"
} as const

export const title = "ColorPicker"

export const Demo = Html.component({
  name: "ColorPickerDemo",
  model: Schema.Struct({
    brand: Schema.String,
    alpha: Schema.String,
    locked: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ brand: "#0ea5e9", alpha: "#0ea5e980", locked: "#ef4444" }),
  update: ($, message) =>
    Message.match(message, {
      ChangedBrand: ({ value }) => $.evolve({ brand: value }),
      ChangedAlpha: ({ value }) => $.evolve({ alpha: value }),
      ChangedLocked: ({ value }) => $.evolve({ locked: value })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "20px", width: "100%", maxWidth: "640px" }).children(
      h.div.class("demo-row").children(
        h.span.style({ ...swatch, background: model.brand }),
        h.span.class("demo-note").children(`Brand ${model.brand}`),
        h.span.style({
          ...swatch,
          backgroundImage:
            `linear-gradient(${model.alpha}, ${model.alpha}), repeating-conic-gradient(#d4d4d4 0% 25%, #ffffff 0% 50%)`,
          backgroundSize: "100% 100%, 8px 8px"
        }),
        h.span.class("demo-note").children(`Alpha ${model.alpha}`)
      ),
      h.div
        .style({ display: "grid", gap: "24px", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" })
        .children(
          ColorPicker(h, {
            key: "brand",
            props: {
              id: "demo-colorpicker-brand",
              label: "Brand colour",
              value: model.brand,
              presets: [
                "#000000",
                "#404040",
                "#808080",
                "#c0c0c0",
                "#ffffff",
                "#ef4444",
                "#f97316",
                "#eab308",
                "#22c55e",
                "#0ea5e9",
                "#6366f1",
                "#a855f7"
              ]
            },
            onEmit: { Changed: ({ value }) => Message.ChangedBrand({ value }) }
          }),
          ColorPicker(h, {
            key: "alpha",
            props: {
              id: "demo-colorpicker-alpha",
              label: "Alpha colour",
              value: model.alpha,
              alpha: true,
              presets: ["#00000000", "#ffffffcc", "#ef444480", "#0ea5e980", "#22c55e60"]
            },
            onEmit: { Changed: ({ value }) => Message.ChangedAlpha({ value }) }
          }),
          ColorPicker(h, {
            key: "locked",
            props: {
              id: "demo-colorpicker-locked",
              label: "Locked colour",
              value: model.locked,
              disabled: true,
              presets: ["#111111", "#eeeeee"]
            },
            onEmit: { Changed: ({ value }) => Message.ChangedLocked({ value }) }
          })
        ),
      h.p.class("demo-note").attr("role", "status").children(
        `Brand ${model.brand} · Alpha ${model.alpha} · Locked ${model.locked}`
      )
    )
})
