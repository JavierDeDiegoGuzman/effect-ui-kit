/**
 * TimeInput: a time typed one part at a time, on the clock the locale uses.
 *
 * The same field as DateInput, for a time of day: an hour, a minute and, on a
 * 12-hour clock, an AM/PM part. The group is named by the label, each part is
 * a `spinbutton` in the locale's order, and the keys are DateInput's:
 * digits fill a part and move on, ArrowUp/ArrowDown step it, PageUp/PageDown
 * step by more, Home/End jump to its first and last value, ArrowLeft/ArrowRight
 * move between parts, Backspace removes a digit and then moves back, Delete
 * empties the part, and A or P sets AM or PM.
 *
 * - Controlled: `value` is a 24-hour `"HH:MM"` or empty, whatever clock is
 *   shown, and `onChange` returns the message to send with every whole time,
 *   or `""` once a whole time stops being whole.
 * - The layout and the clock come from `Intl.DateTimeFormat(locale)`; `locale`
 *   defaults to "en-US" and `hour12` overrides its clock.
 * - The parts and the digits being typed live in `TimeInputControl`, a
 *   component whose Model holds them, as `DateInputControl` holds a date's.
 *   `TimeInput` is the view helper apps call.
 *
 * ```ts
 * TimeInput(h, {
 *   id: "meeting",
 *   label: "Meeting time",
 *   value: model.meeting,
 *   onChange: (value) => Message.UpdatedMeeting({ value })
 * })
 * ```
 */
import { Component, UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Schema } from "effect"
import {
  pad,
  type PartBounds,
  SegmentField,
  segmentAttributes,
  stepPart,
  timeLayout,
  toNumber,
  typeDigit,
  typedDigits,
  usesTwelveHourClock
} from "./DateInput.ts"

/** The parts of a time the field edits. */
export type TimePart = "hour" | "minute" | "period"

/** Where a time part's segment is: `TimeInputSegmentRef.at(`${id}/${part}`)`. */
export const TimeInputSegmentRef = Html.ref("TimeInput.segment", "div")

/** The `id` and ref key of one time part. */
export const timeInputSegmentId = (id: string, part: TimePart): string => `${id}/${part}`

const partLabels: Readonly<Record<TimePart, string>> = { hour: "Hour", minute: "Minute", period: "AM/PM" }
const partPlaceholders: Readonly<Record<TimePart, string>> = { hour: "hh", minute: "mm", period: "--" }
const pageSteps: Readonly<Record<TimePart, number>> = { hour: 3, minute: 15, period: 1 }
const dayPeriods = ["AM", "PM"] as const

/** The keys the field handles; anything else, Tab and Enter included, is left to the browser. */
const handlesTimeKey = (part: TimePart, key: string): boolean =>
  ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End", "Backspace", "Delete"]
    .includes(key) ||
  (part === "period" ? /^[ap]$/i.test(key) : /^\d$/.test(key) || key === ":")

interface TimeParts {
  readonly hour: string
  readonly minute: string
  readonly period: string
}

interface TimeState extends TimeParts {
  /** `"<part>:<digits>"` while a part is being typed, `""` otherwise. */
  readonly typed: string
  /** The value the parts show: the prop they came from, or the value last sent. */
  readonly held: string
  /** The prop value the last change we sent replaces, until the prop takes `held`. */
  readonly from: string | null
}

const emptyTime: TimeParts = { hour: "", minute: "", period: "" }

/** The parts of `value`, a 24-hour `"HH:MM"`, or empty ones when it isn't a time. */
export const parseTime = (value: string, hour12: boolean): TimeParts => {
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  if (match === null) return emptyTime
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour > 23 || minute > 59) return emptyTime
  if (!hour12) return { hour: pad(match[1]!, 2), minute: pad(match[2]!, 2), period: "" }
  const shown = hour % 12 === 0 ? 12 : hour % 12
  return { hour: String(shown), minute: pad(match[2]!, 2), period: hour < 12 ? "AM" : "PM" }
}

/** The 24-hour `"HH:MM"` value the parts make, or `""` while they aren't a whole time. */
export const timeValue = (parts: TimeParts, hour12: boolean): string => {
  const hour = toNumber(parts.hour)
  const minute = toNumber(parts.minute)
  if (hour === null || minute === null) return ""
  if (minute > 59) return ""
  if (hour12) {
    if ((parts.period !== "AM" && parts.period !== "PM") || hour < 1 || hour > 12) return ""
    const shown = hour % 12 + (parts.period === "PM" ? 12 : 0)
    return `${pad(String(shown), 2)}:${pad(String(minute), 2)}`
  }
  if (hour > 23) return ""
  return `${pad(String(hour), 2)}:${pad(String(minute), 2)}`
}

