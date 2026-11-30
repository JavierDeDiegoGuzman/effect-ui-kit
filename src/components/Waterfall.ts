/**
 * Waterfall: spans on a shared time axis, each one opening to show what it started.
 *
 * A page's network requests, an OpenTelemetry trace, the steps of a build: each
 * span is one row with its own bar, and every bar is placed on the same axis.
 * It follows the roving-focus pattern (see "Layers and focus" in AGENTS.md), as
 * Tabs and Listbox do: the rows take focus, one holds the tab stop, and the app
 * owns what is expanded and what is selected.
 *
 * - Controlled: `expanded` lists the open spans' ids and `selected` holds one
 *   id or null, in props. Opening, closing or selecting emits `Expanded` or
 *   `Selected`, and the model keeps only the focused row.
 * - Keys, on a row: Down/Up move to the next or previous row, Home/End to the
 *   first or last, PageUp/PageDown ten rows, Right opens a closed span or moves
 *   into its first child, Left closes an open span or moves to its parent,
 *   Enter or Space select, and a letter moves to the next row whose label
 *   starts with it. Moving between the cells is out of scope: the row is the
 *   focus target and each bar says its times.
 * - ARIA: a `treegrid` named by `label`, with a header row and a `row` per
 *   visible span carrying `aria-level`, `aria-posinset`, `aria-setsize`,
 *   `aria-expanded` on spans with children and `aria-selected`. Each row has
 *   two `gridcell`s: the name, and the timing with the bar, labelled
 *   "starts at 40 ms, lasts 120 ms".
 *
 * ```ts
 * Waterfall(h, {
 *   props: { id: "trace", label: "Page load", spans, expanded, selected },
 *   onEmit: {
 *     Expanded: ({ value }) => Message.ChangedExpanded({ value }),
 *     Selected: ({ id }) => Message.SelectedSpan({ id })
 *   }
 * })
 * ```
 */
import { Component, UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Schema } from "effect"

/** One span: where it starts and how long it lasts, in milliseconds, and the spans it started. */
export interface WaterfallSpan {
  /** Identifies the span. Unique in the waterfall. */
  readonly id: string
  /** What its row shows, and what typeahead matches. */
  readonly label: string
  /** When it starts, in milliseconds, on the same clock as every other span. */
  readonly start: number
  /** How long it lasts, in milliseconds. */
  readonly duration: number
  readonly status?: "ok" | "error" | undefined
  /** The spans it started. Leave it out for a span with none. */
  readonly children?: ReadonlyArray<WaterfallSpan> | undefined
}

export const WaterfallSpan: Schema.Codec<WaterfallSpan> = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  start: Schema.Number,
  duration: Schema.Number,
  status: Schema.optional(Schema.Literals(["ok", "error"])),
  children: Schema.optional(Schema.Array(Schema.suspend((): Schema.Codec<WaterfallSpan> => WaterfallSpan)))
})

export const WaterfallProps = Schema.Struct({
  /** The treegrid element's id. Unique on the page. */
  id: Schema.String,
  /** Names the waterfall for screen readers. */
  label: Schema.String,
  spans: Schema.Array(WaterfallSpan),
  /** The ids of the spans that show their children. */
  expanded: Schema.Array(Schema.String),
  /** The selected span's id, or null. */
  selected: Schema.NullOr(Schema.String)
})
export type WaterfallProps = typeof WaterfallProps.Type

/** The row that has focus, and holds the tab stop. */
const WaterfallModel = Schema.Struct({
  focused: Schema.NullOr(Schema.String)
})

export const WaterfallMessage = UiSchema.TaggedEnum({
  PressedRowKey: { id: Schema.String, key: Schema.String },
  ClickedRow: { id: Schema.String },
  ClickedChevron: { id: Schema.String }
})

export const WaterfallEvents = UiSchema.TaggedEnum({
  Expanded: { value: Schema.Array(Schema.String) },
  Selected: { id: Schema.String }
})

/** The row elements, one per visible span: `WaterfallRowRef.at(span.id)`. */
export const WaterfallRowRef = Html.ref("Waterfall.row", "tr")

