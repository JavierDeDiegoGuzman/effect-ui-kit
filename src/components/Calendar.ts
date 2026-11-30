/**
 * Calendar: a month grid where the arrow keys move between days.
 *
 * A grid needs focus to move from day to day, so `Calendar` is an
 * `Html.component` (see "Layers and focus" in AGENTS.md), like Tabs and
 * Listbox: the days take focus, one holds the tab stop, and the app owns the
 * value.
 *
 * - Controlled: `value` lists the chosen dates, and a choice emits
 *   `Changed({ value })`. The Model keeps the shown month, the day with the
 *   tab stop, and the start of a range being picked, which nobody outside
 *   the component stores.
 * - Dates are ISO strings (`"2026-12-02"`), never `Date` objects. The pure
 *   helpers (`addDays`, `addMonths`, `monthGrid`, …) work in UTC, so no time
 *   zone shifts a day.
 * - Single: pressing or clicking a day selects it. Multiple: it toggles.
 *   Range: the first press starts it, the second ends it.
 * - Keys on a day: Left/Right move a day, Up/Down a week, Home/End to the
 *   week's ends, PageUp/PageDown a month (Shift: a year). They stop at `min`
 *   and `max`, and moving past the month's edge shows the next month.
 * - Disabled and out-of-range days stay focusable and expose `aria-disabled`,
 *   so keyboard and screen reader users hear them, but they can't be picked.
 * - ARIA: a `grid` named by the month heading, `columnheader`s with the short
 *   weekday and its full name in `abbr`, and `gridcell`s holding a button
 *   named by its full date, with `aria-selected`, `aria-current="date"` and
 *   `aria-disabled`.
 *
 * ```ts
 * Calendar(h, {
 *   props: { id: "check-in", label: "Check-in", value: checkIn, today: "2026-12-02" },
 *   onEmit: { Changed: ({ value }) => Message.ChangedCheckIn({ value }) }
 * })
 * ```
 */
import { Component, UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Schema } from "effect"

export const CalendarProps = Schema.Struct({
  /** The calendar element's id. Unique on the page; it also prefixes the heading's id. */
  id: Schema.String,
  /** Names the calendar for screen readers. */
  label: Schema.String,
  /** One date (0–1 values), a range (0–2, start and end), or any number. Defaults to single. */
  mode: Schema.optional(Schema.Literals(["single", "range", "multiple"])),
  /** The selected ISO dates. Single: 0–1 dates. Range: 0–2, sorted. Multiple: any. */
  value: Schema.Array(Schema.String),
  /** The earliest selectable date, such as "2026-12-01". */
  min: Schema.optional(Schema.String),
  /** The latest selectable date. */
  max: Schema.optional(Schema.String),
  /** Dates that can be focused but not picked, such as booked days. */
  disabledDates: Schema.optional(Schema.Array(Schema.String)),
  /** The language of the month, weekday and date names. Defaults to "en-US". */
  locale: Schema.optional(Schema.String),
  /** The first day of the week: 0 for Sunday, 1 for Monday. Defaults to 1. */
  weekStartsOn: Schema.optional(Schema.Literals([0, 1])),
  /** Today's ISO date, for the current-day mark. Defaults to the local date. */
  today: Schema.optional(Schema.String),
  /** Focus the day with the tab stop when the calendar mounts (a popup that just opened, like DatePicker's). */
  autoFocus: Schema.optional(Schema.Boolean)
})
export type CalendarProps = typeof CalendarProps.Type

/** The shown month, the day with the tab stop, and the start of a range being picked. */
const CalendarModel = Schema.Struct({
  /** The shown month, as "2026-12". */
  month: Schema.String,
  /** The day with the tab stop, as "2026-12-02". */
  focused: Schema.String,
  /** The start of a range being picked, until its end is chosen. */
  pendingStart: Schema.NullOr(Schema.String)
})

export const CalendarMessage = UiSchema.TaggedEnum({
  ClickedDay: { date: Schema.String },
  PressedKey: { key: Schema.String, date: Schema.String, shift: Schema.Boolean },
  ClickedMonth: { delta: Schema.Number }
})

