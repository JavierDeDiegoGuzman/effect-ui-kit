import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { RangeSlider, Slider } from "./Slider.ts"

const Message = UiSchema.TaggedEnum({
  MovedVolume: { value: Schema.Number },
  MovedPrice: { low: Schema.Number, high: Schema.Number }
})

const Harness = Html.component({
  name: "SliderHarness",
  model: Schema.Struct({
    volume: Schema.Number,
    price: Schema.Tuple([Schema.Number, Schema.Number])
  }),
  message: Message
}).make({
  init: () => ({ volume: 40, price: [40, 160] }),
  update: ($, message) =>
    Message.match(message, {
      MovedVolume: ({ value }) => $.evolve({ volume: value }),
      MovedPrice: ({ low, high }) => $.evolve({ price: [low, high] })
    }),
  view: (h, model) =>
    h.div(
      h.div.style({ display: "grid", gap: "16px", width: "360px" }).children(
        Slider(h, {
          id: "volume",
          label: "Volume",
          value: model.volume,
          showValue: true,
          valueLabel: (value) => `${value} %`,
          description: "How loud notifications play.",
          marks: [{ value: 0, label: "0" }, { value: 50, label: "50" }, { value: 100, label: "100" }],
          onChange: (value) => Message.MovedVolume({ value })
        }),
        Slider(h, {
          id: "boost",
          label: "Boost",
          value: 30,
          description: "Extra gain on quiet audio.",
          error: "Keep it under 90 %.",
          onChange: (value) => Message.MovedVolume({ value })
        }),
        Slider(h, {
          id: "brightness",
          label: "Brightness",
          value: 60,
          disabled: true,
          onChange: (value) => Message.MovedVolume({ value })
        }),
        RangeSlider(h, {
          id: "price",
          label: "Price",
          values: model.price,
          labels: ["Minimum price", "Maximum price"],
          min: 0,
          max: 200,
          step: 10,
          showValue: true,
          valueLabel: (value) => `${value} €`,
          onChange: (values) => Message.MovedPrice({ low: values[0], high: values[1] })
        })
      ),
      h.p.attr("role", "status").children(`${model.volume} · ${model.price[0]}-${model.price[1]}`)
    )
})

describe("Slider", () => {
  it("is a slider named by its label, with its value and formatted text; typing sends the value", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("slider", { name: "Volume" }))
        .toHaveValue("40")
        .expect(HtmlLocator.role("slider", { name: "Volume" }))
        .toHaveAttribute("aria-valuetext", "40 %")
        .expect(HtmlLocator.role("status")).toHaveText("40 · 40-160")
        .type(HtmlLocator.role("slider", { name: "Volume" }), "65")
        .expect(HtmlLocator.role("slider", { name: "Volume" })).toHaveValue("65")
        .expect(HtmlLocator.role("status")).toHaveText("65 · 40-160")
    }).pipe(Effect.scoped, Effect.runSync))

  it("clamps a value to the ends of the range", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.type(HtmlLocator.role("slider", { name: "Volume" }), "150")
        .expect(HtmlLocator.role("status")).toHaveText("100 · 40-160")
        .type(HtmlLocator.role("slider", { name: "Volume" }), "-5")
        .expect(HtmlLocator.role("status")).toHaveText("0 · 40-160")
    }).pipe(Effect.scoped, Effect.runSync))

  it("links its description and error, and marks itself invalid", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("slider", { name: "Boost" }))
        .toHaveAttribute("aria-describedby", "boost-description boost-error")
        .expect(HtmlLocator.role("slider", { name: "Boost" }))
        .toHaveAttribute("aria-invalid", "true")
        .expect(HtmlLocator.role("slider", { name: "Volume" }))
        .toHaveAttribute("aria-describedby", "volume-description")
        .expect(HtmlLocator.role("slider", { name: "Volume" }))
        .toHaveAttribute("aria-invalid", false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("draws its marks under the track, hidden from screen readers", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(Locator.className("ui-slider-marks")).toHaveAttribute("aria-hidden", "true")
        .expect(Locator.className("ui-slider-mark")).toHaveCount(3)
        .expect(Locator.text("50")).toExist()
    }).pipe(Effect.scoped, Effect.runSync))

  it("is disabled as a whole when `disabled` is set", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("slider", { name: "Brightness" })).toBeDisabled()
        .expect(HtmlLocator.role("slider", { name: "Volume" })).toBeDisabled(false)
    }).pipe(Effect.scoped, Effect.runSync))
})

describe("RangeSlider", () => {
  it("is a group named by its label with two thumbs named by theirs", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("group", { name: "Price" })).toExist()
        .expect(HtmlLocator.role("slider", { name: "Minimum price" }))
        .toHaveValue("40")
        .expect(HtmlLocator.role("slider", { name: "Minimum price" }))
        .toHaveAttribute("aria-valuetext", "40 €")
        .expect(HtmlLocator.role("slider", { name: "Maximum price" }))
        .toHaveValue("160")
        .expect(HtmlLocator.role("slider", { name: "Maximum price" }))
        .toHaveAttribute("aria-valuetext", "160 €")
    }).pipe(Effect.scoped, Effect.runSync))

  it("keeps each thumb from passing the other", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.type(HtmlLocator.role("slider", { name: "Maximum price" }), "100")
        .expect(HtmlLocator.role("status")).toHaveText("40 · 40-100")
        .type(HtmlLocator.role("slider", { name: "Minimum price" }), "150")
        .expect(HtmlLocator.role("status")).toHaveText("40 · 100-100")
        .type(HtmlLocator.role("slider", { name: "Maximum price" }), "20")
        .expect(HtmlLocator.role("status")).toHaveText("40 · 100-100")
    }).pipe(Effect.scoped, Effect.runSync))

  it("shows both ends in the label row", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("group", { name: "Price" })).toExist()
        .type(HtmlLocator.role("slider", { name: "Maximum price" }), "80")
        .expect(Locator.text("40 € – 80 €")).toExist()
    }).pipe(Effect.scoped, Effect.runSync))
})
