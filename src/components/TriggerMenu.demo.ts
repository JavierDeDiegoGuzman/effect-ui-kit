import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { TriggerMenu } from "./TriggerMenu.ts"

const Message = UiSchema.TaggedEnum({ ChangedText: { value: Schema.String } })

export const title = "TriggerMenu"

const people = ["Ada Lovelace", "Grace Hopper", "Alan Turing", "Katherine Johnson", "Margaret Hamilton"]
  .map((label) => ({ value: label.toLowerCase().replace(/\s+/g, "-"), label }))

// The explicit inserts for commands: `insert` replaces the trigger and the
// query, and the component adds the trailing space.
const commands = [
  { value: "giphy", label: "/giphy", insert: "/giphy" },
  { value: "shrug", label: "/shrug", insert: "/shrug ¯\\_(ツ)_/¯" },
  { value: "todo", label: "/todo", insert: "/todo TODO:" }
]

export const Demo = Html.component({
  name: "TriggerMenuDemo",
  model: Schema.Struct({ text: Schema.String }),
  message: Message
}).make({
  init: () => ({ text: "" }),
  update: ($, message) => Message.match(message, { ChangedText: ({ value }) => $.evolve({ text: value }) }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "18px", maxWidth: "420px" }).children(
      TriggerMenu(h, {
        key: "comment",
        props: {
          id: "demo-trigger-menu",
          label: "Comment",
          value: model.text,
          placeholder: "Type @ to mention someone, / for a command…",
          rows: 4,
          triggers: [
            { char: "@", label: "People", options: people },
            { char: "/", label: "Commands", options: commands }
          ]
        },
        onEmit: { Changed: ({ value }) => Message.ChangedText({ value }) }
      }),
      h.p
        .class("demo-note")
        .attr("role", "status")
        .style({ whiteSpace: "pre-wrap" })
        .children(`Text: ${model.text === "" ? "(empty)" : model.text}`)
    )
})
