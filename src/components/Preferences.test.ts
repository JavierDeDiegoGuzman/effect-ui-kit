import { Html } from "@effect/ui/html"
import { HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Preferences } from "./Preferences.ts"

const Harness = Html.component({
  name: "PreferencesHarness",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div(
      Preferences(h, { theme: "dark", motion: "reduce", attributes: { view: "grid" }, children: [h.p.attr("data-testid", "a").children("A")] }),
      Preferences(h, { theme: "system", children: [h.p.attr("data-testid", "b").children("B")] })
    )
})

describe("Preferences", () => {
  it("writes the forced theme, reduced motion and other preferences as data attributes", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      const first = Locator.and(Locator.className("ui-preferences"), Locator.attr("data-view"))
      s.expect(first).toHaveAttributes({ "data-theme": "dark", "data-motion": "reduce", "data-view": "grid" })
    }).pipe(Effect.scoped, Effect.runSync))

  it("system adds no theme or motion attribute", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      const second = Locator.and(Locator.className("ui-preferences"), Locator.not(Locator.attr("data-view")))
      s.expect(second).toHaveAttribute("data-theme", false)
        .expect(second).toHaveAttribute("data-motion", false)
    }).pipe(Effect.scoped, Effect.runSync))
})