/** A visible span, with its place in the grid a screen reader reads out. */
export interface WaterfallRow {
  readonly span: WaterfallSpan
  /** Its depth, 1 at the top level. */
  readonly level: number
  /** Its place among its siblings, from 1. */
  readonly posinset: number
  /** How many siblings it has. */
  readonly setsize: number
}

/** A label on the time axis. */
export interface WaterfallTick {
  /** The moment, in milliseconds. */
  readonly at: number
  /** The moment as text, such as "250 ms". */
  readonly label: string
}

export interface WaterfallTimeline {
  /** The last moment any span reaches, in milliseconds. */
  readonly total: number
  /** Round moments from 0 to `total`, 4 or 5 of them. */
  readonly ticks: ReadonlyArray<WaterfallTick>
}

const childrenOf = (span: WaterfallSpan): ReadonlyArray<WaterfallSpan> => span.children ?? []

/** Whether the span has children to show, so its row opens. */
export const hasChildren = (span: WaterfallSpan): boolean => childrenOf(span).length > 0

/**
 * The rows that show, in order: every top-level span, and the children of each
 * span whose id is in `expanded`, depth first.
 */
export const visibleRows = (
  spans: ReadonlyArray<WaterfallSpan>,
  expanded: ReadonlyArray<string>
): ReadonlyArray<WaterfallRow> => {
  const open = new Set(expanded)
  const rows: Array<WaterfallRow> = []
  const walk = (siblings: ReadonlyArray<WaterfallSpan>, level: number) => {
    siblings.forEach((span, index) => {
      rows.push({ span, level, posinset: index + 1, setsize: siblings.length })
      if (open.has(span.id) && hasChildren(span)) walk(childrenOf(span), level + 1)
    })
  }
  walk(spans, 1)
  return rows
}

/** The mantissas a tick step is rounded to, smallest first. */
const tickMantissas = [1, 2, 2.5, 5] as const

/** The smallest round step that puts at most five ticks on the axis. */
const tickStep = (total: number): number => {
  for (let power = 1; power <= Math.max(total, 1) * 10; power *= 10) {
    for (const mantissa of tickMantissas) {
      const step = mantissa * power
      if (Math.floor(total / step) + 1 <= 5) return step
    }
  }
  return total
}

/** The axis of a waterfall: everything ends at `total`, and its round ticks. */
export const timeline = (spans: ReadonlyArray<WaterfallSpan>): WaterfallTimeline => {
  let total = 0
  const walk = (siblings: ReadonlyArray<WaterfallSpan>) => {
    siblings.forEach((span) => {
      total = Math.max(total, span.start + span.duration)
      walk(childrenOf(span))
    })
  }
  walk(spans)
  if (!(total > 0)) return { total: 0, ticks: [{ at: 0, label: "0 ms" }] }
  const step = tickStep(total)
  const ticks: Array<WaterfallTick> = []
  for (let at = 0; at <= total; at += step) ticks.push({ at, label: `${at} ms` })
  return { total, ticks }
}

const silent = () => Component.noop

const isLetter = (key: string) => key.length === 1 && key !== " "

/** The keys the rows take, so Tab, Escape and other keys stay with the page. */
const handledKey = (key: string) =>
  key === "ArrowDown" ||
  key === "ArrowUp" ||
  key === "ArrowLeft" ||
  key === "ArrowRight" ||
  key === "Home" ||
  key === "End" ||
  key === "PageUp" ||
  key === "PageDown" ||
  key === "Enter" ||
  key === " " ||
  isLetter(key)

/** The axis lines of one row, behind its bar. */
const gridLines = <Msg>(h: Html.H<Msg>, ticks: ReadonlyArray<WaterfallTick>, share: (at: number) => number) =>
  h.span.class("ui-waterfall-grid").attr("aria-hidden", "true").children(
    ticks.map((tick) => h.span.class("ui-waterfall-grid-line").style({ left: `${share(tick.at)}%` }))
  )

/**
 * Where the duration text goes, so it never covers its bar: after the bar's
 * end, before its start when the bar reaches the axis's end, or inside the bar
 * when it fills the axis. The percentages are of the axis, so the checks are
 * rough at narrow widths and only pick a side.
 */
