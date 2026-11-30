import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { TimeInput } from "./TimeInput.ts"

const Message = UiSchema.TaggedEnum({
  UpdatedMeeting: { value: Schema.String },
  UpdatedClosing: { value: Schema.String },
  UpdatedReminder: { value: Schema.String }
})

export const title = "TimeInput"

export const Demo = Html.component({
  name: "TimeInputDemo",
  model: Schema.Struct({
    meeting: Schema.String,
    closing: Schema.String,
    reminder: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ meeting: "09:30", closing: "18:45", reminder: "" }),
  update: ($, message) =>
    Message.match(message, {
      UpdatedMeeting: ({ value }) => $.evolve({ meeting: value }),
      UpdatedClosing: ({ value }) => $.evolve({ closing: value }),
      UpdatedReminder: ({ value }) => $.evolve({ reminder: value })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "18px", width: "100%", maxWidth: "420px" }).children(
      TimeInput(h, {
        id: "demo-timeinput-meeting",
        label: "Meeting time",
        value: model.meeting,
        description: "12-hour clock. Type 0930 then P for a quarter to ten at night.",
        onChange: (value) => Message.UpdatedMeeting({ value })
      }),
      TimeInput(h, {
        id: "demo-timeinput-closing",
        label: "Closing time",
        value: model.closing,
        locale: "es",
        hour12: false,
        description: "24-hour clock, as es writes it.",
        onChange: (value) => Message.UpdatedClosing({ value })
      }),
      TimeInput(h, {
        id: "demo-timeinput-empty",
        label: "Reminder",
        value: model.reminder,
        description: "Start empty and step the hour with the arrow keys.",
        onChange: (value) => Message.UpdatedReminder({ value })
      }),
      h.p.class("demo-note").attr("role", "status").children(
        `Meeting ${model.meeting === "" ? "empty" : model.meeting} · Closing ${
          model.closing === "" ? "empty" : model.closing
        }`
      )
    )
})
