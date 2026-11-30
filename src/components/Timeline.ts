/**
 * Timeline: dated events in order, with arrow keys between them.
 *
 * A list for screen readers, with one tab stop and the arrows moving focus
 * between events, so `Timeline` is an `Html.component` that owns the focus
 * (see "Components that move focus" in AGENTS.md). It follows the Tabs
 * pattern: the parent owns the props, and the Model holds only the roving
 * tab stop.
 *
 * - Controlled: `events` come in props, and a focus or an arrow key changes
 *   only the Model. Nothing is emitted: an event is a place to read, not a
 *   value to pick.
 * - Focus: one tab stop. It is the event focused last, else the current one,
 *   else the first. ArrowDown/ArrowUp move in a vertical timeline,
 *   ArrowRight/ArrowLeft in a horizontal one, Home/End jump, and both stop at
 *   the ends instead of wrapping. Keys pressed on a link inside an event stay
 *   with the link.
 * - ARIA: `list` named by `label`, `listitem`s named by their title and
 *   described by their time and description, `aria-current="step"` on the
 *   current event. The marker and the connector are decorative.
 *
 * ```ts
 * Timeline(h, {
 *   key: "order",
 *   props: { id: "order", label: "Order status", events }
 * })
 * ```
 */
import { Component, UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Schema } from "effect"

export const TimelineEvent = Schema.Struct({
  /** Names the event: unique in the timeline, and the roving tab stop's key. */
  id: Schema.String,
  title: Schema.String,
  /** The machine-readable date, for `<time datetime>`. */
  time: Schema.String,
  /** The date as people read it, such as "2 Mar, 10:15". */
  timeLabel: Schema.String,
  description: Schema.optional(Schema.String),
  /** Where the event stands in a process. Drawn on the marker only. */
  status: Schema.optional(Schema.Literals(["done", "current", "upcoming", "error"])),
  /** A link inside the event. Tab reaches it from the event. */
  href: Schema.optional(Schema.String),
  /** The link's text. Defaults to "View". */
  linkLabel: Schema.optional(Schema.String)
})
export type TimelineEvent = typeof TimelineEvent.Type

export const TimelineProps = Schema.Struct({
  /** Prefix for the events' ids. Unique on the page. */
  id: Schema.String,
  /** Names the list for screen readers. */
  label: Schema.String,
  /** Which arrows move focus: up and down, or left and right. Defaults to vertical. */
  orientation: Schema.optional(Schema.Literals(["vertical", "horizontal"])),
  events: Schema.Array(TimelineEvent)
})
export type TimelineProps = typeof TimelineProps.Type

export const TimelineMessage = UiSchema.TaggedEnum({
  Focused: { event: Schema.String },
  PressedKey: { key: Schema.String, from: Schema.String }
})

/** The event list items, one per id: `TimelineEventRef.at(id)`. */
export const TimelineEventRef = Html.ref("Timeline.event", "li")

const silent = () => Component.noop

const isNavKey = (key: string, orientation: "vertical" | "horizontal") =>
  key === "Home" || key === "End" ||
  key === (orientation === "vertical" ? "ArrowDown" : "ArrowRight") ||
  key === (orientation === "vertical" ? "ArrowUp" : "ArrowLeft")

/** The event the key moves to from `from`, or undefined for any other key or at an end. */
const target = (
  events: ReadonlyArray<TimelineEvent>,
  orientation: "vertical" | "horizontal",
  from: string,
  key: string
): string | undefined => {
  const index = events.findIndex((event) => event.id === from)
  if (index === -1) return undefined
  if (key === "Home") return events[0]!.id
  if (key === "End") return events[events.length - 1]!.id
  const forward = orientation === "vertical" ? "ArrowDown" : "ArrowRight"
  const backward = orientation === "vertical" ? "ArrowUp" : "ArrowLeft"
  if (key === forward) return index + 1 < events.length ? events[index + 1]!.id : undefined
  if (key === backward) return index > 0 ? events[index - 1]!.id : undefined
  return undefined
}

