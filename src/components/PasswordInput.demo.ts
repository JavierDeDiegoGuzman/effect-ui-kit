import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { PasswordInput } from "./PasswordInput.ts"

const Message = UiSchema.TaggedEnum({
  TypedSignIn: { value: Schema.String },
  TypedNew: { value: Schema.String },
  TypedShown: { value: Schema.String },
  ToggledSignIn: { visible: Schema.Boolean },
  ToggledNew: { visible: Schema.Boolean },
  ToggledRecovery: { visible: Schema.Boolean },
  ToggledShown: { visible: Schema.Boolean },
  Submitted: {}
})

export const title = "Password input"

export const Demo = Html.component({
  name: "PasswordInputDemo",
  model: Schema.Struct({
    signIn: Schema.String,
    newPassword: Schema.String,
    shown: Schema.String,
    signInVisible: Schema.Boolean,
    newVisible: Schema.Boolean,
    recoveryVisible: Schema.Boolean,
    shownVisible: Schema.Boolean,
    submitted: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({
    signIn: "",
    newPassword: "",
    shown: "maple-orbit-42",
    signInVisible: false,
    newVisible: false,
    recoveryVisible: false,
    shownVisible: true,
    submitted: 0
  }),
  update: ($, message) =>
    Message.match(message, {
      TypedSignIn: ({ value }) => $.evolve({ signIn: value }),
      TypedNew: ({ value }) => $.evolve({ newPassword: value }),
      TypedShown: ({ value }) => $.evolve({ shown: value }),
      ToggledSignIn: ({ visible }) => $.evolve({ signInVisible: visible }),
      ToggledNew: ({ visible }) => $.evolve({ newVisible: visible }),
      ToggledRecovery: ({ visible }) => $.evolve({ recoveryVisible: visible }),
      ToggledShown: ({ visible }) => $.evolve({ shownVisible: visible }),
      Submitted: () => $.evolve({ submitted: (n) => n + 1 })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "18px", maxWidth: "420px" }).children(
      PasswordInput(h, {
        id: "demo-sign-in",
        label: "Password",
        value: model.signIn,
        placeholder: "Your password",
        required: true,
        visible: model.signInVisible,
        onInput: (value) => Message.TypedSignIn({ value }),
        onVisibleChange: (visible) => Message.ToggledSignIn({ visible }),
        onEnter: Message.Submitted()
      }),
      PasswordInput(h, {
        id: "demo-new",
        label: "New password",
        autocomplete: "new-password",
        value: model.newPassword,
        description: "At least 12 characters",
        toggleLabel: "Show new password",
        error: model.newPassword !== "" && model.newPassword.length < 12
          ? "Use at least 12 characters."
          : undefined,
        visible: model.newVisible,
        onInput: (value) => Message.TypedNew({ value }),
        onVisibleChange: (visible) => Message.ToggledNew({ visible })
      }),
      PasswordInput(h, {
        id: "demo-readout",
        label: "Recovery key",
        value: "7Hq2-vX9p-Lm4c",
        readonly: true,
        description: "You can show it, but not change it.",
        toggleLabel: "Show recovery key",
        visible: model.recoveryVisible,
        onInput: (value) => Message.TypedShown({ value }),
        onVisibleChange: (visible) => Message.ToggledRecovery({ visible })
      }),
      PasswordInput(h, {
        id: "demo-shown",
        label: "Wi-Fi password",
        autocomplete: "new-password",
        value: model.shown,
        description: "Guests read it from here, so it starts shown.",
        toggleLabel: "Show Wi-Fi password",
        visible: model.shownVisible,
        onInput: (value) => Message.TypedShown({ value }),
        onVisibleChange: (visible) => Message.ToggledShown({ visible })
      }),
      PasswordInput(h, {
        id: "demo-disabled",
        label: "Disabled",
        value: "hunter22",
        disabled: true,
        description: "Your administrator manages this password.",
        toggleLabel: "Show disabled password",
        visible: false,
        onInput: (value) => Message.TypedSignIn({ value }),
        onVisibleChange: (visible) => Message.ToggledSignIn({ visible })
      }),
      h.p.class("demo-note").attr("role", "status").children(
        `Signed in ${model.submitted} times. Password is ${model.signInVisible ? "shown" : "hidden"}; new password ${model.newVisible ? "shown" : "hidden"}.`
      )
    )
})