const durationPlace = (start: number, end: number) =>
  end + 10 <= 100
    ? { place: "is-after", left: end }
    : start >= 10
    ? { place: "is-before", left: start }
    : { place: "is-inside", left: end }

export const Waterfall = Html.component({
  name: "Waterfall",
  props: WaterfallProps,
  model: WaterfallModel,
  message: WaterfallMessage,
  events: WaterfallEvents,
  restore: false
}).make({
  init: () => ({ focused: null }),
  update: ($, message) => {
    const props = $.props
    const rows = visibleRows(props.spans, props.expanded)
    const row = (id: string) => rows.find((entry) => entry.span.id === id)
    const indexOf = (id: string) => rows.findIndex((entry) => entry.span.id === id)
    /** The row the span is nested in, if any. */
    const parentOf = (entry: WaterfallRow) => {
      for (let index = indexOf(entry.span.id) - 1; index >= 0; index--) {
        const candidate = rows[index]!
        if (candidate.level < entry.level) return candidate
      }
      return undefined
    }
    const focusRow = (entry: WaterfallRow | undefined) =>
      entry === undefined
        ? $.model
        : $.evolve({ focused: entry.span.id }).run(HtmlCommand.focus(WaterfallRowRef.at(entry.span.id), silent))
    const step = (entry: WaterfallRow | undefined, by: number) =>
      entry === undefined ? undefined : rows[Math.min(Math.max(indexOf(entry.span.id) + by, 0), rows.length - 1)]
    const select = (id: string) => props.selected === id ? $.model : $.emit(WaterfallEvents.Selected({ id }))
    const expand = (entry: WaterfallRow, open: boolean) => {
      const value = open
        ? [...props.expanded, entry.span.id]
        : props.expanded.filter((id) => id !== entry.span.id)
      return $.evolve({ focused: entry.span.id }).emit(WaterfallEvents.Expanded({ value }))
    }
    /** The next row whose label starts with the letter, wrapping around. */
    const typeahead = (entry: WaterfallRow, key: string) => {
      const start = indexOf(entry.span.id)
      for (let offset = 1; offset <= rows.length; offset++) {
        const candidate = rows[(start + offset + rows.length) % rows.length]!
        if (candidate.span.label.toLowerCase().startsWith(key.toLowerCase())) return candidate
      }
      return undefined
    }

    return WaterfallMessage.match(message, {
      ClickedRow: ({ id }) => {
        if (row(id) === undefined) return $.model
        const picked = $.evolve({ focused: id })
        const selected = props.selected === id ? picked : picked.emit(WaterfallEvents.Selected({ id }))
        return selected.run(HtmlCommand.focus(WaterfallRowRef.at(id), silent))
      },
      ClickedChevron: ({ id }) => {
        const entry = row(id)
        if (entry === undefined || !hasChildren(entry.span)) return $.model
        return expand(entry, !props.expanded.includes(id))
      },
      PressedRowKey: ({ id, key }) => {
        const entry = row(id)
        if (entry === undefined) return $.model
        const open = hasChildren(entry.span) && props.expanded.includes(id)
        if (key === "ArrowDown") return focusRow(step(entry, 1))
        if (key === "ArrowUp") return focusRow(step(entry, -1))
        if (key === "Home") return focusRow(rows[0])
        if (key === "End") return focusRow(rows[rows.length - 1])
        if (key === "PageDown") return focusRow(step(entry, 10))
        if (key === "PageUp") return focusRow(step(entry, -10))
        if (key === "Enter" || key === " ") return select(id)
        if (key === "ArrowRight") {
          if (!hasChildren(entry.span)) return $.model
          return open ? focusRow(rows[indexOf(id) + 1]) : expand(entry, true)
        }
        if (key === "ArrowLeft") {
          if (open) return expand(entry, false)
          return focusRow(parentOf(entry))
        }
        return focusRow(typeahead(entry, key))
      }
    })
  },
  view: (h, model) => {
    const props = h.props
    const rows = visibleRows(props.spans, props.expanded)
    const axis = timeline(props.spans)
    const share = (at: number) =>
      axis.total <= 0 ? 0 : Math.min(100, Math.max(0, (at / axis.total) * 100))
    // The focused row holds the tab stop; if it's gone, the selected one does, else the first.
    const stop = rows.find((entry) => entry.span.id === model.focused)?.span.id ??
      rows.find((entry) => entry.span.id === props.selected)?.span.id ??
      rows[0]?.span.id
    return h.div.class("ui-waterfall").children(
      h.table
        .class("ui-waterfall-table")
        .attr("id", props.id)
        .attr("role", "treegrid")
        .attr("aria-label", props.label)
        .children(
          h.thead.children(
            h.tr.class("ui-waterfall-header").children(
              h.th.class("ui-waterfall-th").attr("scope", "col").children("Name"),
              h.th.class("ui-waterfall-th", "ui-waterfall-timing-head").attr("scope", "col")
                .attr("aria-label", "Timeline")
                .children(
                  h.span.class("ui-waterfall-head-label").attr("aria-hidden", "true").children("Timeline"),
                  h.span.class("ui-waterfall-ticks").attr("aria-hidden", "true").children(
                    axis.ticks.map((tick) => {
                      const at = share(tick.at)
                      const align = at === 0 ? "is-start" : at > 80 ? "is-end" : "is-center"
                      return h.span.class("ui-waterfall-tick", align).style({ left: `${at}%` }).children(tick.label)
                    })
                  )
                )
            )
          ),
          h.tbody.children(
            rows.map((entry) => {
              const span = entry.span
              const branch = hasChildren(span)
              const open = branch && props.expanded.includes(span.id)
              const selected = props.selected === span.id
              const start = share(span.start)
              const end = share(span.start + span.duration)
              const duration = durationPlace(start, end)
              return h.tr
                .ref(WaterfallRowRef.at(span.id))
                .class("ui-waterfall-row", selected && "is-selected", span.status === "error" && "is-error")
                .attr("role", "row")
                .attr("aria-label", span.label)
                .attr("aria-level", `${entry.level}`)
                .attr("aria-posinset", `${entry.posinset}`)
                .attr("aria-setsize", `${entry.setsize}`)
                .attr("aria-expanded", branch ? (open ? "true" : "false") : undefined)
                .attr("aria-selected", selected ? "true" : "false")
                .attr("tabindex", span.id === stop ? "0" : "-1")
                .on("click", WaterfallMessage.ClickedRow({ id: span.id }))
                .on(
                  "keydown",
                  ({ key, ctrl, meta, alt, composing }) =>
                    composing || ctrl || meta || alt || !handledKey(key)
                      ? undefined
                      : WaterfallMessage.PressedRowKey({ id: span.id, key }),
                  { preventDefault: true }
                )
                .children(
                  h.td
                    .class("ui-waterfall-name")
                    .attr("role", "gridcell")
                    .style({ paddingInlineStart: `${8 + (entry.level - 1) * 14}px` })
                    .children(
                      branch
                        ? h.svg
                          .class("ui-waterfall-chevron", open && "is-open")
                          .attr("viewBox", "0 0 16 16")
                          .attr("aria-hidden", "true")
                          .on("click", WaterfallMessage.ClickedChevron({ id: span.id }))
                          .children(
                            h.path.attr("d", "M6 4l4 4-4 4").attr("fill", "none").attr("stroke", "currentColor")
                              .attr("stroke-width", "1.5").attr("stroke-linecap", "round").attr("stroke-linejoin", "round")
                          )
                        : h.span.class("ui-waterfall-chevron-spacer"),
                      h.span.class("ui-waterfall-label").children(span.label)
                    ),
                  h.td
                    .class("ui-waterfall-timing")
                    .attr("role", "gridcell")
                    .attr("aria-label", `starts at ${span.start} ms, lasts ${span.duration} ms`)
                    .children(
                      gridLines(h, axis.ticks, share),
                      h.span
                        .class("ui-waterfall-bar", span.status === "error" && "is-error")
                        .attr("aria-hidden", "true")
                        .style({ left: `${start}%`, width: `max(${Math.max(end - start, 0)}%, 2px)` }),
                      h.span
                        .class("ui-waterfall-duration", duration.place)
                        .attr("aria-hidden", "true")
                        .style({ left: `${duration.left}%` })
                        .children(`${span.duration} ms`)
                    )
                )
            })
          )
        )
    )
  }
})
