import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Menu } from "./Menu.ts"

const Message = UiSchema.TaggedEnum({ PickedFileAction: { value: Schema.String }, PickedViewOption: { value: Schema.String } })

export const title = "Menu"

export const Demo = Html.component({
  name: "MenuDemo",
  model: Schema.Struct({ last: Schema.String, grid: Schema.Boolean, hidden: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ last: "", grid: true, hidden: false }),
  update: ($, message) =>
    Message.match(message, {
      PickedFileAction: ({ value }) => $.evolve({ last: `Ran ${value}.` }),
      PickedViewOption: ({ value }) =>
        value === "grid" ? $.evolve({ grid: (g) => !g }) : $.evolve({ hidden: (v) => !v })
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      h.div.class("demo-row").children(
        Menu(h, {
          key: "file",
          props: {
            id: "demo-menu-file",
            label: "File",
            items: [
              { value: "new", label: "New file", shortcut: "⌘N", keyshortcuts: "Meta+N" },
              { value: "duplicate", label: "Duplicate" },
              { value: "rename", label: "Rename" },
              { value: "share", label: "Share", disabled: true },
              { value: "delete", label: "Delete", danger: true, separatorBefore: true }
            ]
          },
          onEmit: { Picked: ({ value }) => Message.PickedFileAction({ value }) }
        }),
        Menu(h, {
          key: "view",
          props: {
            id: "demo-menu-view",
            label: "View options",
            iconOnly: true,
            triggerVariant: "ghost",
            placement: "bottom-end",
            items: [
              { value: "grid", label: "Show grid", checked: model.grid },
              { value: "hidden", label: "Show hidden files", checked: model.hidden }
            ]
          },
          onEmit: { Picked: ({ value }) => Message.PickedViewOption({ value }) }
        })
      ),
      h.p.class("demo-note").attr("role", "status").children(
        `${model.last === "" ? "Nothing run yet." : model.last} Grid ${model.grid ? "on" : "off"}, hidden files ${model.hidden ? "shown" : "hidden"}.`
      )
    )
})
