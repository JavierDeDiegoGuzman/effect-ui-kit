/**
 * DateInput: a date typed one part at a time, in the order the locale writes it.
 *
 * A group named by the label holds one `spinbutton` per part — month, day and
 * year for "en-US", day, month and year for "es" — with the slashes or dots
 * between them hidden from screen readers. Each part takes its own digits:
 * typing fills it and, once it can take no more, moves on to the next one;
 * ArrowUp/ArrowDown step it, PageUp/PageDown step by more, Home/End jump to its
 * first and last value, ArrowLeft/ArrowRight move between parts, Backspace
 * removes a digit and then moves back, and Delete empties the part. The day
 * never passes the end of its month, so changing the month or the year moves
 * it back (February 29 becomes 28 in 2027).
 *
 * - Controlled: `value` is `"YYYY-MM-DD"` or empty, and `onChange` returns the
 *   message to send with every whole date, or `""` once a whole date stops
 *   being whole.
 * - Segment order, separators and labels come from
 *   `Intl.DateTimeFormat(locale).formatToParts(...)`; `locale` defaults to
 *   "en-US".
 * - The app never stores the digits being typed. They live in
 *   `DateInputControl`, a component whose Model holds the parts, as
 *   `NumberInputControl` holds its draft. `DateInput` is the view helper apps
 *   call; a test or an app that places the field as a child component calls
 *   `DateInputControl` itself.
 * - The Model also remembers the prop the parts were synced from (`held`) and
 *   the prop value a change we sent replaces (`from`). When the prop no longer
 *   matches either, it came from outside and the parts take it: clearing the
 *   field elsewhere empties it, setting a whole date shows it. While the prop
 *   still holds the old value, the user's half-typed parts stay, as a
 *   controlled field that refuses the change would leave them.
 *
 * ```ts
 * DateInput(h, {
 *   id: "birthday",
 *   label: "Date of birth",
 *   value: model.birthday,
 *   onChange: (value) => Message.UpdatedBirthday({ value })
 * })
 * ```
 */
import { Component, UiSchema, type View } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Schema } from "effect"

// ---------------------------------------------------------------------------
// parts, layouts and pure helpers
// ---------------------------------------------------------------------------

/** The parts of a date the field edits. */
export type DatePart = "day" | "month" | "year"

/** One entry of a locale's layout: an editable part or the text between two. */
export type SegmentLayout<P extends string = string> =
  | { readonly kind: "part"; readonly part: P }
  | { readonly kind: "literal"; readonly text: string }

/** A numeric part: its bounds and how many digits it takes. */
export interface PartBounds {
  readonly min: number
  readonly max: number
  readonly digits: number
}

/** The digits typed into a part so far, and what they make of it. */
export interface DigitEntry {
  /** The digits to show while the part is being typed. */
  readonly typed: string
  /** The part's value, or `null` while the digits aren't a value yet. */
  readonly value: number | null
  /** Whether the part can take no more digits and typing moves on. */
  readonly done: boolean
}

const bodyDirectionMarks = /[\u200e\u200f\u061c]/g
const emptyDate = { day: "", month: "", year: "" } as const

/** Pads `text` with leading zeros to `width`. */
export const pad = (text: string, width: number): string => text.padStart(width, "0")

/** The number a part's text holds, or `null` when it holds none. */
export const toNumber = (text: string): number | null => {
  if (!/^\d+$/.test(text)) return null
  const value = Number(text)
  return Number.isFinite(value) ? value : null
}

/** Whether February has 29 days in `year`. */
export const isLeapYear = (year: number): boolean =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0

/** How many days `month` (1 to 12) has in `year`. */
export const daysInMonth = (year: number, month: number): number => {
  if (month === 2) return isLeapYear(year) ? 29 : 28
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31
}