export const CalendarEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.Array(Schema.String) }
})

/** The day buttons, one per date: `CalendarDayRef.at("2026-12-02")`. */
export const CalendarDayRef = Html.ref("Calendar.day", "button")

const silent = () => Component.noop

const pad = (value: number, length = 2) => String(value).padStart(length, "0")

const parts = (date: string): readonly [number, number, number] => {
  const [year, month, day] = date.split("-")
  return [Number(year), Number(month), Number(day)]
}

const iso = (time: number): string => {
  const date = new Date(time)
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
}

const utc = (date: string): number => {
  const [year, month, day] = parts(date)
  return Date.UTC(year, month - 1, day)
}

/** The last day of a 1-based month. */
const daysInMonth = (year: number, month: number): number => new Date(Date.UTC(year, month, 0)).getUTCDate()

/** The ISO date `days` days after `date`, before or after it. */
export const addDays = (date: string, days: number): string => iso(utc(date) + days * 86_400_000)

/**
 * The ISO date `months` months after `date`. The day is clamped to the target
 * month's length, so Jan 31 + 1 month is Feb 28, or Feb 29 in a leap year.
 */
export const addMonths = (date: string, months: number): string => {
  const [year, month, day] = parts(date)
  const index = year * 12 + (month - 1) + months
  const nextYear = Math.floor(index / 12)
  const nextMonth = ((index % 12) + 12) % 12 + 1
  return iso(Date.UTC(nextYear, nextMonth - 1, Math.min(day, daysInMonth(nextYear, nextMonth))))
}

/** The ISO date `years` years after `date`, clamping Feb 29 in a common year. */
export const addYears = (date: string, years: number): string => addMonths(date, years * 12)

/** The day of the week, 0 for Sunday. */
const weekday = (date: string): number => new Date(utc(date)).getUTCDay()

/** The first day of the week `date` is in. */
export const startOfWeek = (date: string, weekStartsOn: 0 | 1): string =>
  addDays(date, -((weekday(date) - weekStartsOn + 7) % 7))

/** The last day of the week `date` is in. */
export const endOfWeek = (date: string, weekStartsOn: 0 | 1): string =>
  addDays(startOfWeek(date, weekStartsOn), 6)

/** Six weeks of seven ISO dates, from the week that starts `month` to the week that ends it. */
export const monthGrid = (month: string, weekStartsOn: 0 | 1): ReadonlyArray<ReadonlyArray<string>> => {
  const first = startOfWeek(`${month}-01`, weekStartsOn)
  return Array.from({ length: 6 }, (_, row) =>
    Array.from({ length: 7 }, (_, column) => addDays(first, row * 7 + column))
  )
}

/** -1, 0 or 1 as `a` is before, equal to or after `b`. ISO dates compare as text. */
export const compareDates = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0

/** Whether `date` falls between `min` and `max`, both included and optional. */
export const isInRange = (date: string, min?: string, max?: string): boolean =>
  (min === undefined || date >= min) && (max === undefined || date <= max)

