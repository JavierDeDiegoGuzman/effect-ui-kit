import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { TokenInput } from "./TokenInput.ts"

const Message = UiSchema.TaggedEnum({
  ChangedTags: { value: Schema.Array(Schema.String) },
  ChangedRecipients: { value: Schema.Array(Schema.String) },
  ChangedTopics: { value: Schema.Array(Schema.String) }
})

const topics = [
  { value: "design", label: "Design" },
  { value: "engineering", label: "Engineering" },
  { value: "marketing", label: "Marketing" },
  { value: "sales", label: "Sales" },
  { value: "support", label: "Support" }
]

const isEmail = (value: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)

export const title = "Token Input"

export const Demo = Html.component({
  name: "TokenInputDemo",
  model: Schema.Struct({
    tags: Schema.Array(Schema.String),
    recipients: Schema.Array(Schema.String),
    topics: Schema.Array(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({ tags: ["marketing", "support"], recipients: ["ana@proxus.es"], topics: ["design"] }),
  update: ($, message) =>
    Message.match(message, {
      ChangedTags: ({ value }) => $.evolve({ tags: value }),
      ChangedRecipients: ({ value }) => $.evolve({ recipients: value }),
      ChangedTopics: ({ value }) => $.evolve({ topics: value })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "18px", maxWidth: "420px" }).children(
      TokenInput(h, {
        key: "tags",
        props: {
          id: "demo-tags",
          label: "Tags",
          value: model.tags,
          suggestions: topics,
          placeholder: "Add a tag…",
          description: "Enter or a comma adds what you type. Try \"des\"."
        },
        onEmit: { Changed: ({ value }) => Message.ChangedTags({ value }) }
      }),
      TokenInput(h, {
        key: "recipients",
        props: {
          id: "demo-recipients",
          label: "Recipients",
          value: model.recipients,
          allowCustom: true,
          placeholder: "name@example.com",
          error: model.recipients.every(isEmail) ? undefined : "One or more addresses aren't valid."
        },
        onEmit: { Changed: ({ value }) => Message.ChangedRecipients({ value }) }
      }),
      TokenInput(h, {
        key: "topics",
        props: {
          id: "demo-topics",
          label: "Topics",
          value: model.topics,
          max: 3,
          suggestions: topics,
          placeholder: "Add up to three…"
        },
        onEmit: { Changed: ({ value }) => Message.ChangedTopics({ value }) }
      }),
      TokenInput(h, {
        key: "roles",
        props: {
          id: "demo-roles",
          label: "Roles",
          value: ["design", "support"],
          suggestions: topics,
          disabled: true
        },
        onEmit: { Changed: () => undefined }
      }),
      h.p.class("demo-note").attr("role", "status").children(
        `Tags: ${model.tags.join(", ") || "none"} · Recipients: ${model.recipients.join(", ") || "none"} · Topics: ${model.topics.join(", ") || "none"}`
      )
    )
})