const layoutOf = <P extends string>(
  formatter: Intl.DateTimeFormat,
  sample: number,
  wanted: Readonly<Record<string, P>>
): ReadonlyArray<SegmentLayout<P>> => {
  const entries: Array<SegmentLayout<P>> = []
  for (const entry of formatter.formatToParts(sample)) {
    if (entry.type === "literal") {
      const text = entry.value.replace(bodyDirectionMarks, "").replace(/\s/g, " ")
      const last = entries[entries.length - 1]
      if (last !== undefined && last.kind === "literal") {
        entries[entries.length - 1] = { kind: "literal", text: last.text + text }
      } else if (text !== "") {
        entries.push({ kind: "literal", text })
      }
    } else {
      const part = wanted[entry.type]
      if (part !== undefined) entries.push({ kind: "part", part })
    }
  }
  while (entries[0]?.kind === "literal") entries.shift()
  while (entries[entries.length - 1]?.kind === "literal") entries.pop()
  return entries
}

/**
 * The order and separators of the date parts in `locale`, such as
 * month/day/year in "en-US" and day.month.year in "de".
 */
export const dateLayout = (locale: string): ReadonlyArray<SegmentLayout<DatePart>> =>
  layoutOf(
    new Intl.DateTimeFormat(locale, {
      timeZone: "UTC",
      calendar: "gregory",
      numberingSystem: "latn",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }),
    Date.UTC(2001, 1, 3),
    { day: "day", month: "month", year: "year" }
  )

/**
 * Whether `locale` writes 12-hour times with AM and PM. `hour12` overrides
 * the locale's own clock.
 */
export const usesTwelveHourClock = (locale: string, hour12?: boolean | undefined): boolean => {
  if (hour12 !== undefined) return hour12
  const { hourCycle } = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions()
  return hourCycle === "h11" || hourCycle === "h12"
}

/**
 * The order and separators of the time parts in `locale`, with an AM/PM part
 * when the locale's clock is a 12-hour one.
 */
export const timeLayout = (
  locale: string,
  hour12: boolean = usesTwelveHourClock(locale)
): ReadonlyArray<SegmentLayout<"hour" | "minute" | "period">> =>
  layoutOf(
    new Intl.DateTimeFormat(locale, {
      timeZone: "UTC",
      calendar: "gregory",
      numberingSystem: "latn",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: hour12 ? "h12" : "h23"
    }),
    Date.UTC(2001, 0, 1, 16, 5),
    hour12 ? { hour: "hour", minute: "minute", dayPeriod: "period" } : { hour: "hour", minute: "minute" }
  )

/**
 * Fills a part with `digit`, as typing does.
 *
 * The digits typed so far are kept while the part can take another one: "1"
 * in a month waits for "0" to "2", while "4" is a whole month (04). A digit
 * that can't continue the number starts it over, so typing "3" and then "2"
 * in a day leaves "2". A part is done once it has all its digits or one more
 * digit couldn't fit its maximum.
 */
export const typeDigit = (typed: string, digit: string, bounds: PartBounds): DigitEntry => {
  let text = `${typed}${digit}`
  if (text.length > bounds.digits || Number(text) > bounds.max) text = digit
  const number = Number(text)
  const done = text.length >= bounds.digits || number * 10 > bounds.max
  const value = number >= bounds.min && number <= bounds.max ? number : null
  return { typed: text, value, done }
}

/**
 * The text of a part stepped by `amount` from `text`, wrapping inside `min`
 * and `max`. An empty part starts at `start`.
 */
export const stepPart = (
  text: string,
  amount: number,
  min: number,
  max: number,
  start: number
): string => {
  const current = toNumber(text)
  if (current === null) return String(Math.min(Math.max(start, min), max))
  const span = max - min + 1
  return String(min + (((current - min + amount) % span) + span) % span)
}

/** The part the typed digits belong to, and the digits, from a `typed` field. */
export const splitTyped = (typed: string): { readonly part: string | null; readonly digits: string } => {
  const at = typed.indexOf(":")
  return at === -1 ? { part: null, digits: "" } : { part: typed.slice(0, at), digits: typed.slice(at + 1) }
}

/** The digits typed into `part`, or `null` when the buffer belongs to another one. */
export const typedDigits = (typed: string, part: string): string | null => {
  const split = splitTyped(typed)
  return split.part === part ? split.digits : null
}

// ---------------------------------------------------------------------------
// the field around the parts
// ---------------------------------------------------------------------------

/**
 * The label, the box and the messages around a segmented input, laid out like
 * TextField. `prefix` is the component's class prefix, such as
 * "ui-dateinput". The label gets `${prefix}-label` as its id and names the
 * box's group with `aria-labelledby`.
 */
