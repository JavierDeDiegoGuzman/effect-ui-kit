import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { SegmentedControl } from "./SegmentedControl.ts"

const Message = UiSchema.TaggedEnum({ Picked: { value: Schema.String } })

const Harness = Html.component({
  name: "SegmentedControlHarness",
  model: Schema.Struct({ value: Schema.String }),
  message: Message
}).make({
  init: () => ({ value: "day" }),
  update: ($, message) => $.evolve({ value: message.value }),
  view: (h, model) =>
    // The click handler stands for the page around the control, so a click on
    // a disabled segment reaches the scene instead of finding nothing to hear it.
    h.div.on("click", () => undefined).children(
      SegmentedControl(h, {
        name: "range",
        legend: "Range",
        required: true,
        value: model.value,
        options: [
          { value: "day", label: "Day" },
          { value: "week", label: "Week" },
          { value: "month", label: "Month", disabled: true }
        ],
        onChange: (value) => Message.Picked({ value })
      }),
      h.p.attr("role", "status").children(model.value)
    )
})

describe("SegmentedControl", () => {
  it("is a group named by its legend, with one radio per option and the value checked", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("group", { name: "Range" })).toHaveAccessibleName("Range")
        .expect(HtmlLocator.role("radio", { name: "Day", checked: true })).toBeChecked()
        .expect(HtmlLocator.role("radio", { name: "Week" })).toBeChecked(false)
        .expect(HtmlLocator.role("radio", { name: "Month" })).toBeChecked(false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("sends the picked value when another radio is clicked", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("status")).toHaveText("day")
        .click(HtmlLocator.role("radio", { name: "Week" }))
        .expect(HtmlLocator.role("status")).toHaveText("week")
        .expect(HtmlLocator.role("radio", { name: "Week", checked: true })).toBeChecked()
        .expect(HtmlLocator.role("radio", { name: "Day" })).toBeChecked(false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("does not change the value when a disabled option is clicked", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("radio", { name: "Month" })).toBeDisabled()
        .click("Month")
        .expectIgnored()
        .expect(HtmlLocator.role("status")).toHaveText("day")
        .expect(HtmlLocator.role("radio", { name: "Day" })).toBeChecked()
        .expect(HtmlLocator.role("radio", { name: "Month" })).toBeChecked(false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("required makes every radio required, so a form can't submit without a choice", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("radio", { name: "Day" })).toHaveAttribute("required", "")
        .expect(HtmlLocator.role("radio", { name: "Week" })).toHaveAttribute("required", "")
    }).pipe(Effect.scoped, Effect.runSync))
})
