import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { OtpInput } from "./OtpInput.ts"

const Message = UiSchema.TaggedEnum({
  ChangedCode: { value: Schema.String },
  CompletedCode: { value: Schema.String },
  ChangedRecovery: { value: Schema.String },
  ChangedExpired: { value: Schema.String }
})

export const title = "OtpInput"

export const Demo = Html.component({
  name: "OtpInputDemo",
  model: Schema.Struct({
    code: Schema.String,
    verified: Schema.Boolean,
    recovery: Schema.String,
    expired: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ code: "123", verified: false, recovery: "", expired: "826401" }),
  update: ($, message) =>
    Message.match(message, {
      ChangedCode: ({ value }) => $.evolve({ code: value, verified: false }),
      CompletedCode: ({ value }) => $.evolve({ code: value, verified: true }),
      ChangedRecovery: ({ value }) => $.evolve({ recovery: value }),
      ChangedExpired: ({ value }) => $.evolve({ expired: value })
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      OtpInput(h, {
        id: "demo-code",
        label: "Verification code",
        value: model.code,
        length: 6,
        groupSize: 3,
        description: "Enter the six-digit code we sent to ada@example.com.",
        name: "code",
        onChange: (value) => Message.ChangedCode({ value }),
        onComplete: (value) => Message.CompletedCode({ value })
      }),
      h.p.class("demo-note").attr("role", "status").children(
        model.verified ? "Verified" : `${model.code.length} of 6 digits`
      ),
      OtpInput(h, {
        id: "demo-recovery",
        label: "Recovery code",
        value: model.recovery,
        length: 4,
        pattern: "alphanumeric",
        description: "Letters and digits, like AB12.",
        onChange: (value) => Message.ChangedRecovery({ value })
      }),
      OtpInput(h, {
        id: "demo-disabled",
        label: "Disabled code",
        value: "482913",
        length: 6,
        groupSize: 3,
        disabled: true,
        onChange: (value) => Message.ChangedCode({ value })
      }),
      OtpInput(h, {
        id: "demo-expired",
        label: "Expired code",
        value: model.expired,
        length: 6,
        groupSize: 3,
        description: "The code from your last sign-in.",
        error: "That code has expired. Request a new one.",
        onChange: (value) => Message.ChangedExpired({ value })
      })
    )
})
