import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Accordion } from "./Accordion.ts"

const Message = UiSchema.TaggedEnum({
  ToggledFaq: { value: Schema.Array(Schema.String) },
  ToggledSections: { value: Schema.Array(Schema.String) }
})

export const title = "Accordion"

export const Demo = Html.component({
  name: "AccordionDemo",
  model: Schema.Struct({
    faq: Schema.Array(Schema.String),
    sections: Schema.Array(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({ faq: ["shipping"], sections: ["notifications"] }),
  update: ($, message) =>
    Message.match(message, {
      ToggledFaq: ({ value }) => $.evolve({ faq: value }),
      ToggledSections: ({ value }) => $.evolve({ sections: value })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "20px" }).children(
      Accordion(h, {
        name: "demo-faq",
        value: model.faq,
        onChange: (value) => Message.ToggledFaq({ value }),
        items: [
          {
            value: "shipping",
            title: "How long does shipping take?",
            content: [
              h.p.children("Orders arrive in 3 to 5 days, with tracking, and ship free over 50 €."),
              h.p.children(h.a.attr("href", "#support").children("Contact support"))
            ]
          },
          {
            value: "returns",
            title: "What is your return policy?",
            content: h.p.children("Return any unused item in its original packaging within 30 days.")
          },
          {
            value: "international",
            title: "Do you ship internationally?",
            content: h.p.children("We ship to 40 countries, and duties are included at checkout.")
          }
        ]
      }),
      Accordion(h, {
        name: "demo-sections",
        multiple: true,
        value: model.sections,
        onChange: (value) => Message.ToggledSections({ value }),
        items: [
          {
            value: "notifications",
            title: "Notification settings",
            content: h.p.children("Choose what we email you about, and how often.")
          },
          {
            value: "privacy",
            title: "Privacy and security",
            content: h.p.children("Turn on two-factor authentication and review signed-in devices.")
          },
          {
            value: "billing",
            title: "Billing is not available on this plan",
            disabled: true,
            content: h.p.children("Update your payment method and download past invoices.")
          }
        ]
      }),
      h.p.class("demo-note").attr("role", "status").children(
        `FAQ: ${model.faq.join(", ") || "none"}. Sections: ${model.sections.join(", ") || "none"}.`
      )
    )
})
