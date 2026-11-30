import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Button } from "./Button.ts"

const Message = UiSchema.TaggedEnum({ Saved: {}, Closed: {}, Sent: {} })

const Harness = Html.component({
  name: "ButtonHarness",
  model: Schema.Struct({ count: Schema.Number, last: Schema.String }),
  message: Message
}).make({
  init: () => ({ count: 0, last: "" }),
  update: ($, message) =>
    Message.match(message, {
      Saved: () => $.evolve({ count: (n) => n + 1, last: "saved" }),
      Closed: () => $.evolve({ count: (n) => n + 1, last: "closed" }),
      Sent: () => $.evolve({ count: (n) => n + 1, last: "sent" })
    }),
  view: (h, model) =>
    h.div(
      Button(h, { label: "Save", variant: "primary", onClick: Message.Saved() }),
      Button(h, { ariaLabel: "Close", icon: h.span.children("×"), onClick: Message.Closed() }),
      Button(h, { label: "Sending", pending: true, onClick: Message.Sent() }),
      Button(h, { label: "Off", disabled: true, onClick: Message.Sent() }),
      h.p.attr("role", "status").children(`${model.count} ${model.last}`)
    )
})

describe("Button", () => {
  it("is a button named by its label, and clicking sends onClick", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("status")).toHaveText("0")
        .click(HtmlLocator.role("button", { name: "Save" }))
        .expect(HtmlLocator.role("status")).toHaveText("1 saved")
    }).pipe(Effect.scoped, Effect.runSync))

  it("an icon-only button is named by ariaLabel", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.click(HtmlLocator.role("button", { name: "Close" }))
        .expect(HtmlLocator.role("status")).toHaveText("1 closed")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a pending button stays enabled but ignores presses", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("button", { name: "Sending" })).toBeDisabled(false)
        .click(HtmlLocator.role("button", { name: "Sending" })).expectIgnored()
        .expect(HtmlLocator.role("status")).toHaveText("0")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a disabled button is disabled", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("button", { name: "Off" })).toBeDisabled()
    }).pipe(Effect.scoped, Effect.runSync))
})
