import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Calendar } from "./Calendar.ts"

const Message = UiSchema.TaggedEnum({
  ChangedSingle: { value: Schema.Array(Schema.String) },
  ChangedRange: { value: Schema.Array(Schema.String) },
  ChangedSpanish: { value: Schema.Array(Schema.String) }
})

export const title = "Calendar"

// Pinned so the screenshots and the browser tests always show the same month.
const today = "2026-12-02"

const showSingle = (value: ReadonlyArray<string>, none = "no date") => value[0] ?? none
const showRange = (value: ReadonlyArray<string>) =>
  value.length === 2
    ? `${value[0]} → ${value[1]}`
    : value.length === 1
    ? `${value[0]} → choose an end`
    : "no range"

export const Demo = Html.component({
  name: "CalendarDemo",
  model: Schema.Struct({
    single: Schema.Array(Schema.String),
    range: Schema.Array(Schema.String),
    spanish: Schema.Array(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({
    single: ["2026-12-02"],
    range: ["2026-12-08", "2026-12-12"],
    spanish: []
  }),
  update: ($, message) =>
    Message.match(message, {
      ChangedSingle: ({ value }) => $.evolve({ single: value }),
      ChangedRange: ({ value }) => $.evolve({ range: value }),
      ChangedSpanish: ({ value }) => $.evolve({ spanish: value })
    }),
  view: (h, model) => {
    const caption = { display: "grid", gap: "10px", justifyItems: "start" } as const
    return h.div.class("demo-stack").children(
      h.div.style(caption).children(
        h.p.class("demo-note").children("Single date, 20 Nov – 10 Jan, with some days disabled"),
        Calendar(h, {
          key: "single",
          props: {
            id: "demo-calendar-single",
            label: "Choose a date",
            value: model.single,
            min: "2026-11-20",
            max: "2027-01-10",
            disabledDates: ["2026-12-08", "2026-12-09", "2026-12-24", "2026-12-25", "2026-12-31"],
            today
          },
          onEmit: { Changed: ({ value }) => Message.ChangedSingle({ value }) }
        }),
        h.p.class("demo-note").attr("id", "demo-calendar-single-status").children(`Selected: ${showSingle(model.single)}`)
      ),
      h.div.style(caption).children(
        h.p.class("demo-note").children("Range: press a start, then an end"),
        Calendar(h, {
          key: "range",
          props: {
            id: "demo-calendar-range",
            label: "Choose a range",
            mode: "range",
            value: model.range,
            today
          },
          onEmit: { Changed: ({ value }) => Message.ChangedRange({ value }) }
        }),
        h.p.class("demo-note").attr("id", "demo-calendar-range-status").children(`Range: ${showRange(model.range)}`)
      ),
      h.div.style(caption).children(
        h.p.class("demo-note").children("Spanish, Monday first"),
        Calendar(h, {
          key: "spanish",
          props: {
            id: "demo-calendar-spanish",
            label: "Elige una fecha",
            locale: "es",
            weekStartsOn: 1,
            value: model.spanish,
            today
          },
          onEmit: { Changed: ({ value }) => Message.ChangedSpanish({ value }) }
        }),
        h.p.class("demo-note").attr("id", "demo-calendar-spanish-status").children(`Fecha: ${showSingle(model.spanish, "sin fecha")}`)
      )
    )
  }
})