export interface SegmentFieldProps<Msg, C extends View.Children<Msg>> {
  /** Links the label, the description and the error to the box. */
  readonly id: string
  /** The component's class prefix: "ui-dateinput" or "ui-timeinput". */
  readonly prefix: string
  readonly label: string
  /** Hide the label visually; it still names the group for screen readers. */
  readonly hideLabel?: boolean | undefined
  /** One line under the box, linked with `aria-describedby`. */
  readonly description?: string | undefined
  /** Shown in `--ui-danger`, linked with `aria-describedby`, and marks the box invalid. */
  readonly error?: string | undefined
  readonly disabled?: boolean | undefined
  /** The parts and separators. */
  readonly children: C
}

const describedBy = (id: string, description: string | undefined, error: string | undefined) =>
  [
    description === undefined ? undefined : `${id}-description`,
    error === undefined ? undefined : `${id}-error`
  ].filter((value): value is string => value !== undefined).join(" ") || undefined

/** The segmented box in its Field, shared by DateInput and TimeInput. */
export const SegmentField = <Msg, C extends View.Children<Msg>>(
  h: Html.H<Msg>,
  props: SegmentFieldProps<Msg, C>
) =>
  h.div
    .class(
      props.prefix,
      props.error !== undefined && "is-error",
      props.disabled === true && "is-disabled"
    )
    .children(
      h.label
        .class(`${props.prefix}-label`, props.hideLabel === true && "ui-visually-hidden")
        .attr("id", `${props.id}-label`)
        .children(props.label),
      h.div
        .class(`${props.prefix}-box`)
        .attr("role", "group")
        .attr("aria-labelledby", `${props.id}-label`)
        .attr("aria-describedby", describedBy(props.id, props.description, props.error))
        .attr("aria-invalid", props.error === undefined ? undefined : "true")
        .attr("aria-disabled", props.disabled === true ? "true" : undefined)
        .children(props.children),
      props.description !== undefined &&
        h.p.class(`${props.prefix}-description`).attr("id", `${props.id}-description`)
          .children(props.description),
      props.error !== undefined &&
        h.p.class(`${props.prefix}-error`).attr("id", `${props.id}-error`).children(props.error)
    )

/** The attributes of one `spinbutton` part: its name, range and value. */
export interface SegmentAttributesOptions {
  readonly id: string
  /** The name the part announces, such as "Day". */
  readonly label: string
  readonly min: number
  readonly max: number
  /** The part's value, or `null` while it holds none. */
  readonly now: number | null
  /** What the part shows; an empty part reads as "Empty". */
  readonly text: string
  readonly disabled: boolean
}

/** The attributes shared by every part: `role="spinbutton"`, its range and its text. */
export const segmentAttributes = (props: SegmentAttributesOptions): Html.Attributes => ({
  id: props.id,
  role: "spinbutton",
  tabindex: props.disabled ? undefined : "0",
  "aria-label": props.label,
  "aria-valuemin": String(props.min),
  "aria-valuemax": String(props.max),
  "aria-valuenow": props.now === null ? undefined : String(props.now),
  "aria-valuetext": props.text === "" ? "Empty" : props.text,
  "aria-disabled": props.disabled ? "true" : undefined
})

// ---------------------------------------------------------------------------
// DateInput
// ---------------------------------------------------------------------------

/** Where a date part's segment is: `DateInputSegmentRef.at(`${id}/${part}`)`. */
export const DateInputSegmentRef = Html.ref("DateInput.segment", "div")

/** The `id` and ref key of one date part. */
export const dateInputSegmentId = (id: string, part: DatePart): string => `${id}/${part}`

const datePartLabels: Readonly<Record<DatePart, string>> = { day: "Day", month: "Month", year: "Year" }
const datePartPlaceholders: Readonly<Record<DatePart, string>> = { day: "dd", month: "mm", year: "yyyy" }
const pageSteps: Readonly<Record<DatePart, number>> = { day: 7, month: 3, year: 5 }
const separators = ["/", ".", "-"]

/** The keys the field handles; anything else, Tab and Enter included, is left to the browser. */
const handlesDateKey = (key: string): boolean =>
  /^\d$/.test(key) || separators.includes(key) ||
  ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End", "Backspace", "Delete"]
    .includes(key)

