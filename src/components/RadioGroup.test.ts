import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { RadioGroup } from "./RadioGroup.ts"

const Message = UiSchema.TaggedEnum({
  PickedShipping: { value: Schema.String },
  PickedWindow: { value: Schema.String }
})

const Harness = Html.component({
  name: "RadioGroupHarness",
  model: Schema.Struct({
    shipping: Schema.NullOr(Schema.String),
    window: Schema.NullOr(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({ shipping: "standard", window: null }),
  update: ($, message) =>
    Message.match(message, {
      PickedShipping: ({ value }) => $.evolve({ shipping: value }),
      PickedWindow: ({ value }) => $.evolve({ window: value })
    }),
  view: (h, model) =>
    h.div(
      RadioGroup(h, {
        name: "shipping",
        legend: "Shipping speed",
        value: model.shipping,
        onChange: (value) => Message.PickedShipping({ value }),
        options: [
          { value: "standard", label: "Standard", description: "Free, 5 to 7 days." },
          { value: "express", label: "Express" },
          { value: "overnight", label: "Overnight", disabled: true }
        ]
      }),
      RadioGroup(h, {
        name: "window",
        legend: "Delivery window",
        hideLegend: true,
        required: true,
        value: model.window,
        error: "Choose a delivery window.",
        onChange: (value) => Message.PickedWindow({ value }),
        options: [
          { value: "morning", label: "Morning" },
          { value: "afternoon", label: "Afternoon" }
        ]
      }),
      RadioGroup(h, {
        name: "region",
        legend: "Region",
        value: "europe",
        disabled: true,
        onChange: (value) => Message.PickedShipping({ value }),
        options: [
          { value: "europe", label: "Europe" },
          { value: "americas", label: "Americas" }
        ]
      }),
      h.p.attr("role", "status").children(`${model.shipping ?? "none"} | ${model.window ?? "none"}`)
    )
})

describe("RadioGroup", () => {
  it("is a group named by its legend; clicking one option checks it and unchecks the rest", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("group", { name: "Shipping speed" })).toHaveCount(1)
        .expect(HtmlLocator.role("radio", { name: "Standard" })).toBeChecked()
        .click(HtmlLocator.role("radio", { name: "Express" }))
        .expect(HtmlLocator.role("status")).toHaveText("express | none")
        .expect(HtmlLocator.role("radio", { name: "Express" })).toBeChecked()
        .expect(HtmlLocator.role("radio", { name: "Standard" })).toBeChecked(false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("clicking the label text checks its radio", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.click(Locator.text("Express", { exact: true }))
        .expect(HtmlLocator.role("status")).toHaveText("express | none")
        .expect(HtmlLocator.role("radio", { name: "Express" })).toBeChecked()
    }).pipe(Effect.scoped, Effect.runSync))

  it("a disabled option is disabled and a disabled group disables every radio", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("radio", { name: "Overnight" })).toBeDisabled()
        .expect(HtmlLocator.role("radio", { name: "Europe" })).toBeDisabled()
        .expect(HtmlLocator.role("radio", { name: "Americas" })).toBeDisabled()
    }).pipe(Effect.scoped, Effect.runSync))

  it("nothing is checked when the value is null, and the error is linked to the group", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("radio", { name: "Morning" })).toBeChecked(false)
        .expect(HtmlLocator.role("radio", { name: "Afternoon" })).toBeChecked(false)
        .expect(HtmlLocator.role("group", { name: "Delivery window" }))
        .toHaveAttribute("aria-describedby", "window-error")
        .expect(HtmlLocator.role("group", { name: "Delivery window" })).toHaveAttribute("aria-invalid", "true")
        .expect(Locator.text("Choose a delivery window.", { exact: true })).toHaveCount(1)
        .click(HtmlLocator.role("radio", { name: "Morning" }))
        .expect(HtmlLocator.role("status")).toHaveText("standard | morning")
        .expect(HtmlLocator.role("radio", { name: "Morning" })).toBeChecked()
    }).pipe(Effect.scoped, Effect.runSync))

  it("an option description is linked to its radio, and required reaches every radio", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("radio", { name: "Standard" }))
        .toHaveAttribute("aria-describedby", "shipping-standard-description")
        .expect(HtmlLocator.role("radio", { name: "Morning" })).toHaveAttribute("required", "")
    }).pipe(Effect.scoped, Effect.runSync))
})
