import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Toolbar, type ToolbarItem } from "./Toolbar.ts"

const Message = UiSchema.TaggedEnum({
  PressedItem: { value: Schema.String },
  ToggledItem: { value: Schema.String, pressed: Schema.Boolean }
})

export const title = "Toolbar"

const names: Readonly<Record<string, string>> = {
  "undo": "Undo",
  "redo": "Redo",
  "bold": "Bold",
  "italic": "Italic",
  "underline": "Underline",
  "align-left": "Align left",
  "align-center": "Align center",
  "align-right": "Align right",
  "link": "Link",
  "save": "Save",
  "snap": "Snap",
  "grid": "Grid",
  "step-back": "Step back",
  "step-forward": "Step forward",
  "track": "Track changes"
}

const formattingValues = ["bold", "italic", "underline"]
const alignmentValues = ["align-left", "align-center", "align-right"]

const list = (values: ReadonlyArray<string>) =>
  values.length === 0 ? "none" : values.map((value) => names[value] ?? value).join(", ")

type EditorModel = {
  readonly formatting: ReadonlyArray<string>
  readonly alignment: string
}

const editorItems = (model: EditorModel): ReadonlyArray<ToolbarItem> => [
  { _tag: "Button", value: "undo", label: "Undo", icon: "undo", iconOnly: true },
  { _tag: "Button", value: "redo", label: "Redo", icon: "redo", iconOnly: true },
  { _tag: "Separator", key: "history" },
  { _tag: "Toggle", value: "bold", label: "Bold", icon: "bold", iconOnly: true, pressed: model.formatting.includes("bold") },
  {
    _tag: "Toggle",
    value: "italic",
    label: "Italic",
    icon: "italic",
    iconOnly: true,
    pressed: model.formatting.includes("italic")
  },
  {
    _tag: "Toggle",
    value: "underline",
    label: "Underline",
    icon: "underline",
    iconOnly: true,
    pressed: model.formatting.includes("underline")
  },
  { _tag: "Separator", key: "formatting" },
  {
    _tag: "Toggle",
    value: "align-left",
    label: "Align left",
    icon: "align-left",
    iconOnly: true,
    pressed: model.alignment === "align-left"
  },
  {
    _tag: "Toggle",
    value: "align-center",
    label: "Align center",
    icon: "align-center",
    iconOnly: true,
    pressed: model.alignment === "align-center"
  },
  {
    _tag: "Toggle",
    value: "align-right",
    label: "Align right",
    icon: "align-right",
    iconOnly: true,
    pressed: model.alignment === "align-right"
  },
  { _tag: "Separator", key: "insert" },
  { _tag: "Button", value: "link", label: "Link", icon: "link", disabled: true }
]

export const Demo = Html.component({
  name: "ToolbarDemo",
  model: Schema.Struct({
    formatting: Schema.Array(Schema.String),
    alignment: Schema.String,
    snap: Schema.Boolean,
    grid: Schema.Boolean,
    last: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ formatting: ["bold"], alignment: "align-left", snap: true, grid: false, last: "" }),
  update: ($, message) =>
    Message.match(message, {
      PressedItem: ({ value }) => $.evolve({ last: `Pressed ${names[value] ?? value}` }),
      ToggledItem: ({ value, pressed }) => {
        const name = names[value] ?? value
        if (alignmentValues.includes(value)) {
          // The alignments are one choice: turning one on turns the others off.
          return $.evolve({ alignment: pressed ? value : "", last: `${name} ${pressed ? "on" : "off"}` })
        }
        if (formattingValues.includes(value)) {
          return $.evolve({
            formatting: formattingValues.filter((candidate) =>
              candidate === value ? pressed : $.model.formatting.includes(candidate)
            ),
            last: `${name} ${pressed ? "on" : "off"}`
          })
        }
        const last = `${name} ${pressed ? "on" : "off"}`
        return value === "snap"
          ? $.evolve({ snap: pressed, last })
          : value === "grid"
          ? $.evolve({ grid: pressed, last })
          : $.evolve({ last })
      }
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      Toolbar(h, {
        key: "editor",
        props: {
          id: "demo-toolbar-editor",
          label: "Text editor",
          items: editorItems(model)
        },
        onEmit: {
          Pressed: ({ value }) => Message.PressedItem({ value }),
          Toggled: ({ value, pressed }) => Message.ToggledItem({ value, pressed })
        }
      }),
      h.p.class("demo-note").attr("role", "status").children(
        `Formatting: ${list(model.formatting)} · Alignment: ${model.alignment === "" ? "none" : names[model.alignment]} · Last: ${
          model.last === "" ? "nothing yet" : model.last
        }`
      ),
      Toolbar(h, {
        key: "layout",
        props: {
          id: "demo-toolbar-layout",
          label: "Layout",
          orientation: "vertical",
          items: [
            { _tag: "Button", value: "save", label: "Save" },
            { _tag: "Separator", key: "layout-tools" },
            { _tag: "Toggle", value: "snap", label: "Snap", pressed: model.snap },
            { _tag: "Toggle", value: "grid", label: "Grid", pressed: model.grid }
          ]
        },
        onEmit: {
          Pressed: ({ value }) => Message.PressedItem({ value }),
          Toggled: ({ value, pressed }) => Message.ToggledItem({ value, pressed })
        }
      }),
      h.p.class("demo-note").attr("role", "status").children(
        `Snap ${model.snap ? "on" : "off"} · Grid ${model.grid ? "on" : "off"}`
      ),
      Toolbar(h, {
        key: "history",
        props: {
          id: "demo-toolbar-history",
          label: "History",
          disabled: true,
          items: [
            { _tag: "Button", value: "step-back", label: "Step back", icon: "undo", iconOnly: true },
            { _tag: "Button", value: "step-forward", label: "Step forward", icon: "redo", iconOnly: true },
            { _tag: "Separator", key: "history-tools" },
            { _tag: "Toggle", value: "track", label: "Track changes", pressed: true }
          ]
        },
        onEmit: {
          Pressed: ({ value }) => Message.PressedItem({ value }),
          Toggled: ({ value, pressed }) => Message.ToggledItem({ value, pressed })
        }
      }),
      h.p.class("demo-note").children("A disabled toolbar keeps its one tab stop; every item stays reachable and says it is disabled.")
    )
})