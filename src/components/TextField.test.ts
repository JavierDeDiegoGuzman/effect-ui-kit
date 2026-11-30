import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { TextArea, TextField } from "./TextField.ts"

const Message = UiSchema.TaggedEnum({
  TypedEmail: { value: Schema.String },
  TypedNote: { value: Schema.String },
  Submitted: {}
})

const Harness = Html.component({
  name: "TextFieldHarness",
  model: Schema.Struct({ email: Schema.String, note: Schema.String, submitted: Schema.Number }),
  message: Message
}).make({
  init: () => ({ email: "", note: "", submitted: 0 }),
  update: ($, message) =>
    Message.match(message, {
      TypedEmail: ({ value }) => $.evolve({ email: value }),
      TypedNote: ({ value }) => $.evolve({ note: value }),
      Submitted: () => $.evolve({ submitted: (n) => n + 1 })
    }),
  view: (h, model) =>
    h.div(
      TextField(h, {
        id: "email",
        label: "Email",
        type: "email",
        value: model.email,
        description: "We never share it.",
        error: model.email.includes("@") || model.email === "" ? undefined : "Enter a valid email.",
        onInput: (value) => Message.TypedEmail({ value }),
        onEnter: Message.Submitted()
      }),
      TextArea(h, {
        id: "note",
        label: "Note",
        value: model.note,
        onInput: (value) => Message.TypedNote({ value }),
        onEnter: Message.Submitted()
      }),
      h.p.attr("role", "status").children(`${model.email}|${model.note}|${model.submitted}`)
    )
})

describe("TextField", () => {
  it("is a textbox named by its label; typing sends onInput", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.type(HtmlLocator.role("textbox", { name: "Email" }), "a@b.co")
        .expect(HtmlLocator.role("status")).toHaveText("a@b.co||0")
        .expect(HtmlLocator.role("textbox", { name: "Email" })).toHaveValue("a@b.co")
    }).pipe(Effect.scoped, Effect.runSync))

  it("an error marks the field invalid and is read with the description", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.type(HtmlLocator.role("textbox", { name: "Email" }), "nope")
        .expect(HtmlLocator.role("textbox", { name: "Email" })).toHaveAttribute("aria-invalid", "true")
        .expect(HtmlLocator.role("textbox", { name: "Email" })).toHaveAttribute("aria-describedby", "email-description email-error")
        .expect(Locator.attr("id", "email-error")).toHaveText("Enter a valid email.")
    }).pipe(Effect.scoped, Effect.runSync))

  it("Enter in a text field sends onEnter", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.keydown(HtmlLocator.role("textbox", { name: "Email" }), "Enter")
        .expect(HtmlLocator.role("status")).toHaveText("||1")
    }).pipe(Effect.scoped, Effect.runSync))

  it("in a text area, Enter adds a line and Ctrl+Enter sends onEnter", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.type(HtmlLocator.role("textbox", { name: "Note" }), "hi")
        .keydown(HtmlLocator.role("textbox", { name: "Note" }), "Enter").expectIgnored()
        .expect(HtmlLocator.role("status")).toHaveText("|hi|0")
        .keydown(HtmlLocator.role("textbox", { name: "Note" }), "Enter", { ctrl: true })
        .expect(HtmlLocator.role("status")).toHaveText("|hi|1")
    }).pipe(Effect.scoped, Effect.runSync))
})
