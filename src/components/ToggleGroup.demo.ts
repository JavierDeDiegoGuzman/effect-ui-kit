import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { ToggleGroup } from "./ToggleGroup.ts"

const Message = UiSchema.TaggedEnum({
  ChangedAlignment: { value: Schema.Array(Schema.String) },
  ChangedFormatting: { value: Schema.Array(Schema.String) },
  ChangedDensity: { value: Schema.Array(Schema.String) },
  ChangedSize: { value: Schema.Array(Schema.String) }
})

export const title = "ToggleGroup"

const alignment = [
  { value: "left", label: "Left" },
  { value: "center", label: "Center" },
  { value: "right", label: "Right" }
]

const formatting = [
  { value: "bold", label: "Bold" },
  { value: "italic", label: "Italic" },
  { value: "underline", label: "Underline" }
]

const density = [
  { value: "compact", label: "Compact" },
  { value: "cozy", label: "Cozy" },
  { value: "roomy", label: "Roomy" }
]

const sizes = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium", disabled: true },
  { value: "large", label: "Large" }
]

const names: Record<string, string> = {
  left: "Left",
  center: "Center",
  right: "Right",
  bold: "Bold",
  italic: "Italic",
  underline: "Underline",
  compact: "Compact",
  cozy: "Cozy",
  roomy: "Roomy",
  small: "Small",
  medium: "Medium",
  large: "Large"
}

const list = (values: ReadonlyArray<string>) =>
  values.length === 0 ? "none" : values.map((value) => names[value] ?? value).join(", ")

export const Demo = Html.component({
  name: "ToggleGroupDemo",
  model: Schema.Struct({
    alignment: Schema.Array(Schema.String),
    formatting: Schema.Array(Schema.String),
    density: Schema.Array(Schema.String),
    size: Schema.Array(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({ alignment: ["left"], formatting: ["bold"], density: ["cozy"], size: ["small"] }),
  update: ($, message) =>
    Message.match(message, {
      ChangedAlignment: ({ value }) => $.evolve({ alignment: value }),
      ChangedFormatting: ({ value }) => $.evolve({ formatting: value }),
      ChangedDensity: ({ value }) => $.evolve({ density: value }),
      ChangedSize: ({ value }) => $.evolve({ size: value })
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      ToggleGroup(h, {
        key: "alignment",
        props: { id: "demo-alignment", label: "Text alignment", items: alignment, value: model.alignment },
        onEmit: { Changed: ({ value }) => Message.ChangedAlignment({ value }) }
      }),
      h.p.class("demo-note").attr("role", "status").children(`Alignment: ${list(model.alignment)}`),
      ToggleGroup(h, {
        key: "formatting",
        props: { id: "demo-formatting", label: "Text formatting", items: formatting, value: model.formatting, multiple: true },
        onEmit: { Changed: ({ value }) => Message.ChangedFormatting({ value }) }
      }),
      h.p.class("demo-note").attr("role", "status").children(`Formatting: ${list(model.formatting)}`),
      ToggleGroup(h, {
        key: "density",
        props: {
          id: "demo-density",
          label: "Density",
          items: density,
          value: model.density,
          orientation: "vertical",
          size: "sm"
        },
        onEmit: { Changed: ({ value }) => Message.ChangedDensity({ value }) }
      }),
      h.p.class("demo-note").attr("role", "status").children(`Density: ${list(model.density)}`),
      ToggleGroup(h, {
        key: "size",
        props: { id: "demo-size", label: "Text size", items: sizes, value: model.size },
        onEmit: { Changed: ({ value }) => Message.ChangedSize({ value }) }
      }),
      h.p.class("demo-note").attr("role", "status").children(`Text size: ${list(model.size)}`)
    )
})
