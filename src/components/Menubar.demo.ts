import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Menubar } from "./Menubar.ts"

const Message = UiSchema.TaggedEnum({
  Picked: { menu: Schema.String, value: Schema.String },
  Reset: {}
})

export const title = "Menubar"

export const Demo = Html.component({
  name: "MenubarDemo",
  model: Schema.Struct({ last: Schema.String, grid: Schema.Boolean, rulers: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ last: "", grid: true, rulers: false }),
  update: ($, message) =>
    Message.match(message, {
      Picked: ({ menu, value }) =>
        value === "grid"
          ? $.evolve({ grid: (on) => !on, last: `Picked ${value} from ${menu}.` })
          : value === "rulers"
            ? $.evolve({ rulers: (on) => !on, last: `Picked ${value} from ${menu}.` })
            : $.evolve({ last: `Picked ${value} from ${menu}.` }),
      Reset: () => $.evolve({ last: "", grid: true, rulers: false })
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      Menubar(h, {
        key: "menubar",
        props: {
          id: "demo-menubar",
          label: "Application",
          menus: [
            {
              value: "file",
              label: "File",
              items: [
                { value: "new", label: "New", shortcut: "⌘N", keyshortcuts: "Meta+N" },
                { value: "open", label: "Open" },
                { value: "save", label: "Save", shortcut: "⌘S", keyshortcuts: "Meta+S" },
                { value: "close", label: "Close", separatorBefore: true }
              ]
            },
            {
              value: "edit",
              label: "Edit",
              items: [
                { value: "undo", label: "Undo" },
                { value: "redo", label: "Redo" },
                { value: "cut", label: "Cut", separatorBefore: true },
                { value: "copy", label: "Copy" },
                { value: "paste", label: "Paste", disabled: true }
              ]
            },
            {
              value: "view",
              label: "View",
              items: [
                { value: "grid", label: "Show grid", checked: model.grid },
                { value: "rulers", label: "Show rulers", checked: model.rulers }
              ]
            }
          ]
        },
        onEmit: { Picked: ({ menu, value }) => Message.Picked({ menu, value }) }
      }),
      h.p.class("demo-note").attr("role", "status").children(
        `${model.last === "" ? "Nothing picked yet." : model.last} Grid ${model.grid ? "on" : "off"}, rulers ${model.rulers ? "on" : "off"}.`
      ),
      h.button
        .class("ui-button", "ui-button-secondary")
        .attr("type", "button")
        .on("click", Message.Reset())
        .children("Reset")
    )
})
