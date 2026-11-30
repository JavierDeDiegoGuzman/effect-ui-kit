import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Meter } from "./Meter.ts"

const Harness = Html.component({
  name: "MeterHarness",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div(
      Meter(h, {
        id: "fine",
        label: "Storage: plenty free",
        value: 30,
        low: 50,
        high: 80,
        optimum: 0,
        showValue: true
      }),
      Meter(h, {
        id: "filling",
        label: "Storage: filling up",
        value: 75,
        low: 50,
        high: 80,
        optimum: 0,
        showValue: true
      }),
      Meter(h, {
        id: "full",
        label: "Storage: almost full",
        value: 95,
        low: 50,
        high: 80,
        optimum: 0,
        showValue: true
      }),
      Meter(h, {
        id: "battery",
        label: "Battery level",
        value: 95,
        low: 20,
        high: 40,
        optimum: 100,
        showValue: true
      }),
      Meter(h, {
        id: "requests",
        label: "API requests",
        value: 800,
        max: 1000,
        valueLabel: "800 of 1,000 requests",
        showValue: true
      }),
      Meter(h, {
        id: "score",
        label: "Credit score",
        value: 720,
        min: 300,
        max: 850,
        showValue: true
      }),
      Meter(h, {
        id: "clamped",
        label: "Clamped",
        value: 120,
        low: 50,
        high: 80,
        optimum: 0,
        showValue: true
      }),
      Meter(h, { id: "hidden", label: "Hidden quota", value: 40, hideLabel: true, showValue: true })
    )
})

const meter = (name: string) => HtmlLocator.role("meter", { name })
const fill = (name: string) => Locator.inside(meter(name), Locator.className("ui-meter-fill"))

describe("Meter", () => {
  it("is a meter named by its label, with the default range and its value", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(meter("Storage: plenty free"))
        .toHaveAttributes({
          "aria-valuemin": "0",
          "aria-valuemax": "100",
          "aria-valuenow": "30",
          "aria-valuetext": false
        })
        .expect(Locator.text("30%", { exact: true })).toHaveText("30%")
    }).pipe(Effect.scoped, Effect.runSync))

  it("min and max move the range and the percentage", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(meter("Credit score"))
        .toHaveAttributes({
          "aria-valuemin": "300",
          "aria-valuemax": "850",
          "aria-valuenow": "720"
        })
        .expect(Locator.text("76%", { exact: true })).toHaveText("76%")
    }).pipe(Effect.scoped, Effect.runSync))

  it("colours the fill by the low, high and optimum zones", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(fill("Storage: plenty free")).toHaveAttribute("class", /is-optimum/)
        .expect(fill("Storage: filling up")).toHaveAttribute("class", /is-warn/)
        .expect(fill("Storage: almost full")).toHaveAttribute("class", /is-danger/)
        // With a high optimum, a high reading is the best one.
        .expect(fill("Battery level")).toHaveAttribute("class", /is-optimum/)
    }).pipe(Effect.scoped, Effect.runSync))

  it("valueLabel replaces the percentage for screen readers", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(meter("API requests"))
        .toHaveAttributes({
          "aria-valuemax": "1000",
          "aria-valuenow": "800",
          "aria-valuetext": "800 of 1,000 requests"
        })
        .expect(Locator.text("80%", { exact: true })).toHaveText("80%")
    }).pipe(Effect.scoped, Effect.runSync))

  it("clamps a value above max", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(meter("Clamped")).toHaveAttribute("aria-valuenow", "100")
        .expect(Locator.text("100%", { exact: true })).toHaveText("100%")
        .expect(fill("Clamped")).toHaveAttribute("class", /is-danger/)
    }).pipe(Effect.scoped, Effect.runSync))

  it("hideLabel keeps the name but hides the text", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(meter("Hidden quota")).toHaveAttribute("aria-valuenow", "40")
        .expect(Locator.attr("id", "hidden")).toHaveAttribute("class", /ui-visually-hidden/)
        .expect(Locator.text("40%", { exact: true })).toHaveText("40%")
    }).pipe(Effect.scoped, Effect.runSync))
})
