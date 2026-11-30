import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Button } from "./Button.ts"
import { Dialog } from "./Dialog.ts"
import { TextField } from "./TextField.ts"

const Message = UiSchema.TaggedEnum({
  ClickedRename: {},
  UpdatedName: { value: Schema.String },
  RequestedCloseRename: {},
  ClickedSaveName: {},
  ClickedDelete: {},
  RequestedCloseDelete: {},
  ClickedConfirmDelete: {}
})

export const title = "Dialog"

export const Demo = Html.component({
  name: "DialogDemo",
  model: Schema.Struct({ renaming: Schema.Boolean, deleting: Schema.Boolean, name: Schema.String, draft: Schema.String, last: Schema.String }),
  message: Message
}).make({
  init: () => ({ renaming: false, deleting: false, name: "Notes.md", draft: "", last: "" }),
  update: ($, message) =>
    Message.match(message, {
      ClickedRename: () => $.evolve({ renaming: true, draft: $.model.name }),
      UpdatedName: ({ value }) => $.evolve({ draft: value }),
      RequestedCloseRename: () => $.evolve({ renaming: false, last: "Rename cancelled." }),
      ClickedSaveName: () =>
        $.model.draft.trim() === ""
          ? $.model
          : $.evolve({ renaming: false, name: $.model.draft.trim(), last: `Renamed to ${$.model.draft.trim()}.` }),
      ClickedDelete: () => $.evolve({ deleting: true }),
      RequestedCloseDelete: () => $.evolve({ deleting: false, last: "Delete cancelled." }),
      ClickedConfirmDelete: () => $.evolve({ deleting: false, last: `Deleted ${$.model.name}.` })
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      h.div.class("demo-row").children(
        Button(h, { label: `Rename ${model.name}`, onClick: Message.ClickedRename() }),
        Button(h, { label: "Delete file", variant: "danger", onClick: Message.ClickedDelete() })
      ),
      h.p.class("demo-note").attr("role", "status").children(model.last),
      Dialog(h, {
        id: "demo-rename",
        open: model.renaming,
        title: "Rename file",
        description: "The new name shows everywhere the file is used.",
        onClose: Message.RequestedCloseRename(),
        children: [
          TextField(h, {
            id: "demo-rename-name",
            label: "Name",
            value: model.draft,
            error: model.draft.trim() === "" ? "Enter a name." : undefined,
            onInput: (value) => Message.UpdatedName({ value }),
            onEnter: Message.ClickedSaveName()
          })
        ],
        footer: [
          Button(h, { label: "Cancel", onClick: Message.RequestedCloseRename() }),
          Button(h, { label: "Save", variant: "primary", onClick: Message.ClickedSaveName() })
        ]
      }),
      Dialog(h, {
        id: "demo-delete",
        open: model.deleting,
        alert: true,
        size: "sm",
        title: `Delete ${model.name}?`,
        description: "You can't undo this.",
        onClose: Message.RequestedCloseDelete(),
        footer: [
          Button(h, { label: "Cancel", onClick: Message.RequestedCloseDelete() }),
          Button(h, { label: "Delete", variant: "danger", onClick: Message.ClickedConfirmDelete() })
        ]
      })
    )
})
