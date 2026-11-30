import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Badge } from "./Badge.ts"

const Harness = Html.component({
  name: "BadgeHarness",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div(
      Badge(h, { label: "Beta", tone: "ok", dot: true }),
      Badge(h, { label: "Failed", tone: "danger" }),
      Badge(h, { label: "3", tone: "solid", size: "sm", ariaLabel: "3 unread" })
    )
})

describe("Badge", () => {
  it("renders its label text", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(Locator.text("Beta")).toHaveText("Beta")
        .expect(Locator.text("3")).toHaveText("3")
    }).pipe(Effect.scoped, Effect.runSync))

  it("is an image named by its ariaLabel when it has one", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("img", { name: "3 unread" })).toHaveText("3")
    }).pipe(Effect.scoped, Effect.runSync))

  it("has no image role without an ariaLabel", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("img", { name: "Beta" })).toBeAbsent()
        .expect(HtmlLocator.role("img")).toHaveCount(1)
    }).pipe(Effect.scoped, Effect.runSync))
})