const stateFromValue = (value: string, hour12: boolean): TimeState => {
  const parts = parseTime(value, hour12)
  return { ...parts, typed: "", held: timeValue(parts, hour12), from: null }
}

/**
 * The state the view and every key start from. A prop that isn't the one the
 * parts came from, nor the one our last change replaces, is an outside change:
 * the parts take it.
 */
const synced = (state: TimeState, value: string, hour12: boolean): TimeState => {
  if (value === state.held) return state.from === null ? state : { ...state, from: null }
  if (state.from !== null && value === state.from) return state
  return stateFromValue(value, hour12)
}

const setPart = (state: TimeState, part: TimePart, text: string): TimeState =>
  part === "hour"
    ? { ...state, hour: text }
    : part === "minute"
    ? { ...state, minute: text }
    : { ...state, period: text }

const boundTime = (part: TimePart, hour12: boolean): PartBounds => {
  if (part === "hour") return hour12 ? { min: 1, max: 12, digits: 2 } : { min: 0, max: 23, digits: 2 }
  if (part === "minute") return { min: 0, max: 59, digits: 2 }
  return { min: 0, max: 1, digits: 1 }
}

/** The clock an empty part starts from: `now` when given, the current time otherwise. */
const currentTime = (now: string | undefined): { readonly hour: number; readonly minute: number } => {
  const match = now === undefined ? null : /^(\d{1,2}):(\d{2})$/.exec(now)
  if (match !== null) {
    const hour = Number(match[1])
    const minute = Number(match[2])
    if (hour < 24 && minute < 60) return { hour, minute }
  }
  const date = new Date()
  return { hour: date.getHours(), minute: date.getMinutes() }
}

const orderedTimeParts = (locale: string, hour12: boolean): ReadonlyArray<TimePart> =>
  timeLayout(locale, hour12).flatMap((entry) => entry.kind === "part" ? [entry.part] : [])

const periodIndex = (period: string): number | null => {
  const index = dayPeriods.findIndex((name) => name === period)
  return index === -1 ? null : index
}

const periodText = (index: number | null): string => index === null ? "" : dayPeriods[index] ?? ""

/** The text a part shows, padded. */
const timeText = (state: TimeState, part: TimePart): string => {
  if (part === "period") return state.period
  const value = state[part]
  return value === "" ? "" : pad(value, 2)
}

interface TimePress {
  readonly state: TimeState
  readonly focus?: TimePart
}

const pressTime = (
  state: TimeState,
  part: TimePart,
  key: string,
  locale: string,
  hour12: boolean,
  now: { readonly hour: number; readonly minute: number }
): TimePress | undefined => {
  const parts = orderedTimeParts(locale, hour12)
  const index = parts.indexOf(part)
  const next = parts[index + 1]
  const previous = parts[index - 1]
  const bounds = boundTime(part, hour12)
  const shownHour = now.hour % 12 === 0 ? 12 : now.hour % 12

  if (key === "ArrowLeft") return previous === undefined ? { state } : { state, focus: previous }
  if (key === "ArrowRight") return next === undefined ? { state } : { state, focus: next }

  if (key === "Backspace" || key === "Delete") {
    const typed = typedDigits(state.typed, part)
    if (key === "Backspace" && typed !== null && typed.length > 1) {
      const digits = typed.slice(0, -1)
      const number = Number(digits)
      const text = number >= bounds.min && number <= bounds.max ? String(number) : ""
      return { state: setPart({ ...state, typed: `${part}:${digits}` }, part, text) }
    }
    if (state[part] !== "" || typed !== null) {
      return { state: setPart({ ...state, typed: "" }, part, "") }
    }
    return key === "Backspace" && previous !== undefined ? { state, focus: previous } : { state }
  }

  if (part === "period") {
    if (/^[ap]$/i.test(key)) {
      return { state: { ...state, period: key.toUpperCase() === "P" ? "PM" : "AM", typed: "" } }
    }
    if (key === "ArrowUp" || key === "ArrowDown" || key === "PageUp" || key === "PageDown") {
      const direction = key === "ArrowUp" || key === "PageUp" ? 1 : -1
      const start = now.hour < 12 ? 0 : 1
      const text = stepPart(
        periodIndex(state.period) === null ? "" : String(periodIndex(state.period)),
        direction,
        0,
        1,
        start
      )
      return { state: setPart({ ...state, typed: "" }, part, periodText(Number(text))) }
    }
    if (key === "Home" || key === "End") {
      return { state: setPart({ ...state, typed: "" }, part, periodText(key === "Home" ? 0 : 1)) }
    }
    return undefined
  }

  if (key === "ArrowUp" || key === "ArrowDown" || key === "PageUp" || key === "PageDown") {
    const direction = key === "ArrowUp" || key === "PageUp" ? 1 : -1
    const size = key.startsWith("Page") ? pageSteps[part] : 1
    const start = part === "hour" ? (hour12 ? shownHour : now.hour) : now.minute
    const text = stepPart(state[part], direction * size, bounds.min, bounds.max, start)
    return { state: setPart({ ...state, typed: "" }, part, text) }
  }

  if (key === "Home" || key === "End") {
    return {
      state: setPart({ ...state, typed: "" }, part, String(key === "Home" ? bounds.min : bounds.max))
    }
  }

  if (/^\d$/.test(key)) {
    const entry = typeDigit(typedDigits(state.typed, part) ?? "", key, bounds)
    return {
      state: setPart(
        { ...state, typed: entry.done ? "" : `${part}:${entry.typed}` },
        part,
        entry.value === null ? "" : String(entry.value)
      ),
      ...(entry.done && next !== undefined ? { focus: next } : {})
    }
  }

  if (key === ":") return next === undefined ? { state } : { state, focus: next }

  return undefined
}