interface DateParts {
  readonly day: string
  readonly month: string
  readonly year: string
}

interface DateState extends DateParts {
  /** `"<part>:<digits>"` while a part is being typed, `""` otherwise. */
  readonly typed: string
  /** The value the parts show: the prop they came from, or the value last sent. */
  readonly held: string
  /** The prop value the last change we sent replaces, until the prop takes `held`. */
  readonly from: string | null
}

/** The parts of `value`, or empty ones when it isn't a whole date. */
export const parseDate = (value: string): DateParts => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (match === null) return emptyDate
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return emptyDate
  return { year: pad(match[1]!, 4), month: pad(match[2]!, 2), day: pad(match[3]!, 2) }
}

/** The "YYYY-MM-DD" value the parts make, or `""` while they aren't a whole date. */
export const dateValue = (parts: DateParts): string => {
  const year = toNumber(parts.year)
  const month = toNumber(parts.month)
  const day = toNumber(parts.day)
  if (year === null || month === null || day === null) return ""
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return ""
  return `${pad(String(year), 4)}-${pad(String(month), 2)}-${pad(String(day), 2)}`
}

const stateFromValue = (value: string): DateState => {
  const parts = parseDate(value)
  return { ...parts, typed: "", held: dateValue(parts), from: null }
}

/**
 * The state the view and every key start from. A prop that isn't the one the
 * parts came from, nor the one our last change replaces, is an outside change:
 * the parts take it.
 */
const synced = (state: DateState, value: string): DateState => {
  if (value === state.held) return state.from === null ? state : { ...state, from: null }
  if (state.from !== null && value === state.from) return state
  return stateFromValue(value)
}

const setPart = (state: DateState, part: DatePart, text: string): DateState =>
  part === "day"
    ? { ...state, day: text }
    : part === "month"
    ? { ...state, month: text }
    : { ...state, year: text }

const boundDate = (part: DatePart, state: DateState): PartBounds => {
  if (part === "year") return { min: 1, max: 9999, digits: 4 }
  if (part === "month") return { min: 1, max: 12, digits: 2 }
  const month = toNumber(state.month) ?? 1
  return { min: 1, max: daysInMonth(toNumber(state.year) ?? 2000, month), digits: 2 }
}

const clampDay = (state: DateState): DateState => {
  const day = toNumber(state.day)
  const month = toNumber(state.month)
  if (day === null || month === null) return state
  const last = daysInMonth(toNumber(state.year) ?? 2000, month)
  return day > last ? { ...state, day: String(last) } : state
}

const orderedDateParts = (locale: string): ReadonlyArray<DatePart> =>
  dateLayout(locale).flatMap((entry) => entry.kind === "part" ? [entry.part] : [])

/** The text a part shows, padded, or `""` when it holds nothing. */
const dateText = (state: DateState, part: DatePart): string => {
  const value = state[part]
  if (value === "") return ""
  return part === "year" ? pad(value, 4) : pad(value, 2)
}

interface DatePress {
  readonly state: DateState
  readonly focus?: DatePart
}

