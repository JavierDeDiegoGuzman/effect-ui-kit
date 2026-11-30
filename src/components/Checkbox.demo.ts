import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Checkbox } from "./Checkbox.ts"

const Message = UiSchema.TaggedEnum({
  ToggledUpdates: { on: Schema.Boolean },
  ToggledSummary: { on: Schema.Boolean },
  ToggledAll: { on: Schema.Boolean },
  ToggledPhotos: { on: Schema.Boolean },
  ToggledDocuments: { on: Schema.Boolean },
  ToggledMessages: { on: Schema.Boolean },
  ToggledAnalytics: { on: Schema.Boolean },
  ToggledTerms: { on: Schema.Boolean }
})

export const title = "Checkbox"

export const Demo = Html.component({
  name: "CheckboxDemo",
  model: Schema.Struct({
    updates: Schema.Boolean,
    summary: Schema.Boolean,
    photos: Schema.Boolean,
    documents: Schema.Boolean,
    messages: Schema.Boolean,
    analytics: Schema.Boolean,
    terms: Schema.Boolean
  }),
  message: Message
}).make({
  init: () => ({ updates: false, summary: true, photos: true, documents: false, messages: true, analytics: true, terms: false }),
  update: ($, message) =>
    Message.match(message, {
      ToggledUpdates: ({ on }) => $.evolve({ updates: on }),
      ToggledSummary: ({ on }) => $.evolve({ summary: on }),
      ToggledAll: ({ on }) => $.evolve({ photos: on, documents: on, messages: on }),
      ToggledPhotos: ({ on }) => $.evolve({ photos: on }),
      ToggledDocuments: ({ on }) => $.evolve({ documents: on }),
      ToggledMessages: ({ on }) => $.evolve({ messages: on }),
      ToggledAnalytics: ({ on }) => $.evolve({ analytics: on }),
      ToggledTerms: ({ on }) => $.evolve({ terms: on })
    }),
  view: (h, model) => {
    const all = model.photos && model.documents && model.messages
    const some = model.photos || model.documents || model.messages
    return h.div.style({ display: "grid", gap: "18px", maxWidth: "420px" }).children(
      Checkbox(h, {
        id: "demo-updates",
        label: "Email me about product updates",
        checked: model.updates,
        onChange: (on) => Message.ToggledUpdates({ on })
      }),
      Checkbox(h, {
        id: "demo-summary",
        label: "Monthly summary",
        checked: model.summary,
        onChange: (on) => Message.ToggledSummary({ on })
      }),
      h.div.style({ display: "grid", gap: "12px" }).children(
        Checkbox(h, {
          id: "demo-all",
          label: "Select all",
          checked: all,
          indeterminate: some && !all,
          onChange: (on) => Message.ToggledAll({ on })
        }),
        h.div.style({ display: "grid", gap: "12px", paddingLeft: "28px" }).children(
          Checkbox(h, {
            id: "demo-photos",
            label: "Photos",
            checked: model.photos,
            onChange: (on) => Message.ToggledPhotos({ on })
          }),
          Checkbox(h, {
            id: "demo-documents",
            label: "Documents",
            checked: model.documents,
            onChange: (on) => Message.ToggledDocuments({ on })
          }),
          Checkbox(h, {
            id: "demo-messages",
            label: "Messages",
            checked: model.messages,
            onChange: (on) => Message.ToggledMessages({ on })
          })
        )
      ),
      Checkbox(h, {
        id: "demo-analytics",
        label: "Usage analytics",
        description: "Shares anonymous crash reports to help us fix bugs.",
        checked: model.analytics,
        onChange: (on) => Message.ToggledAnalytics({ on })
      }),
      Checkbox(h, {
        id: "demo-terms",
        label: "Accept the terms",
        description: "You agree to the terms of service and the privacy policy.",
        error: model.terms ? undefined : "You must accept the terms to continue.",
        checked: model.terms,
        required: true,
        name: "terms",
        value: "accepted",
        onChange: (on) => Message.ToggledTerms({ on })
      }),
      Checkbox(h, {
        id: "demo-audit",
        label: "Audit log",
        description: "Always on for your organisation.",
        checked: true,
        disabled: true,
        onChange: (on) => Message.ToggledUpdates({ on })
      }),
      Checkbox(h, {
        id: "demo-beta",
        label: "Early access",
        checked: false,
        disabled: true,
        onChange: (on) => Message.ToggledUpdates({ on })
      })
    )
  }
})