/** A time part's text is edited by the user; this is what it tells the app. */
export const TimeInputControlProps = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  hideLabel: Schema.optional(Schema.Boolean),
  /** A 24-hour `"HH:MM"`, or `""` for an empty field. */
  value: Schema.String,
  /** The language whose clock and separators it shows. Defaults to "en-US". */
  locale: Schema.optional(Schema.String),
  /** Show a 12-hour clock with AM and PM, or a 24-hour one. Defaults to the locale's. */
  hour12: Schema.optional(Schema.Boolean),
  /** The time an empty part starts from, as "HH:MM". Defaults to the current time. */
  now: Schema.optional(Schema.String),
  description: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
  disabled: Schema.optional(Schema.Boolean)
})
export type TimeInputControlProps = typeof TimeInputControlProps.Type

export const TimeInputControlModel = Schema.Struct({
  hour: Schema.String,
  minute: Schema.String,
  period: Schema.String,
  /** `"<part>:<digits>"` while a part is being typed, `""` otherwise. */
  typed: Schema.String,
  /** The value the parts show: the prop they came from, or the value last sent. */
  held: Schema.String,
  /** The prop value the last change we sent replaces, until the prop takes `held`. */
  from: Schema.NullOr(Schema.String)
})
export type TimeInputControlModel = typeof TimeInputControlModel.Type

export const TimeInputControlMessage = UiSchema.TaggedEnum({
  /** A key the field handles was pressed on one part. */
  PressedKey: { part: Schema.Literals(["hour", "minute", "period"]), key: Schema.String }
})
export type TimeInputControlMessage = typeof TimeInputControlMessage.Type

export const TimeInputControlEvents = UiSchema.TaggedEnum({
  /** The parts became a whole time, or stopped being one, as ""; sent with the time. */
  Changed: { value: Schema.String }
})
export type TimeInputControlEvents = typeof TimeInputControlEvents.Type

const silent = () => Component.noop

/**
 * The time as a child component: it owns the parts and the digits being typed.
 * Apps call `TimeInput`; a scene test or an app that wants the field's Model to
 * survive calls this one directly.
 */
