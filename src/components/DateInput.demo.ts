import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { DateInput } from "./DateInput.ts"

const Message = UiSchema.TaggedEnum({
  UpdatedBirthday: { value: Schema.String },
  UpdatedSpanish: { value: Schema.String },
  UpdatedLeapDay: { value: Schema.String },
  UpdatedDeadline: { value: Schema.String },
  UpdatedStart: { value: Schema.String }
})

/** A fixed day, so the demo and the tests don't depend on when they run. */
const today = "2026-11-30"

export const title = "DateInput"

export const Demo = Html.component({
  name: "DateInputDemo",
  model: Schema.Struct({
    birthday: Schema.String,
    spanish: Schema.String,
    leapDay: Schema.String,
    deadline: Schema.String,
    start: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    birthday: "2026-12-31",
    spanish: "",
    leapDay: "2028-02-29",
    deadline: "2027-01-15",
    start: "2026-11-02"
  }),
  update: ($, message) =>
    Message.match(message, {
      UpdatedBirthday: ({ value }) => $.evolve({ birthday: value }),
      UpdatedSpanish: ({ value }) => $.evolve({ spanish: value }),
      UpdatedLeapDay: ({ value }) => $.evolve({ leapDay: value }),
      UpdatedDeadline: ({ value }) => $.evolve({ deadline: value }),
      UpdatedStart: ({ value }) => $.evolve({ start: value })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "18px", width: "100%", maxWidth: "420px" }).children(
      DateInput(h, {
        id: "demo-dateinput-birthday",
        label: "Date of birth",
        value: model.birthday,
        today,
        description: "Type 12252026 to fill it. Arrow keys step a part; Backspace clears.",
        onChange: (value) => Message.UpdatedBirthday({ value })
      }),
      DateInput(h, {
        id: "demo-dateinput-spanish",
        label: "Spanish date",
        value: model.spanish,
        locale: "es",
        today,
        description: "Day, month, year. Start empty and press ArrowUp on the day.",
        onChange: (value) => Message.UpdatedSpanish({ value })
      }),
      DateInput(h, {
        id: "demo-dateinput-leap",
        label: "Leap day",
        value: model.leapDay,
        today,
        description: "Change the year to 2027: the 29th becomes the 28th.",
        onChange: (value) => Message.UpdatedLeapDay({ value })
      }),
      DateInput(h, {
        id: "demo-dateinput-deadline",
        label: "Deadline",
        value: model.deadline,
        today,
        error: model.deadline !== "" && model.deadline > today
          ? "Pick a date that has already happened."
          : undefined,
        onChange: (value) => Message.UpdatedDeadline({ value })
      }),
      DateInput(h, {
        id: "demo-dateinput-disabled",
        label: "Start date",
        value: model.start,
        today,
        disabled: true,
        description: "Set by your plan.",
        onChange: (value) => Message.UpdatedStart({ value })
      }),
      h.p.class("demo-note").attr("role", "status").children(
        `Date of birth ${model.birthday === "" ? "empty" : model.birthday} · Spanish ${
          model.spanish === "" ? "empty" : model.spanish
        } · Leap day ${model.leapDay === "" ? "empty" : model.leapDay} · Deadline ${
          model.deadline === "" ? "empty" : model.deadline
        }`
      )
    )
})
