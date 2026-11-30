import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Accordion } from "./Accordion.ts"

const Message = UiSchema.TaggedEnum({
  ToggledFaq: { value: Schema.Array(Schema.String) },
  ToggledSections: { value: Schema.Array(Schema.String) }
})

const Harness = Html.component({
  name: "AccordionHarness",
  model: Schema.Struct({ faq: Schema.Array(Schema.String), sections: Schema.Array(Schema.String) }),
  message: Message
}).make({
  init: () => ({ faq: [], sections: [] }),
  update: ($, message) =>
    Message.match(message, {
      ToggledFaq: ({ value }) => $.evolve({ faq: value }),
      ToggledSections: ({ value }) => $.evolve({ sections: value })
    }),
  view: (h, model) =>
    h.div(
      Accordion(h, {
        name: "faq",
        value: model.faq,
        onChange: (value) => Message.ToggledFaq({ value }),
        items: [
          { value: "shipping", title: "Shipping", content: h.p.children("Orders arrive in 3 to 5 days.") },
          { value: "returns", title: "Returns", content: h.p.children("Return any unused item within 30 days.") },
          { value: "support", title: "Support", content: h.p.children("Write to us, or call us.") }
        ]
      }),
      Accordion(h, {
        name: "sections",
        multiple: true,
        value: model.sections,
        onChange: (value) => Message.ToggledSections({ value }),
        items: [
          { value: "email", title: "Email", content: h.p.children("A weekly digest.") },
          { value: "privacy", title: "Privacy", content: h.p.children("Two-factor authentication.") },
          { value: "billing", title: "Billing", disabled: true, content: h.p.children("Invoices from the last two years.") }
        ]
      }),
      h.p.attr("role", "status").children(
        `${model.faq.join(",") || "none"} / ${model.sections.join(",") || "none"}`
      )
    )
})

describe("Accordion", () => {
  it("one open at a time: opening another replaces it, closing the open one empties the value", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("status")).toHaveText("none / none")
        .fire(Locator.text("Shipping"), "toggle", { open: true })
        .expect(HtmlLocator.role("status")).toHaveText("shipping / none")
        .fire(Locator.text("Returns"), "toggle", { open: true })
        .expect(HtmlLocator.role("status")).toHaveText("returns / none")
        // The browser also closes the item that was open; that close is not the user's.
        .fire(Locator.text("Shipping"), "toggle", { open: false })
        .expectIgnored()
        .fire(Locator.text("Returns"), "toggle", { open: false })
        .expect(HtmlLocator.role("status")).toHaveText("none / none")
    }).pipe(Effect.scoped, Effect.runSync))

  it("multiple keeps the items that are already open, and a disabled item ignores toggles", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.fire(Locator.text("Email"), "toggle", { open: true })
        .fire(Locator.text("Privacy"), "toggle", { open: true })
        .expect(HtmlLocator.role("status")).toHaveText("none / email,privacy")
        .fire(Locator.text("Email"), "toggle", { open: false })
        .expect(HtmlLocator.role("status")).toHaveText("none / privacy")
        .fire(Locator.text("Billing"), "toggle", { open: true })
        .expectIgnored()
        .expect(HtmlLocator.role("status")).toHaveText("none / privacy")
    }).pipe(Effect.scoped, Effect.runSync))

  it("shares its name in single mode only, and marks the disabled row", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(Locator.attr("name", "faq")).toHaveCount(3)
        .expect(Locator.attr("name", "sections")).toHaveCount(0)
        .expect(Locator.attr("aria-disabled", "true")).toHaveCount(1)
        .expect(Locator.attr("tabindex", "-1")).toHaveCount(0)
    }).pipe(Effect.scoped, Effect.runSync))
})
