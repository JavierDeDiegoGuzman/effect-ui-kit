/**
 * DatePicker: a text field where a date is typed, or picked from a Calendar in
 * a popup.
 *
 * A text field with a calendar button, as the WAI-ARIA date picker dialog
 * describes: the field is a plain text `<input>` every screen reader handles,
 * and the button opens a `dialog` holding a Calendar. It builds on the
 * anchored layer (see "Layers and focus" in AGENTS.md, pattern A): the popup
 * is a `popover="auto"` anchored under the field, so the browser light-
 * dismisses it on Escape and outside presses and reports each change with
 * `toggle`, which the Model follows.
 *
 * - Controlled: `value` is an ISO date (`"2026-12-25"`) or `""` for an empty
 *   field, and a choice emits `Changed({ value })`. The Model keeps only what
 *   the app never stores: whether the popup is open, and the text being typed.
 * - The field shows `value` formatted with `Intl.DateTimeFormat` and the
 *   locale's `dateStyle: "medium"` ("Dec 25, 2026"), except while the user is
 *   typing, when it shows the draft.
 * - Typing commits on Enter or when the field is left (`change`).
 *   `parseDateText` reads an ISO date, the locale's numeric order
 *   (`12/25/2026` in en-US, `25/12/2026` in es, with `/`, `.` or `-`) or a
 *   month name in the locale ("Dec 25, 2026", "25 dic 2026"). A date outside
 *   `min` and `max`, or one of `disabledDates`, is refused: the field drops
 *   the draft and shows `value` again, and nothing is sent. Empty text emits
 *   `Changed({ value: "" })`.
 * - Keys: Enter commits; Alt+ArrowDown opens the calendar. The calendar's own
 *   arrow keys, Home/End and Page Up/Down work once focus is inside it.
 * - Picking a day emits `Changed`, closes the popup and returns focus to the
 *   field.
 * - Focus on open: the reference moves focus to the selected day. A ref is
 *   resolved inside the instance that issued its Command, and the days belong
 *   to the Calendar child, so `HtmlCommand.focus(CalendarDayRef.at(date))`
 *   from here finds nothing and the button keeps focus. Tab then enters the
 *   calendar on its tab-stop day (the selected one, else today), and the
 *   browser tests check that.
 *
 * ```ts
 * DatePicker(h, {
 *   id: "appointment",
 *   label: "Appointment",
 *   value: model.appointment,
 *   min: today,
 *   onChange: (value) => Message.ChangedAppointment({ value })
 * })
 * ```
 */
import { Component, UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Schema } from "effect"
import { Calendar } from "./Calendar.ts"

export const DatePickerProps = Schema.Struct({
  /** The input's id; the popup and calendar ids derive from it. Unique on the page. */
  id: Schema.String,
  /** Names the field, and the calendar inside the popup. */
  label: Schema.String,
  /** An ISO date (`"2026-12-25"`), or `""` for an empty field. */
  value: Schema.String,
  /** The earliest date that can be typed or picked. */
  min: Schema.optional(Schema.String),
  /** The latest date that can be typed or picked. */
  max: Schema.optional(Schema.String),
  /** Dates that can be shown but not typed or picked, such as booked days. */
  disabledDates: Schema.optional(Schema.Array(Schema.String)),
  /** The language of the formatted date, the month names and the calendar. Defaults to "en-US". */
  locale: Schema.optional(Schema.String),
  /** The first day of the week: 0 for Sunday, 1 for Monday. Defaults to 1. */
  weekStartsOn: Schema.optional(Schema.Literals([0, 1])),
  placeholder: Schema.optional(Schema.String),
  /** One line under the field, linked with `aria-describedby`. */
  description: Schema.optional(Schema.String),
  /** Shown in `--ui-danger`, linked with `aria-describedby`, and marks the field invalid. */
  error: Schema.optional(Schema.String),
  disabled: Schema.optional(Schema.Boolean),
  /** Today's ISO date, for the current-day mark and the day focus starts on. Defaults to the local date. */
  today: Schema.optional(Schema.String)
})
export type DatePickerProps = typeof DatePickerProps.Type

