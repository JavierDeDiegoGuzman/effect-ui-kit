import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { PasswordInput } from "./PasswordInput.ts"

const Message = UiSchema.TaggedEnum({
  TypedSignIn: { value: Schema.String },
  TypedNew: { value: Schema.String },
  ToggledSignIn: { visible: Schema.Boolean },
  ToggledNew: { visible: Schema.Boolean },
  ToggledRecovery: { visible: Schema.Boolean },
  Submitted: {}
})

const Harness = Html.component({
  name: "PasswordInputHarness",
  model: Schema.Struct({
    signIn: Schema.String,
    newPassword: Schema.String,
    signInVisible: Schema.Boolean,
    newVisible: Schema.Boolean,
    recoveryVisible: Schema.Boolean,
    submitted: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({ signIn: "", newPassword: "", signInVisible: false, newVisible: false, recoveryVisible: false, submitted: 0 }),
  update: ($, message) =>
    Message.match(message, {
      TypedSignIn: ({ value }) => $.evolve({ signIn: value }),
      TypedNew: ({ value }) => $.evolve({ newPassword: value }),
      ToggledSignIn: ({ visible }) => $.evolve({ signInVisible: visible }),
      ToggledNew: ({ visible }) => $.evolve({ newVisible: visible }),
      ToggledRecovery: ({ visible }) => $.evolve({ recoveryVisible: visible }),
      Submitted: () => $.evolve({ submitted: (n) => n + 1 })
    }),
  view: (h, model) =>
    h.div(
      PasswordInput(h, {
        id: "sign-in",
        label: "Password",
        value: model.signIn,
        description: "The one you signed up with.",
        visible: model.signInVisible,
        onInput: (value) => Message.TypedSignIn({ value }),
        onVisibleChange: (visible) => Message.ToggledSignIn({ visible }),
        onEnter: Message.Submitted()
      }),
      PasswordInput(h, {
        id: "new",
        label: "New password",
        value: model.newPassword,
        autocomplete: "new-password",
        toggleLabel: "Show new password",
        visible: model.newVisible,
        onInput: (value) => Message.TypedNew({ value }),
        onVisibleChange: (visible) => Message.ToggledNew({ visible })
      }),
      PasswordInput(h, {
        id: "recovery",
        label: "Recovery key",
        value: "7Hq2-vX9p",
        readonly: true,
        toggleLabel: "Show recovery key",
        visible: model.recoveryVisible,
        onInput: (value) => Message.TypedNew({ value }),
        onVisibleChange: (visible) => Message.ToggledRecovery({ visible })
      }),
      PasswordInput(h, {
        id: "disabled",
        label: "Disabled password",
        value: "hunter22",
        disabled: true,
        toggleLabel: "Show disabled password",
        visible: false,
        onInput: (value) => Message.TypedNew({ value }),
        onVisibleChange: (visible) => Message.ToggledNew({ visible })
      }),
      h.p.attr("role", "status").children(
        `${model.signIn}|${model.newPassword}|${model.signInVisible}|${model.newVisible}|${model.submitted}`
      )
    )
})

describe("PasswordInput", () => {
  it("is a password field named by its label and described by its description; typing sends onInput", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.label("Password")).toHaveAttribute("type", "password")
        .expect(HtmlLocator.label("Password")).toHaveAttribute("autocomplete", "current-password")
        .expect(HtmlLocator.label("Password")).toHaveAttribute("aria-describedby", "sign-in-description")
        .expect(Locator.attr("id", "sign-in-description")).toHaveText("The one you signed up with.")
        .expect(HtmlLocator.label("New password")).toHaveAttribute("autocomplete", "new-password")
        .expect(HtmlLocator.label("Password")).toHaveAttribute("spellcheck", "false")
        .expect(HtmlLocator.label("Password")).toHaveAttribute("autocapitalize", "none")
        .type(HtmlLocator.label("Password"), "hunter22")
        .expect(HtmlLocator.role("status")).toHaveText("hunter22||false|false|0")
        .expect(HtmlLocator.label("Password")).toHaveValue("hunter22")
    }).pipe(Effect.scoped, Effect.runSync))

  it("the toggle is a button named Show password; pressing it shows the password and keeps its name", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("button", { name: "Show password" })).toHaveAttribute("aria-pressed", "false")
        .expect(HtmlLocator.role("button", { name: "Show password" })).toHaveAttribute("aria-controls", "sign-in")
        .click(HtmlLocator.role("button", { name: "Show password" }))
        .expect(HtmlLocator.label("Password")).toHaveAttribute("type", "text")
        .expect(HtmlLocator.label("Password")).toHaveValue("")
        .expect(HtmlLocator.role("button", { name: "Show password" })).toHaveAttribute("aria-pressed", "true")
        .click(HtmlLocator.role("button", { name: "Show password" }))
        .expect(HtmlLocator.label("Password")).toHaveAttribute("type", "password")
        .expect(HtmlLocator.role("button", { name: "Show password" })).toHaveAttribute("aria-pressed", "false")
    }).pipe(Effect.scoped, Effect.runSync))

  it("Enter in the input sends onEnter and never toggles", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.keydown(HtmlLocator.label("Password"), "Enter")
        .expect(HtmlLocator.role("status")).toHaveText("||false|false|1")
        .expect(HtmlLocator.role("button", { name: "Show password" })).toHaveAttribute("aria-pressed", "false")
        .keydown(HtmlLocator.label("Password"), "Enter", { composing: true }).expectIgnored()
        .expect(HtmlLocator.role("status")).toHaveText("||false|false|1")
    }).pipe(Effect.scoped, Effect.runSync))

  it("disabled disables the input and the toggle", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.label("Disabled password")).toBeDisabled()
        .expect(HtmlLocator.role("button", { name: "Show disabled password" })).toBeDisabled()
    }).pipe(Effect.scoped, Effect.runSync))

  it("a read-only field can still be shown", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.label("Recovery key")).toHaveAttribute("readonly", "")
        .click(HtmlLocator.role("button", { name: "Show recovery key" }))
        .expect(HtmlLocator.label("Recovery key")).toHaveAttribute("type", "text")
        .expect(HtmlLocator.label("Recovery key")).toHaveValue("7Hq2-vX9p")
        .expect(HtmlLocator.role("button", { name: "Show recovery key" })).toHaveAttribute("aria-pressed", "true")
    }).pipe(Effect.scoped, Effect.runSync))
})