const pressDate = (
  state: DateState,
  part: DatePart,
  key: string,
  today: DateParts,
  locale: string
): DatePress | undefined => {
  const parts = orderedDateParts(locale)
  const index = parts.indexOf(part)
  const next = parts[index + 1]
  const previous = parts[index - 1]
  const bounds = boundDate(part, state)

  if (key === "ArrowLeft") return previous === undefined ? { state } : { state, focus: previous }
  if (key === "ArrowRight") return next === undefined ? { state } : { state, focus: next }

  if (key === "Backspace") {
    const typed = typedDigits(state.typed, part)
    if (typed !== null && typed.length > 1) {
      const digits = typed.slice(0, -1)
      const number = Number(digits)
      const text = number >= bounds.min && number <= bounds.max ? String(number) : ""
      return { state: setPart({ ...state, typed: `${part}:${digits}` }, part, text) }
    }
    if (state[part] !== "" || typed !== null) {
      return { state: clampDay(setPart({ ...state, typed: "" }, part, "")) }
    }
    return previous === undefined ? { state } : { state, focus: previous }
  }

  if (key === "Delete") {
    return { state: clampDay(setPart({ ...state, typed: "" }, part, "")) }
  }

  if (key === "ArrowUp" || key === "ArrowDown" || key === "PageUp" || key === "PageDown") {
    const direction = key === "ArrowUp" || key === "PageUp" ? 1 : -1
    const size = key.startsWith("Page") ? pageSteps[part] : 1
    const start = part === "day"
      ? Math.min(toNumber(today.day) ?? 1, bounds.max)
      : toNumber(today[part]) ?? bounds.min
    const text = stepPart(state[part], direction * size, bounds.min, bounds.max, start)
    return { state: clampDay(setPart({ ...state, typed: "" }, part, text)) }
  }

  if (key === "Home" || key === "End") {
    const text = String(key === "Home" ? bounds.min : bounds.max)
    return { state: clampDay(setPart({ ...state, typed: "" }, part, text)) }
  }

  if (/^\d$/.test(key)) {
    const entry = typeDigit(typedDigits(state.typed, part) ?? "", key, bounds)
    const typing = setPart(
      { ...state, typed: entry.done ? "" : `${part}:${entry.typed}` },
      part,
      entry.value === null ? "" : String(entry.value)
    )
    // A year still being typed keeps February 29: only a whole year decides.
    const stepped = part === "year" && !entry.done ? typing : clampDay(typing)
    return entry.done && next !== undefined ? { state: stepped, focus: next } : { state: stepped }
  }

  if (separators.includes(key)) {
    return next === undefined ? { state } : { state, focus: next }
  }

  return undefined
}

/** A date part's text is edited by the user; this is what it tells the app. */
export const DateInputControlProps = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  hideLabel: Schema.optional(Schema.Boolean),
  /** `"YYYY-MM-DD"`, or `""` for an empty field. */
  value: Schema.String,
  /** The language whose order and separators it shows. Defaults to "en-US". */
  locale: Schema.optional(Schema.String),
  /** The day an empty part starts from, as "YYYY-MM-DD". Defaults to today. */
  today: Schema.optional(Schema.String),
  description: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
  disabled: Schema.optional(Schema.Boolean)
})
export type DateInputControlProps = typeof DateInputControlProps.Type

export const DateInputControlModel = Schema.Struct({
  day: Schema.String,
  month: Schema.String,
  year: Schema.String,
  /** `"<part>:<digits>"` while a part is being typed, `""` otherwise. */
  typed: Schema.String,
  /** The value the parts show: the prop they came from, or the value last sent. */
  held: Schema.String,
  /** The prop value the last change we sent replaces, until the prop takes `held`. */
  from: Schema.NullOr(Schema.String)
})
export type DateInputControlModel = typeof DateInputControlModel.Type

export const DateInputControlMessage = UiSchema.TaggedEnum({
  /** A key the field handles was pressed on one part. */
  PressedKey: { part: Schema.Literals(["day", "month", "year"]), key: Schema.String }
})
export type DateInputControlMessage = typeof DateInputControlMessage.Type

export const DateInputControlEvents = UiSchema.TaggedEnum({
  /** The parts became a whole date, or stopped being one, as ""; sent with the date. */
  Changed: { value: Schema.String }
})
export type DateInputControlEvents = typeof DateInputControlEvents.Type

const silent = () => Component.noop

const localToday = (): string => {
  const now = new Date()
  return `${pad(String(now.getFullYear()), 4)}-${pad(String(now.getMonth() + 1), 2)}-${pad(String(now.getDate()), 2)}`
}

/**
 * The date as a child component: it owns the parts and the digits being typed,
 * as NumberInputControl owns its draft. Apps call `DateInput`; a scene test or
 * an app that wants the field's Model to survive calls this one directly.
 */