export const DatePickerModel = Schema.Struct({
  /** Whether the calendar popup is open, as the browser reported it. */
  open: Schema.Boolean,
  /** The text being typed, or null when the field shows `value`. */
  draft: Schema.NullOr(Schema.String)
})
export type DatePickerModel = typeof DatePickerModel.Type

export const DatePickerMessage = UiSchema.TaggedEnum({
  /** The field holds new text; it commits when the edit ends. */
  TypedText: { text: Schema.String },
  /** The field was left, so the text is committed. */
  CommittedText: { text: Schema.String },
  /** A key on the field: Enter commits, Alt+ArrowDown opens the calendar. */
  PressedKey: { key: Schema.String, alt: Schema.Boolean },
  /** The browser opened or closed the popup. */
  ToggledPopup: { open: Schema.Boolean },
  /** The calendar picked a day, or cleared it (""). */
  PickedDate: { value: Schema.String }
})
export type DatePickerMessage = typeof DatePickerMessage.Type

export const DatePickerEvents = UiSchema.TaggedEnum({
  /** The date the user typed or picked, as an ISO date, or "" when emptied. */
  Changed: { value: Schema.String }
})
export type DatePickerEvents = typeof DatePickerEvents.Type

/** The field, for focus after a pick: `HtmlCommand.focus(DatePickerInput, …)`. */
export const DatePickerInput = Html.ref("DatePicker.input", "input")

/** The popup's id and anchor name: the button's `popovertarget`. */
export const datePickerPopupId = (id: string) => `${id}-popup`

/** The calendar's id inside the popup. */
export const datePickerCalendarId = (id: string) => `${id}-calendar`

const silent = () => Component.noop

const pad = (value: number) => String(value).padStart(2, "0")

/** Lowercase without accents, for matching "diciembre" with "diciembre". */
const normalize = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()

/** The ISO date these parts name, or null when no real date has them. */
const isoOf = (year: number, month: number, day: number): string | null => {
  if (year < 1000 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) return null
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? `${year}-${pad(month)}-${pad(day)}`
    : null
}

type DatePart = "year" | "month" | "day"

/** The order the locale writes the three numbers in, such as month, day, year for en-US. */
const numericOrder = (locale: string): ReadonlyArray<DatePart> => {
  const order: Array<DatePart> = []
  const parts = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    timeZone: "UTC"
  }).formatToParts(new Date(Date.UTC(2026, 11, 25)))
  for (const part of parts) {
    if (part.type === "year" || part.type === "month" || part.type === "day") order.push(part.type)
  }
  return order
}

/** A month's long and short name in a locale, normalized for matching. */
const namesOf = (locale: string): ReadonlyArray<{ readonly month: number; readonly name: string }> => {
  const long = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" })
  const short = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" })
  const names: Array<{ readonly month: number; readonly name: string }> = []
  for (let month = 1; month <= 12; month++) {
    const date = new Date(Date.UTC(2026, month - 1, 15))
    const longName = normalize(long.format(date)).replace(/[^\p{L}]+/gu, " ").trim()
    const shortName = normalize(short.format(date)).replace(/[^\p{L}]+/gu, " ").trim()
    names.push({ month, name: longName })
    if (shortName !== "" && shortName !== longName) names.push({ month, name: shortName })
  }
  return names
}

/** The month names the field reads: the locale's, and English as a fallback. */
const monthNames = (locale: string): ReadonlyArray<{ readonly month: number; readonly name: string }> =>
  locale === "en-US" ? namesOf(locale) : [...namesOf(locale), ...namesOf("en-US")]

/** A date written with a month name, such as "Dec 25, 2026" or "25 de diciembre de 2026". */
const namedDate = (text: string, locale: string): string | null => {
  const letters = normalize(text).replace(/[^\p{L}]+/gu, " ").trim()
  if (letters === "") return null
  const matches = monthNames(locale).filter((month) => letters.includes(month.name))
  if (matches.length === 0) return null
  // The longest match wins, so "marzo" beats "mar" and "december" beats "dec".
  const month = matches.reduce((best, match) => match.name.length > best.name.length ? match : best).month
  const numbers = (text.match(/\d+/g) ?? []).map(Number)
  const years = numbers.filter((number) => number >= 1000 && number <= 9999)
  const days = numbers.filter((number) => number >= 1 && number <= 31)
  if (years.length !== 1 || days.length !== 1) return null
  return isoOf(years[0]!, month, days[0]!)
}