const titleId = (timelineId: string, eventId: string) => `${timelineId}-${eventId}-title`
const timeId = (timelineId: string, eventId: string) => `${timelineId}-${eventId}-time`
const descriptionId = (timelineId: string, eventId: string) => `${timelineId}-${eventId}-description`

export const Timeline = Html.component({
  name: "Timeline",
  props: TimelineProps,
  model: Schema.Struct({ focused: Schema.NullOr(Schema.String) }),
  message: TimelineMessage,
  restore: false
}).make({
  init: () => ({ focused: null }),
  update: ($, message) =>
    TimelineMessage.match(message, {
      Focused: ({ event }) =>
        $.props.events.some((candidate) => candidate.id === event)
          ? $.evolve({ focused: event })
          : $.model,
      PressedKey: ({ key, from }) => {
        const next = target($.props.events, $.props.orientation ?? "vertical", from, key)
        if (next === undefined || next === from) return $.model
        return $.run(HtmlCommand.focus(TimelineEventRef.at(next), silent))
      }
    }),
  view: (h, model) => {
    const props = h.props
    const orientation = props.orientation ?? "vertical"
    // The event focused last is the tab stop; else the current one, else the first.
    const stop = props.events.find((event) => event.id === model.focused)?.id ??
      props.events.find((event) => event.status === "current")?.id ??
      props.events[0]?.id
    return h.ol
      .class("ui-timeline", orientation === "horizontal" && "is-horizontal")
      .attr("aria-label", props.label)
      .children(
        props.events.map((event) => {
          const eventTitleId = titleId(props.id, event.id)
          const eventTimeId = timeId(props.id, event.id)
          const eventDescriptionId = descriptionId(props.id, event.id)
          const current = event.status === "current"
          return h.li
            .ref(TimelineEventRef.at(event.id))
            .class(
              "ui-timeline-event",
              event.status === "done" && "is-done",
              current && "is-current",
              event.status === "upcoming" && "is-upcoming",
              event.status === "error" && "is-error"
            )
            .attr("tabindex", event.id === stop ? "0" : "-1")
            .attr("aria-labelledby", eventTitleId)
            .attr(
              "aria-describedby",
              event.description === undefined ? eventTimeId : `${eventTimeId} ${eventDescriptionId}`
            )
            .attr("aria-current", current ? "step" : undefined)
            .on("focus", TimelineMessage.Focused({ event: event.id }))
            .on(
              "keydown",
              ({ key, alt, ctrl, meta, shift }) =>
                !alt && !ctrl && !meta && !shift && isNavKey(key, orientation)
                  ? TimelineMessage.PressedKey({ key, from: event.id })
                  : undefined,
              { preventDefault: true }
            )
            .children(
              h.span.class("ui-timeline-rail").attr("aria-hidden", "true").children(
                h.span.class("ui-timeline-marker").children(
                  event.status === "done" ? "✓" : event.status === "error" ? "!" : ""
                ),
                h.span.class("ui-timeline-connector")
              ),
              h.div.class("ui-timeline-body").children(
                h.span.class("ui-timeline-title").attr("id", eventTitleId).children(event.title),
                h.time.class("ui-timeline-time").attr("id", eventTimeId).attr("datetime", event.time)
                  .children(event.timeLabel),
                event.description === undefined
                  ? undefined
                  : h.p.class("ui-timeline-description").attr("id", eventDescriptionId).children(
                    event.description
                  ),
                event.href === undefined
                  ? undefined
                  : h.a
                    .class("ui-timeline-link")
                    .attr("href", event.href)
                    // Keys on the link stay with the link: it is the innermost keydown handler.
                    .on("keydown", () => undefined)
                    .children(event.linkLabel ?? "View")
              )
            )
        })
      )
  }
})
