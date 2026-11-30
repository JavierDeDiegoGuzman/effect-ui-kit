import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { addDays } from "./Calendar.ts"
import { DatePicker } from "./DatePicker.ts"

const Message = UiSchema.TaggedEnum({
  ChangedAppointment: { value: Schema.String },
  ChangedSpanish: { value: Schema.String },
  ChangedDeparture: { value: Schema.String },
  ChangedInvoice: { value: Schema.String }
})

export const title = "DatePicker"

// Pinned so the screenshots and the browser tests always show the same month.
const today = "2026-12-02"
const inSixtyDays = addDays(today, 60)

const shown = (value: string, none = "no date") => value === "" ? none : value

export const Demo = Html.component({
  name: "DatePickerDemo",
  model: Schema.Struct({
    appointment: Schema.String,
    spanish: Schema.String,
    departure: Schema.String,
    invoice: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    appointment: "2026-12-12",
    spanish: "2026-12-24",
    departure: "2026-12-10",
    invoice: ""
  }),
  update: ($, message) =>
    Message.match(message, {
      ChangedAppointment: ({ value }) => $.evolve({ appointment: value }),
      ChangedSpanish: ({ value }) => $.evolve({ spanish: value }),
      ChangedDeparture: ({ value }) => $.evolve({ departure: value }),
      ChangedInvoice: ({ value }) => $.evolve({ invoice: value })
    }),
  view: (h, model) => {
    const stack = { display: "grid", gap: "10px" } as const
    return h.div.class("demo-stack").children(
      h.div.style(stack).children(
        h.p.class("demo-note").children("Typed or picked, between today and 31 January"),
        DatePicker(h, {
          key: "appointment",
          props: {
            id: "demo-datepicker-appointment",
            label: "Appointment",
            value: model.appointment,
            min: today,
            max: inSixtyDays,
            disabledDates: ["2026-12-24", "2026-12-31"],
            description: "24 and 31 December are full.",
            today
          },
          onEmit: { Changed: ({ value }) => Message.ChangedAppointment({ value }) }
        }),
        h.p.class("demo-note").attr("id", "demo-datepicker-appointment-status").children(
          `Appointment: ${shown(model.appointment)}`
        )
      ),
      h.div.style(stack).children(
        h.p.class("demo-note").children("Spanish: day first, month names in Spanish"),
        DatePicker(h, {
          key: "spanish",
          props: {
            id: "demo-datepicker-spanish",
            label: "Fecha de la cita",
            locale: "es",
            value: model.spanish,
            today
          },
          onEmit: { Changed: ({ value }) => Message.ChangedSpanish({ value }) }
        }),
        h.p.class("demo-note").attr("id", "demo-datepicker-spanish-status").children(
          `Fecha: ${shown(model.spanish, "sin fecha")}`
        )
      ),
      h.div.style(stack).children(
        h.p.class("demo-note").children("Disabled"),
        DatePicker(h, {
          key: "departure",
          props: {
            id: "demo-datepicker-disabled",
            label: "Departure",
            value: model.departure,
            disabled: true,
            description: "Locked by the fare.",
            today
          },
          onEmit: { Changed: ({ value }) => Message.ChangedDeparture({ value }) }
        }),
        h.p.class("demo-note").attr("id", "demo-datepicker-disabled-status").children(
          `Departure: ${shown(model.departure)} (disabled)`
        )
      ),
      h.div.style(stack).children(
        h.p.class("demo-note").children("Empty, with an error"),
        DatePicker(h, {
          key: "invoice",
          props: {
            id: "demo-datepicker-invoice",
            label: "Invoice date",
            value: model.invoice,
            placeholder: "MM/DD/YYYY",
            error: "Choose a date within the last 30 days.",
            today
          },
          onEmit: { Changed: ({ value }) => Message.ChangedInvoice({ value }) }
        }),
        h.p.class("demo-note").attr("id", "demo-datepicker-invoice-status").children(
          `Invoice: ${shown(model.invoice)}`
        )
      )
    )
  }
})