/** A date written in the locale's numeric order, such as "12/25/2026" or "25.12.2026". */
const numericDate = (text: string, locale: string): string | null => {
  const numbers = text.split(/[^\d]+/).filter((part) => part !== "").map(Number)
  if (numbers.length !== 3) return null
  const order = numericOrder(locale)
  if (order.length !== 3) return null
  const valueOf = (part: DatePart) => numbers[order.indexOf(part)]!
  return isoOf(valueOf("year"), valueOf("month"), valueOf("day"))
}

/**
 * The ISO date typed text names, or null when it names none.
 *
 * Reads an ISO date (`"2026-12-25"`), the locale's numeric order with `/`,
 * `.` or `-` between the numbers (`"12/25/2026"` in en-US,
 * `"25.12.2026"` in de, `"25/12/2026"` in es), or a month name in the
 * locale, with the day and a four-digit year around it (`"Dec 25, 2026"`,
 * `"25 dic 2026"`, `"25 de diciembre de 2026"`). Impossible dates, such as
 * February 30, and years below 1000 read as null.
 *
 * ```ts
 * parseDateText("25 dic 2026", "es") // "2026-12-25"
 * parseDateText("12/25/2026", "es") // null, day first there
 * ```
 */
export const parseDateText = (text: string, locale = "en-US"): string | null => {
  const trimmed = text.trim()
  if (trimmed === "") return null
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed)
  if (iso !== null) return isoOf(Number(iso[1]), Number(iso[2]), Number(iso[3]))
  return namedDate(trimmed, locale) ?? numericDate(trimmed, locale)
}

const timeOf = (date: string): number => {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number)
  return Date.UTC(year, month - 1, day)
}

/** The date as the locale writes it, such as "Dec 25, 2026". */
export const formatDateText = (date: string, locale = "en-US"): string => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(timeOf(date)))
}

/** Whether the date is between `min` and `max` and not one of `disabledDates`. */
const isPickable = (props: DatePickerProps, date: string): boolean =>
  (props.min === undefined || date >= props.min) &&
  (props.max === undefined || date <= props.max) &&
  props.disabledDates?.includes(date) !== true

