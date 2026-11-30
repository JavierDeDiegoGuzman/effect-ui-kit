import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Autocomplete } from "./Autocomplete.ts"

const Message = UiSchema.TaggedEnum({
  ChangedSearch: { value: Schema.String },
  SubmittedSearch: { value: Schema.String },
  ChangedEmail: { value: Schema.String }
})

export const title = "Autocomplete"

const recent = ["react hooks", "tailwind grid", "web components", "vue v-model"]
const domains = ["gmail.com", "proton.me", "outlook.com"]
const fruits = ["Apple", "Apricot", "Banana", "Blackberry", "Cherry", "Mango", "Peach", "Pineapple"]

/** An app that filters remotely or by its own rules passes `filter: "none"`. */
const emailSuggestions = (text: string) => {
  const at = text.lastIndexOf("@")
  const local = at < 0 ? text : text.slice(0, at)
  if (local === "") return []
  const prefix = at < 0 ? "" : text.slice(at + 1)
  return domains.filter((domain) => domain.startsWith(prefix)).map((domain) => `${local}@${domain}`)
}

export const Demo = Html.component({
  name: "AutocompleteDemo",
  model: Schema.Struct({
    search: Schema.String,
    email: Schema.String,
    searched: Schema.NullOr(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({ search: "", email: "", searched: null }),
  update: ($, message) =>
    Message.match(message, {
      ChangedSearch: ({ value }) => $.evolve({ search: value }),
      SubmittedSearch: ({ value }) => $.evolve({ searched: value }),
      ChangedEmail: ({ value }) => $.evolve({ email: value })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "18px", maxWidth: "420px" }).children(
      Autocomplete(h, {
        key: "search",
        props: {
          id: "demo-search",
          label: "Search",
          placeholder: "Search docs…",
          description: "Any text is a valid search: Enter searches it.",
          value: model.search,
          suggestions: recent,
          name: "q"
        },
        onEmit: {
          Changed: ({ value }) => Message.ChangedSearch({ value }),
          Submitted: ({ value }) => Message.SubmittedSearch({ value })
        }
      }),
      Autocomplete(h, {
        key: "email",
        props: {
          id: "demo-email",
          label: "Email",
          placeholder: "ana@",
          description: "The app builds these from what you type.",
          value: model.email,
          suggestions: emailSuggestions(model.email),
          // Already filtered here, so the list is shown as given.
          filter: "none",
          required: true
        },
        onEmit: {
          Changed: ({ value }) => Message.ChangedEmail({ value }),
          Submitted: () => undefined
        }
      }),
      Autocomplete(h, {
        key: "disabled",
        props: {
          id: "demo-disabled",
          label: "Disabled",
          value: "Banana",
          suggestions: fruits,
          disabled: true
        },
        onEmit: {
          Changed: () => undefined,
          Submitted: () => undefined
        }
      }),
      h.p.class("demo-note").attr("role", "status").children(`Searched: ${model.searched ?? "—"}`)
    )
})