export const TimeInputControl = Html.component({
  name: "TimeInputControl",
  props: TimeInputControlProps,
  model: TimeInputControlModel,
  message: TimeInputControlMessage,
  events: TimeInputControlEvents,
  restore: false
}).make({
  init: ($) => stateFromValue($.props.value, usesTwelveHourClock($.props.locale ?? "en-US", $.props.hour12)),
  update: ($, message) =>
    TimeInputControlMessage.match(message, {
      PressedKey: ({ part, key }) => {
        const locale = $.props.locale ?? "en-US"
        const hour12 = usesTwelveHourClock(locale, $.props.hour12)
        const state = synced($.model, $.props.value, hour12)
        const now = currentTime($.props.now)
        const pressed = pressTime(state, part, key, locale, hour12, now)
        if (pressed === undefined) return $.model
        const value = timeValue(pressed.state, hour12)
        const next = value === state.held
          ? pressed.state
          : { ...pressed.state, held: value, from: $.props.value }
        const step = $.set(next)
        const reported = next.held === state.held
          ? step
          : step.emit(TimeInputControlEvents.Changed({ value: next.held }))
        if (pressed.focus === undefined) return reported
        return reported.run(
          HtmlCommand.focus(TimeInputSegmentRef.at(timeInputSegmentId($.props.id, pressed.focus)), silent)
        )
      }
    }),
  view: (h, model) => {
    const props = h.props
    const locale = props.locale ?? "en-US"
    const hour12 = usesTwelveHourClock(locale, props.hour12)
    const disabled = props.disabled === true
    const shown = synced(model, props.value, hour12)
    const now = currentTime(props.now)
    const segments = timeLayout(locale, hour12).map((entry) => {
      if (entry.kind === "literal") {
        return h.span.class("ui-timeinput-literal").attr("aria-hidden", "true").children(entry.text)
      }
      const part = entry.part
      const typed = typedDigits(shown.typed, part)
      const text = typed ?? timeText(shown, part)
      const bounds = boundTime(part, hour12)
      const current = part === "period" ? periodIndex(shown.period) : toNumber(shown[part])
      return h.div
        .ref(TimeInputSegmentRef.at(timeInputSegmentId(props.id, part)))
        .class("ui-timeinput-segment", `is-${part}`, text === "" && "is-empty")
        .attrs(
          segmentAttributes({
            id: timeInputSegmentId(props.id, part),
            label: partLabels[part],
            min: bounds.min,
            max: bounds.max,
            now: current,
            text,
            disabled
          })
        )
        .on(
          "keydown",
          ({ key, ctrl, meta, alt, composing }) =>
            disabled || ctrl || meta || alt || composing || !handlesTimeKey(part, key)
              ? undefined
              : TimeInputControlMessage.PressedKey({ part, key }),
          { preventDefault: true }
        )
        .children(
          text === ""
            ? h.span.class("ui-timeinput-placeholder").attr("aria-hidden", "true")
              .children(partPlaceholders[part])
            : text
        )
    })
    return SegmentField(h, {
      id: props.id,
      prefix: "ui-timeinput",
      label: props.label,
      hideLabel: props.hideLabel,
      description: props.description,
      error: props.error,
      disabled,
      children: segments
    })
  }
})

export interface TimeInputProps<Msg> {
  /** Links the label, the description and the error to the field. */
  readonly id: string
  /** What the field sets. It names the group for screen readers. */
  readonly label: string
  /** Hide the label visually; it still names the group for screen readers. */
  readonly hideLabel?: boolean | undefined
  /** A 24-hour `"HH:MM"`, or `""` for an empty field. */
  readonly value: string
  /** The message to send with every whole time, or `""` once it stops being whole. */
  readonly onChange: (value: string) => Msg
  /** The language whose clock and separators it shows. Defaults to "en-US". */
  readonly locale?: string | undefined
  /** Show a 12-hour clock with AM and PM, or a 24-hour one. Defaults to the locale's. */
  readonly hour12?: boolean | undefined
  /** The time an empty part starts from, as "HH:MM". Defaults to the current time. */
  readonly now?: string | undefined
  /** One line under the field, linked with `aria-describedby`. */
  readonly description?: string | undefined
  /** Shown in `--ui-danger`, linked with `aria-describedby`, and marks the field invalid. */
  readonly error?: string | undefined
  readonly disabled?: boolean | undefined
}

/**
 * A time typed one part at a time, on the locale's clock. Controlled: `value`
 * is a 24-hour `"HH:MM"` from the model and `onChange` returns the message to
 * send.
 */
export const TimeInput = <Msg>(h: Html.H<Msg>, props: TimeInputProps<Msg>) =>
  TimeInputControl(h, {
    key: props.id,
    props: {
      id: props.id,
      label: props.label,
      hideLabel: props.hideLabel,
      value: props.value,
      locale: props.locale,
      hour12: props.hour12,
      now: props.now,
      description: props.description,
      error: props.error,
      disabled: props.disabled
    },
    onEmit: {
      Changed: ({ value }) => props.onChange(value)
    }
  })
