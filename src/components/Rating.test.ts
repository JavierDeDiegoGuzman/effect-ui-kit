import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Rating } from "./Rating.ts"

const Message = UiSchema.TaggedEnum({
  RatedStay: { value: Schema.NullOr(Schema.Number) },
  RatedHalf: { value: Schema.NullOr(Schema.Number) },
  RatedGift: { value: Schema.NullOr(Schema.Number) },
  RatedAverage: { value: Schema.NullOr(Schema.Number) },
  RatedDifficulty: { value: Schema.NullOr(Schema.Number) }
})

const Harness = Html.component({
  name: "RatingHarness",
  model: Schema.Struct({
    stay: Schema.NullOr(Schema.Number),
    half: Schema.NullOr(Schema.Number),
    gift: Schema.NullOr(Schema.Number),
    difficulty: Schema.NullOr(Schema.Number)
  }),
  message: Message
}).make({
  init: () => ({ stay: 3, half: 3.5, gift: 4, difficulty: 2 }),
  update: ($, message) =>
    Message.match(message, {
      RatedStay: ({ value }) => $.evolve({ stay: value }),
      RatedHalf: ({ value }) => $.evolve({ half: value }),
      RatedGift: ({ value }) => $.evolve({ gift: value }),
      RatedAverage: ({ value }) => $.evolve({ gift: value }),
      RatedDifficulty: ({ value }) => $.evolve({ difficulty: value })
    }),
  view: (h, model) =>
    h.div(
      Rating(h, {
        name: "stay",
        legend: "Rate your stay",
        value: model.stay,
        onChange: (value) => Message.RatedStay({ value })
      }),
      Rating(h, {
        name: "half",
        legend: "Rate the app",
        half: true,
        value: model.half,
        onChange: (value) => Message.RatedHalf({ value })
      }),
      Rating(h, {
        name: "gift",
        legend: "Gift rating",
        deselectable: true,
        value: model.gift,
        onChange: (value) => Message.RatedGift({ value })
      }),
      Rating(h, {
        name: "average",
        legend: "Average rating",
        size: "sm",
        readonly: true,
        value: 4.5,
        onChange: (value) => Message.RatedAverage({ value })
      }),
      Rating(h, {
        name: "off",
        legend: "Disabled rating",
        disabled: true,
        value: 2,
        onChange: (value) => Message.RatedStay({ value })
      }),
      Rating(h, {
        name: "difficulty",
        legend: "Difficulty",
        max: 3,
        value: model.difficulty,
        valueLabel: (value) => `${value} of 3`,
        onChange: (value) => Message.RatedDifficulty({ value })
      }),
      h.p.attr("role", "status").children(
        `${model.stay ?? "none"} | ${model.half ?? "none"} | ${model.gift ?? "none"}`
      )
    )
})

const group = (name: string) => HtmlLocator.role("group", { name })
const radio = (name: string) => HtmlLocator.role("radio", { name })
const inside = (container: Locator.Locator, locator: Locator.Locator) => Locator.inside(container, locator)

describe("Rating", () => {
  it("is a group named by its legend, with one radio per star named by its score", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      const stay = group("Rate your stay")
      s.expect(stay).toHaveCount(1)
        .expect(inside(stay, radio("1 star"))).toHaveCount(1)
        .expect(inside(stay, radio("2 stars"))).toHaveCount(1)
        .expect(inside(stay, radio("3 stars"))).toHaveCount(1)
        .expect(inside(stay, radio("4 stars"))).toHaveCount(1)
        .expect(inside(stay, radio("5 stars"))).toHaveCount(1)
        .expect(inside(stay, radio("3 stars"))).toBeChecked()
        .expect(inside(stay, radio("4 stars"))).toBeChecked(false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("clicking a star checks it and sends its score", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.click(inside(group("Rate your stay"), radio("4 stars")))
        .expect(HtmlLocator.role("status")).toHaveText("4 | 3.5 | 4")
        .expect(inside(group("Rate your stay"), radio("4 stars"))).toBeChecked()
        .expect(inside(group("Rate your stay"), radio("3 stars"))).toBeChecked(false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("splits each star in two when half: each half is its own radio", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      const app = group("Rate the app")
      s.expect(inside(app, HtmlLocator.role("radio"))).toHaveCount(10)
        .expect(inside(app, radio("0.5 stars"))).toHaveCount(1)
        .expect(inside(app, radio("1.5 stars"))).toHaveCount(1)
        .expect(inside(app, radio("3.5 stars"))).toBeChecked()
        .click(inside(app, radio("2.5 stars")))
        .expect(HtmlLocator.role("status")).toHaveText("3 | 2.5 | 4")
        .expect(inside(app, radio("2.5 stars"))).toBeChecked()
    }).pipe(Effect.scoped, Effect.runSync))

  it("a click on the checked star clears a deselectable rating, and only that one", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      const gift = group("Gift rating")
      s.expect(inside(gift, radio("4 stars"))).toBeChecked()
        .click(inside(gift, radio("4 stars")))
        .expect(HtmlLocator.role("status")).toHaveText("3 | 3.5 | none")
        .expect(inside(gift, radio("4 stars"))).toBeChecked(false)
        .expect(inside(group("Rate your stay"), radio("3 stars"))).toBeChecked()
        .click(inside(gift, radio("4 stars")))
        .expect(HtmlLocator.role("status")).toHaveText("3 | 3.5 | 4")
        .expect(inside(gift, radio("4 stars"))).toBeChecked()
    }).pipe(Effect.scoped, Effect.runSync))

  it("Space on the checked star clears a deselectable rating", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      const gift = group("Gift rating")
      s.keydown(inside(gift, radio("4 stars")), " ")
        .expect(HtmlLocator.role("status")).toHaveText("3 | 3.5 | none")
        .expect(inside(gift, radio("4 stars"))).toBeChecked(false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("a read-only rating is one image named by its score, with no radios", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("img", { name: "4.5 out of 5 stars" })).toHaveCount(1)
        .expect(inside(group("Average rating"), HtmlLocator.role("radio"))).toHaveCount(0)
    }).pipe(Effect.scoped, Effect.runSync))

  it("a disabled rating disables every star", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(inside(group("Disabled rating"), radio("2 stars"))).toBeDisabled()
        .expect(inside(group("Disabled rating"), radio("5 stars"))).toBeDisabled()
    }).pipe(Effect.scoped, Effect.runSync))

  it("max sets the number of stars and valueLabel names each radio", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      const difficulty = group("Difficulty")
      s.expect(inside(difficulty, HtmlLocator.role("radio"))).toHaveCount(3)
        .expect(inside(difficulty, radio("2 of 3"))).toBeChecked()
        .expect(inside(difficulty, radio("3 of 3"))).toBeChecked(false)
    }).pipe(Effect.scoped, Effect.runSync))
})