/** Today's local ISO date, not the UTC one. */
export const todayIso = (): string => {
  const now = new Date()
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

const clampDate = (date: string, min?: string, max?: string): string =>
  min !== undefined && date < min ? min : max !== undefined && date > max ? max : date

/** The date the key moves to from `date`, before the min and max clamp. */
const movedDate = (date: string, key: string, shift: boolean, weekStartsOn: 0 | 1): string => {
  switch (key) {
    case "ArrowLeft":
      return addDays(date, -1)
    case "ArrowRight":
      return addDays(date, 1)
    case "ArrowUp":
      return addDays(date, -7)
    case "ArrowDown":
      return addDays(date, 7)
    case "Home":
      return startOfWeek(date, weekStartsOn)
    case "End":
      return endOfWeek(date, weekStartsOn)
    case "PageUp":
      return shift ? addYears(date, -1) : addMonths(date, -1)
    case "PageDown":
      return shift ? addYears(date, 1) : addMonths(date, 1)
    default:
      return date
  }
}

const isDayKey = (key: string) =>
  key === "ArrowLeft" ||
  key === "ArrowRight" ||
  key === "ArrowUp" ||
  key === "ArrowDown" ||
  key === "Home" ||
  key === "End" ||
  key === "PageUp" ||
  key === "PageDown"

export const Calendar = Html.component({
  name: "Calendar",
  props: CalendarProps,
  model: CalendarModel,
  message: CalendarMessage,
  events: CalendarEvents,
  restore: false
}).make({
  init: ($) => {
    const props = $.props
    // Start on the selected date's month, else today's, never outside min and max.
    const focused = clampDate(props.value[0] ?? props.today ?? todayIso(), props.min, props.max)
    const step = $.set({ month: focused.slice(0, 7), focused, pendingStart: null })
    return props.autoFocus === true ? step.run(HtmlCommand.focus(CalendarDayRef.at(focused), silent)) : step
  },
  update: ($, message) => {
    const props = $.props
    const mode = props.mode ?? "single"
    const isDisabled = (date: string) =>
      !isInRange(date, props.min, props.max) || props.disabledDates?.includes(date) === true
    const sameValue = (values: ReadonlyArray<string>) =>
      values.length === props.value.length && values.every((value, index) => value === props.value[index])
    // The tab stop follows the last day used, and the shown month follows it.
    const at = (date: string) => $.evolve({ focused: date, month: date.slice(0, 7) })
    const changed = (values: ReadonlyArray<string>) =>
      sameValue(values) ? undefined : CalendarEvents.Changed({ value: values })

    return CalendarMessage.match(message, {
      ClickedDay: ({ date }) => {
        if (isDisabled(date)) return $.model
        const step = at(date)
        if (mode === "multiple") {
          const values = new Set(props.value)
          if (values.has(date)) values.delete(date)
          else values.add(date)
          const next = [...values].sort(compareDates)
          const event = changed(next)
          return event === undefined ? step : step.emit(event)
        }
        if (mode === "range") {
          if ($.model.pendingStart === null) {
            return step.evolve({ pendingStart: date }).emit(CalendarEvents.Changed({ value: [date] }))
          }
          const start = $.model.pendingStart
          const next = [start, date].sort(compareDates)
          const event = changed(next)
          return event === undefined ? step.evolve({ pendingStart: null }) : step.evolve({ pendingStart: null }).emit(event)
        }
        // Picking the selected date again keeps it, so there is nothing to send.
        const event = changed([date])
        return event === undefined ? step : step.emit(event)
      },
      PressedKey: ({ key, date, shift }) => {
        if (key === "Escape") {
          return $.model.pendingStart === null
            ? $.model
            : $.evolve({ pendingStart: null }).emit(CalendarEvents.Changed({ value: [] }))
        }
        const next = clampDate(movedDate(date, key, shift, props.weekStartsOn ?? 1), props.min, props.max)
        if (next === date) return $.model
        return at(next).run(HtmlCommand.focus(CalendarDayRef.at(next), silent))
      },
      ClickedMonth: ({ delta }) => {
        // The day with the tab stop moves a month, so Previous and Next keep the day.
        const next = clampDate(addMonths($.model.focused, delta), props.min, props.max)
        return next === $.model.focused ? $.model : at(next)
      }
    })
  },
  view: (h, model) => {
    const props = h.props
    const mode = props.mode ?? "single"
    const locale = props.locale ?? "en-US"
    const weekStartsOn = props.weekStartsOn ?? 1
    const today = props.today ?? todayIso()
    const headingId = `${props.id}-heading`
    const weeks = monthGrid(model.month, weekStartsOn)
    const monthFormat = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" })
    const weekdayShort = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" })
    const weekdayLong = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" })
    const fullDate = new Intl.DateTimeFormat(locale, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC"
    })
    const format = (formatter: Intl.DateTimeFormat, date: string) => formatter.format(new Date(utc(date)))
    const monthLabel = format(monthFormat, `${model.month}-15`)
    // Previous and Next stop at the months min and max are in.
    const previousMonth = addMonths(`${model.month}-01`, -1)
    const nextMonth = addMonths(`${model.month}-01`, 1)
    const previousDisabled = props.min !== undefined && addMonths(previousMonth, 1) <= props.min
    const nextDisabled = props.max !== undefined && nextMonth > props.max
    // The tab stop is the focused day; if it is not visible, today, else the month's first day.
    const stop = weeks.some((week) => week.includes(model.focused))
      ? model.focused
      : weeks.some((week) => week.includes(today))
      ? today
      : weeks[0]![0]!
    const values = props.value
    const rangeStart = mode === "range" ? values[0] : undefined
    const rangeEnd = mode === "range" ? values[1] : undefined
    const isSelected = (date: string) =>
      mode === "range"
        ? rangeStart !== undefined &&
          (rangeEnd === undefined ? date === rangeStart : date >= rangeStart && date <= rangeEnd)
        : values.includes(date)
    const isMiddle = (date: string) =>
      rangeStart !== undefined && rangeEnd !== undefined && date > rangeStart && date < rangeEnd
    const isDisabled = (date: string) =>
      !isInRange(date, props.min, props.max) || props.disabledDates?.includes(date) === true
    return h.div
      .class("ui-calendar")
      .attr("id", props.id)
      .attr("role", "group")
      .attr("aria-label", props.label)
      .children(
        h.div.class("ui-calendar-header").children(
          h.button
            .class("ui-calendar-nav")
            .attr("type", "button")
            .attr("aria-label", "Previous month")
            .disabled(previousDisabled)
            .on("click", CalendarMessage.ClickedMonth({ delta: -1 }))
            .children(h.span.attr("aria-hidden", "true").children("‹")),
          h.div.class("ui-calendar-heading").attr("aria-live", "polite").attr("aria-atomic", "true").children(
            h.h2.class("ui-calendar-title").attr("id", headingId).children(monthLabel)
          ),
          h.button
            .class("ui-calendar-nav")
            .attr("type", "button")
            .attr("aria-label", "Next month")
            .disabled(nextDisabled)
            .on("click", CalendarMessage.ClickedMonth({ delta: 1 }))
            .children(h.span.attr("aria-hidden", "true").children("›"))
        ),
        h.table
          .class("ui-calendar-grid")
          .attr("role", "grid")
          .attr("aria-labelledby", headingId)
          .attr("aria-multiselectable", mode === "single" ? undefined : "true")
          .children(
            h.thead.children(
              h.tr.children(
                weeks[0]!.map((date) =>
                  h.th.class("ui-calendar-weekday").attr("scope", "col").children(
                    h.abbr.attr("title", format(weekdayLong, date)).children(format(weekdayShort, date))
                  )
                )
              )
            ),
            h.tbody.children(
              weeks.map((week) =>
                h.tr.children(
                  week.map((date) => {
                    const selected = isSelected(date)
                    const disabled = isDisabled(date)
                    return h.td
                      .class("ui-calendar-cell", isMiddle(date) && "is-range-middle")
                      .attr("role", "gridcell")
                      .attr("aria-selected", selected ? "true" : "false")
                      .children(
                        h.button
                          .ref(CalendarDayRef.at(date))
                          .class(
                            "ui-calendar-day",
                            selected && "is-selected",
                            date === today && "is-today",
                            date.slice(0, 7) !== model.month && "is-outside",
                            disabled && "is-disabled"
                          )
                          .attr("type", "button")
                          .attr("tabindex", date === stop ? "0" : "-1")
                          .attr("aria-label", format(fullDate, date))
                          .attr("aria-current", date === today ? "date" : undefined)
                          .attr("aria-disabled", disabled ? "true" : undefined)
                          .on("click", CalendarMessage.ClickedDay({ date }))
                          .on(
                            "keydown",
                            ({ key, shift, alt, ctrl, meta }) => {
                              if (alt || ctrl || meta) return undefined
                              if (key === "Escape") {
                                return model.pendingStart === null
                                  ? undefined
                                  : CalendarMessage.PressedKey({ key, date, shift })
                              }
                              return isDayKey(key) ? CalendarMessage.PressedKey({ key, date, shift }) : undefined
                            },
                            { preventDefault: true }
                          )
                          .children(String(Number(date.slice(8, 10))))
                      )
                  })
                )
              )
            )
          )
      )
  }
})