export const DatePicker = Html.component({
  name: "DatePicker",
  props: DatePickerProps,
  model: DatePickerModel,
  message: DatePickerMessage,
  events: DatePickerEvents,
  restore: false
}).make({
  init: () => ({ open: false, draft: null }),
  update: ($, message) => {
    const props = $.props
    const locale = props.locale ?? "en-US"
    // Commit typed text: empty clears, a date the props refuse is dropped.
    const commit = (text: string) => {
      if (text.trim() === "") {
        return props.value === ""
          ? $.evolve({ draft: null })
          : $.evolve({ draft: null }).emit(DatePickerEvents.Changed({ value: "" }))
      }
      const parsed = parseDateText(text, locale)
      if (parsed === null || !isPickable(props, parsed) || parsed === props.value) {
        return $.evolve({ draft: null })
      }
      return $.evolve({ draft: null }).emit(DatePickerEvents.Changed({ value: parsed }))
    }
    return DatePickerMessage.match(message, {
      TypedText: ({ text }) => $.evolve({ draft: text }),
      CommittedText: ({ text }) => commit(text),
      PressedKey: ({ key, alt }) => {
        if (key === "Enter") return $.model.draft === null ? $.model : commit($.model.draft)
        return key === "ArrowDown" && alt ? $.evolve({ open: true }) : $.model
      },
      // The browser opened or closed the popup (the button, Alt+ArrowDown,
      // Escape, an outside press). Focus stays on the button: see "Focus on
      // open" in the doc comment.
      ToggledPopup: ({ open }) => $.evolve({ open }),
      PickedDate: ({ value }) =>
        $.evolve({ open: false, draft: null })
          .run(HtmlCommand.focus(DatePickerInput, silent))
          .emit(DatePickerEvents.Changed({ value }))
    })
  },
  view: (h, model) => {
    const props = h.props
    const locale = props.locale ?? "en-US"
    const describedBy = [
      props.description === undefined ? undefined : `${props.id}-description`,
      props.error === undefined ? undefined : `${props.id}-error`
    ].filter((id): id is string => id !== undefined)
    const text = model.draft ?? (props.value === "" ? "" : formatDateText(props.value, locale))
    return h.div.class(
      "ui-datepicker",
      props.error !== undefined && "is-error",
      props.disabled === true && "is-disabled"
    ).children(
      h.label.class("ui-datepicker-label").attr("for", props.id).children(props.label),
      h.div.class("ui-datepicker-field").style({ "--ui-anchor": `--${props.id}` }).children(
        h.input
          .ref(DatePickerInput)
          .class("ui-datepicker-input")
          .attr("id", props.id)
          .attr("type", "text")
          .attr("autocomplete", "off")
          .attr("spellcheck", "false")
          .attr("placeholder", props.placeholder)
          .attr("aria-describedby", describedBy.length === 0 ? undefined : describedBy.join(" "))
          .attr("aria-invalid", props.error === undefined ? undefined : "true")
          .value(text)
          .disabled(props.disabled === true)
          .on(
            "input",
            ({ value, composing }) => composing ? undefined : DatePickerMessage.TypedText({ text: value })
          )
          .on("change", ({ value }) => DatePickerMessage.CommittedText({ text: value }))
          .on(
            "keydown",
            ({ key, alt, ctrl, meta, composing }) => {
              if (composing || ctrl || meta) return undefined
              if (key === "Enter") return DatePickerMessage.PressedKey({ key, alt })
              return key === "ArrowDown" && alt ? DatePickerMessage.PressedKey({ key, alt }) : undefined
            },
            { preventDefault: true }
          ),
        h.button
          .class("ui-datepicker-trigger")
          .attr("type", "button")
          .attr("popovertarget", datePickerPopupId(props.id))
          .attr("aria-haspopup", "dialog")
          .attr("aria-expanded", model.open ? "true" : "false")
          .attr("aria-label", "Choose date")
          .disabled(props.disabled === true)
          .children(
            h.svg
              .class("ui-datepicker-icon")
              .attr("viewBox", "0 0 24 24")
              .attr("width", "16")
              .attr("height", "16")
              .attr("fill", "none")
              .attr("stroke", "currentColor")
              .attr("stroke-width", "1.75")
              .attr("stroke-linecap", "round")
              .attr("stroke-linejoin", "round")
              .attr("aria-hidden", "true")
              .children(
                h.rect.attr("x", "3").attr("y", "5").attr("width", "18").attr("height", "16").attr("rx", "2"),
                h.path.attr("d", "M8 3v4M16 3v4M3 11h18")
              )
          ),
        h.div
          .class("ui-datepicker-popup")
          .attr("id", datePickerPopupId(props.id))
          .attr("role", "dialog")
          .attr("aria-label", "Choose date")
          .popover("auto", model.open)
          .on("toggle", ({ open }) => DatePickerMessage.ToggledPopup({ open }))
          .children(
            // Mounted each time the popup opens: it starts on the value's month and focuses its day.
            model.open && Calendar(h, {
              key: "calendar",
              props: {
                id: datePickerCalendarId(props.id),
                label: props.label,
                mode: "single",
                value: props.value === "" ? [] : [props.value],
                min: props.min,
                max: props.max,
                disabledDates: props.disabledDates,
                locale: props.locale,
                weekStartsOn: props.weekStartsOn,
                today: props.today,
                autoFocus: true
              },
              onEmit: {
                Changed: ({ value }) => DatePickerMessage.PickedDate({ value: value[0] ?? "" })
              }
            })
          )
      ),
      props.description !== undefined &&
        h.p.class("ui-datepicker-description").attr("id", `${props.id}-description`).children(props.description),
      props.error !== undefined &&
        h.p.class("ui-datepicker-error").attr("id", `${props.id}-error`).children(props.error)
    )
  }
})
