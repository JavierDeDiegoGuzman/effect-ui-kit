import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Separator } from "./Separator.ts"

const Harness = Html.component({
  name: "SeparatorHarness",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div(
      Separator(h),
      Separator(h, { orientation: "vertical" }),
      Separator(h, { label: "or" }),
      Separator(h, { decorative: true }),
      Separator(h, { orientation: "vertical", decorative: true })
    )
})

describe("Separator", () => {
  it("is a native hr by default, plus a separator for the vertical and labelled ones", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(Locator.and(Locator.tag("hr"), Locator.attr("class", "ui-separator ui-separator-horizontal")))
        .toHaveCount(1)
        .expect(HtmlLocator.role("separator")).toHaveCount(3)
    }).pipe(Effect.scoped, Effect.runSync))

  it("marks the vertical one as a vertical separator", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(Locator.attr("aria-orientation", "vertical")).toHaveCount(1)
        .expect(Locator.attr("aria-orientation", "vertical")).toHaveAttribute("role", "separator")
    }).pipe(Effect.scoped, Effect.runSync))

  it("shows a label's text between the lines", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(Locator.text("or")).toHaveText("or")
        .expect(Locator.and(Locator.tag("hr"), Locator.attr("class", "ui-separator ui-separator-horizontal")))
        .toHaveCount(1)
    }).pipe(Effect.scoped, Effect.runSync))

  it("hides decorative ones from screen readers", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(Locator.attr("role", "none")).toHaveCount(2)
        .expect(Locator.attr("aria-hidden", "true")).toHaveCount(2)
        .expect(HtmlLocator.role("separator")).toHaveCount(3)
    }).pipe(Effect.scoped, Effect.runSync))
})