export const DateInputControl = Html.component({
  name: "DateInputControl",
  props: DateInputControlProps,
  model: DateInputControlModel,
  message: DateInputControlMessage,
  events: DateInputControlEvents,
  restore: false
}).make({
  init: ($) => stateFromValue($.props.value),
  update: ($, message) =>
    DateInputControlMessage.match(message, {
      PressedKey: ({ part, key }) => {
        const state = synced($.model, $.props.value)
        const locale = $.props.locale ?? "en-US"
        const today = parseDate($.props.today ?? localToday())
        const pressed = pressDate(state, part, key, today, locale)
        if (pressed === undefined) return $.model
        // A year still being typed (fewer than 4 digits) isn't a date yet: report nothing until it is.
        const typingYear = splitTyped(pressed.state.typed).part === "year"
        const value = typingYear ? state.held : dateValue(pressed.state)
        const next = value === state.held
          ? pressed.state
          : { ...pressed.state, held: value, from: $.props.value }
        const step = $.set(next)
        const reported = next.held === state.held
          ? step
          : step.emit(DateInputControlEvents.Changed({ value: next.held }))
        if (pressed.focus === undefined) return reported
        return reported.run(
          HtmlCommand.focus(DateInputSegmentRef.at(dateInputSegmentId($.props.id, pressed.focus)), silent)
        )
      }
    }),
  view: (h, model) => {
    const props = h.props
    const locale = props.locale ?? "en-US"
    const disabled = props.disabled === true
    const shown = synced(model, props.value)
    const layout = dateLayout(locale)
    const today = parseDate(props.today ?? localToday())
    const segments = layout.map((entry) => {
      if (entry.kind === "literal") {
        return h.span.class("ui-dateinput-literal").attr("aria-hidden", "true").children(entry.text)
      }
      const part = entry.part
      const typed = typedDigits(shown.typed, part)
      const text = typed ?? dateText(shown, part)
      const bounds = boundDate(part, shown)
      const now = toNumber(shown[part])
      return h.div
        .ref(DateInputSegmentRef.at(dateInputSegmentId(props.id, part)))
        .class("ui-dateinput-segment", `is-${part}`, text === "" && "is-empty")
        .attrs(
          segmentAttributes({
            id: dateInputSegmentId(props.id, part),
            label: datePartLabels[part],
            min: bounds.min,
            max: bounds.max,
            now,
            text,
            disabled
          })
        )
        .on(
          "keydown",
          ({ key, ctrl, meta, alt, composing }) =>
            disabled || ctrl || meta || alt || composing || !handlesDateKey(key)
              ? undefined
              : DateInputControlMessage.PressedKey({ part, key }),
          { preventDefault: true }
        )
        .children(
          text === ""
            ? h.span.class("ui-dateinput-placeholder").attr("aria-hidden", "true")
              .children(datePartPlaceholders[part])
            : text
        )
    })
    return SegmentField(h, {
      id: props.id,
      prefix: "ui-dateinput",
      label: props.label,
      hideLabel: props.hideLabel,
      description: props.description,
      error: props.error,
      disabled,
      children: segments
    })
  }
})

export interface DateInputProps<Msg> {
  /** Links the label, the description and the error to the field. */
  readonly id: string
  /** What the field sets. It names the group for screen readers. */
  readonly label: string
  /** Hide the label visually; it still names the group for screen readers. */
  readonly hideLabel?: boolean | undefined
  /** `"YYYY-MM-DD"`, or `""` for an empty field. */
  readonly value: string
  /** The message to send with every whole date, or `""` once it stops being whole. */
  readonly onChange: (value: string) => Msg
  /** The language whose order and separators it shows. Defaults to "en-US". */
  readonly locale?: string | undefined
  /** The day an empty part starts from, as "YYYY-MM-DD". Defaults to today. */
  readonly today?: string | undefined
  /** One line under the field, linked with `aria-describedby`. */
  readonly description?: string | undefined
  /** Shown in `--ui-danger`, linked with `aria-describedby`, and marks the field invalid. */
  readonly error?: string | undefined
  readonly disabled?: boolean | undefined
}

/**
 * A date typed one part at a time: month, day and year, or the locale's own
 * order. Controlled: `value` comes from the model and `onChange` returns the
 * message to send.
 */
export const DateInput = <Msg>(h: Html.H<Msg>, props: DateInputProps<Msg>) =>
  DateInputControl(h, {
    key: props.id,
    props: {
      id: props.id,
      label: props.label,
      hideLabel: props.hideLabel,
      value: props.value,
      locale: props.locale,
      today: props.today,
      description: props.description,
      error: props.error,
      disabled: props.disabled
    },
    onEmit: {
      Changed: ({ value }) => props.onChange(value)
    }
  })
