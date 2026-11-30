import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { TextArea, TextField } from "./TextField.ts"

const Message = UiSchema.TaggedEnum({
  TypedName: { value: Schema.String },
  TypedEmail: { value: Schema.String },
  TypedNote: { value: Schema.String },
  Submitted: {}
})

export const title = "Text field"

export const Demo = Html.component({
  name: "TextFieldDemo",
  model: Schema.Struct({ name: Schema.String, email: Schema.String, note: Schema.String, sent: Schema.Number }),
  message: Message
}).make({
  init: () => ({ name: "Ada", email: "ada@", note: "", sent: 0 }),
  update: ($, message) =>
    Message.match(message, {
      TypedName: ({ value }) => $.evolve({ name: value }),
      TypedEmail: ({ value }) => $.evolve({ email: value }),
      TypedNote: ({ value }) => $.evolve({ note: value }),
      Submitted: () => $.evolve({ sent: (n) => n + 1 })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "18px", maxWidth: "420px" }).children(
      TextField(h, { id: "demo-name", label: "Name", value: model.name, onInput: (value) => Message.TypedName({ value }) }),
      TextField(h, {
        id: "demo-email",
        label: "Email",
        type: "email",
        placeholder: "you@example.com",
        description: "We only use it to sign you in.",
        error: model.email === "" || /^\S+@\S+\.\S+$/.test(model.email) ? undefined : "Enter a valid email.",
        value: model.email,
        onInput: (value) => Message.TypedEmail({ value }),
        onEnter: Message.Submitted()
      }),
      TextField(h, { id: "demo-search", label: "Search", hideLabel: true, type: "search", size: "sm", placeholder: "Search…", value: "", onInput: (value) => Message.TypedName({ value }) }),
      TextField(h, { id: "demo-disabled", label: "Disabled", value: "Can't edit", disabled: true, onInput: (value) => Message.TypedName({ value }) }),
      TextArea(h, {
        id: "demo-note",
        label: "Note",
        rows: 3,
        placeholder: "Write a note…",
        description: "Ctrl+Enter sends it.",
        value: model.note,
        onInput: (value) => Message.TypedNote({ value }),
        onEnter: Message.Submitted()
      }),
      h.p.class("demo-note").attr("role", "status").children(`Sent ${model.sent} times.`)
    )
})
