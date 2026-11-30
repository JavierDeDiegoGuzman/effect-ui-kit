import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, expect, it } from "vitest"
import { normalizeCode, OtpInput } from "./OtpInput.ts"

const Message = UiSchema.TaggedEnum({
  ChangedCode: { value: Schema.String },
  CompletedCode: { value: Schema.String },
  ChangedRecovery: { value: Schema.String },
  ChangedExpired: { value: Schema.String }
})

const Harness = Html.component({
  name: "OtpInputHarness",
  model: Schema.Struct({
    code: Schema.String,
    changes: Schema.Number,
    completes: Schema.Number,
    recovery: Schema.String,
    expired: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ code: "", changes: 0, completes: 0, recovery: "", expired: "826401" }),
  update: ($, message) =>
    Message.match(message, {
      ChangedCode: ({ value }) => $.evolve({ code: value, changes: (n) => n + 1 }),
      CompletedCode: ({ value }) => $.evolve({ code: value, completes: (n) => n + 1 }),
      ChangedRecovery: ({ value }) => $.evolve({ recovery: value }),
      ChangedExpired: ({ value }) => $.evolve({ expired: value })
    }),
  view: (h, model) =>
    h.div(
      OtpInput(h, {
        id: "code",
        label: "Verification code",
        value: model.code,
        length: 6,
        groupSize: 3,
        description: "The code we texted you.",
        name: "code",
        onChange: (value) => Message.ChangedCode({ value }),
        onComplete: (value) => Message.CompletedCode({ value })
      }),
      OtpInput(h, {
        id: "recovery",
        label: "Recovery code",
        value: model.recovery,
        length: 4,
        pattern: "alphanumeric",
        onChange: (value) => Message.ChangedRecovery({ value })
      }),
      OtpInput(h, {
        id: "disabled",
        label: "Disabled code",
        value: "482913",
        disabled: true,
        onChange: (value) => Message.ChangedCode({ value })
      }),
      OtpInput(h, {
        id: "expired",
        label: "Expired code",
        value: model.expired,
        error: "That code has expired. Request a new one.",
        onChange: (value) => Message.ChangedExpired({ value })
      }),
      h.p.attr("role", "status").children(
        `${model.code}|${model.changes}|${model.completes}|${model.recovery}`
      )
    )
})

describe("normalizeCode", () => {
  it("keeps digits and removes separators", () => {
    expect(normalizeCode("123-456", "digits", 6)).toBe("123456")
    expect(normalizeCode("12a34", "digits", 6)).toBe("1234")
  })

  it("uppercases an alphanumeric code and drops anything else", () => {
    expect(normalizeCode("ab12-cd34", "alphanumeric", 8)).toBe("AB12CD34")
    expect(normalizeCode(".a_1!", "alphanumeric", 8)).toBe("A1")
  })

  it("cuts the code to its length", () => {
    expect(normalizeCode("123456789", "digits", 6)).toBe("123456")
    expect(normalizeCode("ab12cd34", "alphanumeric", 4)).toBe("AB12")
  })
})

describe("OtpInput", () => {
  it("is one textbox named by its label; typing fills the code and completes on the last slot", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("status")).toHaveText("|0|0|")
        .type(HtmlLocator.role("textbox", { name: "Verification code" }), "1234")
        .expect(HtmlLocator.role("status")).toHaveText("1234|1|0|")
        .type(HtmlLocator.role("textbox", { name: "Verification code" }), "12345")
        .expect(HtmlLocator.role("status")).toHaveText("12345|2|0|")
        .type(HtmlLocator.role("textbox", { name: "Verification code" }), "123456")
        .expect(HtmlLocator.role("status")).toHaveText("123456|2|1|")
        .expect(HtmlLocator.role("textbox", { name: "Verification code" })).toHaveValue("123456")
    }).pipe(Effect.scoped, Effect.runSync))

  it("drops characters the pattern rejects and cuts the code to length", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.type(HtmlLocator.role("textbox", { name: "Verification code" }), "12ab34-5")
        .expect(HtmlLocator.role("status")).toHaveText("12345|1|0|")
        .type(HtmlLocator.role("textbox", { name: "Verification code" }), "123456789")
        .expect(HtmlLocator.role("status")).toHaveText("123456|1|1|")
    }).pipe(Effect.scoped, Effect.runSync))

  it("uppercases an alphanumeric code", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.type(HtmlLocator.role("textbox", { name: "Recovery code" }), "ab-12")
        .expect(HtmlLocator.role("status")).toHaveText("|0|0|AB12")
        .expect(HtmlLocator.role("textbox", { name: "Recovery code" })).toHaveValue("AB12")
    }).pipe(Effect.scoped, Effect.runSync))

  it("links the description and the error to the one input", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("textbox", { name: "Verification code" }))
        .toHaveAttribute("aria-describedby", "code-description")
        .expect(HtmlLocator.role("textbox", { name: "Verification code" }))
        .toHaveAttribute("name", "code")
        .expect(HtmlLocator.role("textbox", { name: "Verification code" }))
        .toHaveAttribute("autocomplete", "one-time-code")
        .expect(HtmlLocator.role("textbox", { name: "Verification code" }))
        .toHaveAttribute("inputmode", "numeric")
        .expect(HtmlLocator.role("textbox", { name: "Verification code" }))
        .toHaveAttribute("spellcheck", "false")
        .expect(HtmlLocator.role("textbox", { name: "Expired code" }))
        .toHaveAttribute("aria-describedby", "expired-error")
        .expect(HtmlLocator.role("textbox", { name: "Expired code" }))
        .toHaveAttribute("aria-invalid", "true")
        .expect(Locator.attr("id", "expired-error")).toHaveText("That code has expired. Request a new one.")
    }).pipe(Effect.scoped, Effect.runSync))

  it("asks for a text keyboard and capitals for an alphanumeric code", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("textbox", { name: "Recovery code" }))
        .toHaveAttribute("inputmode", "text")
        .expect(HtmlLocator.role("textbox", { name: "Recovery code" }))
        .toHaveAttribute("autocapitalize", "characters")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a disabled code is disabled and keeps its value", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("textbox", { name: "Disabled code" }))
        .toBeDisabled()
        .expect(HtmlLocator.role("textbox", { name: "Disabled code" }))
        .toHaveValue("482913")
    }).pipe(Effect.scoped, Effect.runSync))
})
