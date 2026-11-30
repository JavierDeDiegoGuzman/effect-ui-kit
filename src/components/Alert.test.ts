import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Alert } from "./Alert.ts"

const Message = UiSchema.TaggedEnum({ Retried: {}, Dismissed: {} })

const Harness = Html.component({
  name: "AlertHarness",
  model: Schema.Struct({ last: Schema.String }),
  message: Message
}).make({
  init: () => ({ last: "" }),
  update: ($, message) =>
    Message.match(message, {
      Retried: () => $.evolve({ last: "retried" }),
      Dismissed: () => $.evolve({ last: "dismissed" })
    }),
  view: (h, model) =>
    h.div(
      Alert(h, {
        tone: "danger",
        title: "Connection lost",
        text: "Retrying in 5 seconds…",
        action: { label: "Retry", onClick: Message.Retried() },
        onDismiss: Message.Dismissed()
      }),
      Alert(h, { text: "All changes saved." }),
      h.p.attr("role", "note").children(model.last)
    )
})

describe("Alert", () => {
  it("a danger alert is an alert with its text", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("alert")).toHaveText(/Connection lost/)
        .expect(HtmlLocator.role("alert")).toHaveText(/Retrying in 5 seconds…/)
    }).pipe(Effect.scoped, Effect.runSync))

  it("the action button sends its message", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("note")).toHaveText("")
        .click(HtmlLocator.role("button", { name: "Retry" }))
        .expect(HtmlLocator.role("note")).toHaveText("retried")
    }).pipe(Effect.scoped, Effect.runSync))

  it("the dismiss button is named Dismiss and sends onDismiss", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.click(HtmlLocator.role("button", { name: "Dismiss" }))
        .expect(HtmlLocator.role("note")).toHaveText("dismissed")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a neutral alert is a status", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("status")).toHaveText("All changes saved.")
    }).pipe(Effect.scoped, Effect.runSync))
})
