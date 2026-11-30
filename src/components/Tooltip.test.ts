import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Tooltip } from "./Tooltip.ts"

const Message = UiSchema.TaggedEnum({
  RequestedTooltip: { open: Schema.Boolean },
  PressedTooltip: { name: Schema.String }
})

const bold = <Msg>(h: Html.H<Msg>) =>
  h.svg.attr("viewBox", "0 0 16 16").attr("fill", "none").attr("stroke", "currentColor").attr("stroke-width", "1.5")
    .children(h.path.attr("d", "M4 3h5a2.5 2.5 0 0 1 0 5H4zM4 8h5.5a2.5 2.5 0 0 1 0 5H4z"))

const Harness = Html.component({
  name: "TooltipHarness",
  model: Schema.Struct({ open: Schema.Boolean, clicks: Schema.Number }),
  message: Message
}).make({
  init: () => ({ open: false, clicks: 0 }),
  update: ($, message) =>
    Message.match(message, {
      RequestedTooltip: ({ open }) => $.evolve({ open }),
      PressedTooltip: () => $.evolve({ clicks: (n) => n + 1 })
    }),
  view: (h, model) =>
    h.div(
      Tooltip(h, {
        id: "tip",
        text: "Make the text bold",
        open: model.open,
        onOpenChange: (open) => Message.RequestedTooltip({ open }),
        ariaLabel: "Bold",
        icon: bold(h),
        onClick: Message.PressedTooltip({ name: "Bold" })
      }),
      h.p.attr("role", "status").children(`${model.open ? "open" : "closed"} ${model.clicks}`)
    )
})

const trigger = HtmlLocator.role("button", { name: "Bold" })
const bubble = Locator.attr("id", "tip")
const hover = (pointerType: "mouse" | "touch") => ({ pointerType })

describe("Tooltip", () => {
  it("is a button described by a tooltip element holding the text", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(trigger).toHaveAttribute("aria-describedby", "tip")
        .expect(bubble).toHaveAttribute("role", "tooltip")
        .expect(bubble).toHaveText("Make the text bold")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a hover opens it and leaving closes it, once each", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("status")).toHaveText("closed 0")
        .fire(trigger, "pointerenter", hover("mouse"))
        .expect(HtmlLocator.role("status")).toHaveText("open 0")
        .fire(trigger, "pointerenter", hover("mouse")).expectIgnored()
        .fire(trigger, "pointerleave", hover("mouse"))
        .expect(HtmlLocator.role("status")).toHaveText("closed 0")
        .fire(trigger, "pointerleave", hover("mouse")).expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("keyboard focus opens it, a click's focus doesn't, and blur closes it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.fire(trigger, "focus", { focusVisible: false }).expectIgnored()
        .focus(trigger)
        .expect(HtmlLocator.role("status")).toHaveText("open 0")
        .blur(trigger)
        .expect(HtmlLocator.role("status")).toHaveText("closed 0")
    }).pipe(Effect.scoped, Effect.runSync))

  it("Escape closes it while open and is ignored while closed", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.fire(trigger, "keydown", { key: "Escape" }).expectIgnored()
        .focus(trigger)
        .expect(HtmlLocator.role("status")).toHaveText("open 0")
        .fire(trigger, "keydown", { key: "a" }).expectIgnored()
        .fire(trigger, "keydown", { key: "Escape" })
        .expect(HtmlLocator.role("status")).toHaveText("closed 0")
    }).pipe(Effect.scoped, Effect.runSync))

  it("clicking the trigger runs its action", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.click(trigger)
        .expect(HtmlLocator.role("status")).toHaveText("closed 1")
    }).pipe(Effect.scoped, Effect.runSync))
})
