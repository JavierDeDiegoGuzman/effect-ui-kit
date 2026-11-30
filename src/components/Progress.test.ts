import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Progress } from "./Progress.ts"

const Harness = Html.component({
  name: "ProgressHarness",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div(
      Progress(h, { id: "upload", label: "Uploading photos", value: 40, showValue: true }),
      Progress(h, {
        id: "setup",
        label: "Account setup",
        value: 3,
        max: 12,
        valueLabel: "Step 3 of 12",
        showValue: true
      }),
      Progress(h, { id: "over", label: "Over the limit", value: 120, showValue: true }),
      Progress(h, { id: "under", label: "Below zero", value: -5, showValue: true }),
      Progress(h, { id: "waiting", label: "Connecting to server", value: null }),
      Progress(h, { id: "hidden", label: "Background sync", value: 60, hideLabel: true, showValue: true }),
      Progress(h, { id: "small", label: "Small bar", value: 60, size: "sm" })
    )
})

const bar = (name: string) => HtmlLocator.role("progressbar", { name })

describe("Progress", () => {
  it("is a progressbar named by its label, with its range, value and visible value", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(bar("Uploading photos"))
        .toHaveAttributes({
          "aria-valuemin": "0",
          "aria-valuemax": "100",
          "aria-valuenow": "40",
          "aria-valuetext": false
        })
        .expect(Locator.text("40%", { exact: true })).toHaveText("40%")
    }).pipe(Effect.scoped, Effect.runSync))

  it("max sets the range and valueLabel replaces the percentage for screen readers", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(bar("Account setup"))
        .toHaveAttributes({
          "aria-valuemax": "12",
          "aria-valuenow": "3",
          "aria-valuetext": "Step 3 of 12"
        })
        .expect(Locator.text("25%", { exact: true })).toHaveText("25%")
    }).pipe(Effect.scoped, Effect.runSync))

  it("clamps a value above max and below zero", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(bar("Over the limit")).toHaveAttribute("aria-valuenow", "100")
        .expect(Locator.text("100%", { exact: true })).toHaveText("100%")
        .expect(bar("Below zero")).toHaveAttribute("aria-valuenow", "0")
        .expect(Locator.text("0%", { exact: true })).toHaveText("0%")
    }).pipe(Effect.scoped, Effect.runSync))

  it("indeterminate has no value and shows no value text", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(bar("Connecting to server"))
        .toHaveAttributes({ "aria-valuenow": false, "aria-valuetext": false })
        .expect(Locator.inside(Locator.className("is-indeterminate"), Locator.className("ui-progress-value")))
        .toBeAbsent()
    }).pipe(Effect.scoped, Effect.runSync))

  it("hideLabel keeps the name but hides the text; the label row still shows the value", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(bar("Background sync")).toHaveAttribute("aria-valuenow", "60")
      s.expect(Locator.attr("id", "hidden")).toHaveAttribute("class", /ui-visually-hidden/)
        .expect(Locator.text("60%", { exact: true })).toHaveText("60%")
    }).pipe(Effect.scoped, Effect.runSync))

  it("size sm marks the small bar", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(Locator.className("is-sm")).toHaveCount(1)
        .expect(bar("Small bar")).toHaveCount(1)
    }).pipe(Effect.scoped, Effect.runSync))
})
