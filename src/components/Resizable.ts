/**
 * Resizable: panels side by side or stacked, with a draggable handle between
 * each pair that moves the boundary with the pointer or the keyboard.
 *
 * `Resizable` is a view helper: the app owns the sizes, and every change goes
 * out as `onResize` with the new sizes. What the app never stores lives in
 * `ResizableHandle`, an inner `Html.component` that owns one handle's pointer
 * drag (the pressed pointer, where it started, the sizes at that moment and
 * the group's measured size) and maps them to an emitted `Resized`.
 *
 * - Layout: a flex group, panels sized with `flex: 0 0 calc(N% - handle)`, so
 *   the percentages still add up to 100 with the handles between them.
 * - ARIA: each handle is a focusable `separator` following the window
 *   splitter pattern: `aria-orientation` runs across the group, `aria-valuenow`
 *   is the size of the panel before it, `aria-valuemin`/`aria-valuemax` its
 *   bounds, `aria-controls` points at that panel and `aria-label` names it.
 * - Keyboard: ArrowRight/ArrowLeft (ArrowDown/ArrowUp when stacked) move the
 *   boundary by `step`, or twice that with Shift; Home and End go to the
 *   panel's bounds; Enter asks to toggle a collapsible panel before the handle
 *   through `onToggleCollapse` (the app remembers the size to restore).
 * - Pointer: a press captures the pointer on the handle (see
 *   `capturePointer`), and each move resizes from the sizes at the press, so
 *   nothing drifts. A mount on the handle measures the group around it, and
 *   a `ResizeObserver` keeps that size current.
 * - Helpers: `resize`, `collapse` and `expand` are pure and exported, so an
 *   app can build its own controls with the same clamping.
 *
 * ```ts
 * Resizable(h, {
 *   id: "editor",
 *   direction: "horizontal",
 *   sizes: model.sizes,
 *   onResize: (sizes) => Message.ResizedEditor({ sizes }),
 *   panels: [
 *     { id: "files", label: "Files", min: 15, max: 50, collapsible: true, content: fileList },
 *     { id: "editor", label: "Editor", content: editor }
 *   ]
 * })
 * ```
 */
import { Component, Mount, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import type { View } from "@effect/ui"
import { Effect, Queue, Schema, Stream } from "effect"

/** The widest a handle gets, in CSS pixels: its hit area, with a 1px line in the middle. */
const handleSize = 8

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(Number.isFinite(value) ? value : min, min), max)

/** A percentage with at most one decimal, as the kit reports it. */
const round1 = (value: number) => Math.round(value * 10) / 10

/** One panel: the content to show and the bounds the boundary may move within. */
export interface ResizablePanel<Msg> {
  /** The panel element's id. Unique on the page; the handle before it points at it with `aria-controls`. */
  readonly id: string
  /** Names the handle before the panel, as "Resize Files". */
  readonly label: string
  /** The smallest the panel gets while open, in percent. Defaults to 0. */
  readonly min?: number | undefined
  /** The largest the panel gets, in percent. Defaults to 100. */
  readonly max?: number | undefined
  /** Enter on its handle asks to collapse it; `onToggleCollapse` says what that means. */
  readonly collapsible?: boolean | undefined
  readonly content: View.Input<Msg>
}

export interface ResizableProps<Msg> {
  /** The group element's id. Unique on the page. */
  readonly id: string
  /** `horizontal` puts the panels side by side; `vertical` stacks them. */
  readonly direction: "horizontal" | "vertical"
  /** One percentage per panel, summing to 100. A collapsed panel is 0. */
  readonly sizes: ReadonlyArray<number>
  /** The message to send with the new sizes when a handle moves. */
  readonly onResize: (sizes: ReadonlyArray<number>) => Msg
  readonly panels: ReadonlyArray<ResizablePanel<Msg>>
  /** How far an arrow key moves a boundary, in percent. Defaults to 5; Shift doubles it. */
  readonly step?: number | undefined
  /** The indices of the collapsed panels. Their content leaves the tab order and the accessibility tree. */
  readonly collapsed?: ReadonlyArray<number> | undefined
  /** Enter on a collapsible panel's handle asks for this; the app collapses or restores it. */
  readonly onToggleCollapse?: ((index: number) => Msg) | undefined
}

/** The bounds a boundary may move within: `min` and `max` as percentages. */
export interface ResizableBounds {
  readonly min?: number | undefined
  readonly max?: number | undefined
}

const boundsOf = (panel: ResizableBounds | undefined) => ({
  min: panel?.min ?? 0,
  max: panel?.max ?? 100
})

/**
 * Moves the boundary after panel `handleIndex` by `delta` percent: that panel
 * grows or shrinks and the one after it absorbs the change.
 *
 * Both stay within their `min`/`max` (0 and 100 by default), so a delta that
 * would pass a bound stops at it, and a panel already at its bound leaves the
 * sizes as they are. The result sums to 100 and is rounded to one decimal.
 */
export const resize = (
  sizes: ReadonlyArray<number>,
  handleIndex: number,
  delta: number,
  panels: ReadonlyArray<ResizableBounds>
): ReadonlyArray<number> => {
  if (!Number.isFinite(delta) || handleIndex < 0 || handleIndex >= sizes.length - 1) return sizes
  const before = sizes[handleIndex]!
  const after = sizes[handleIndex + 1]!
  const pair = before + after
  const a = boundsOf(panels[handleIndex])
  const b = boundsOf(panels[handleIndex + 1])
  const lower = Math.max(a.min, pair - b.max)
  const upper = Math.min(a.max, pair - b.min)
  // Bounds that can't both hold leave no room to move.
  if (lower > upper) return sizes
  const moved = clamp(round1(before + delta), lower, upper)
  if (moved === before) return sizes
  const next = sizes.slice()
  next[handleIndex] = moved
  next[handleIndex + 1] = round1(pair - moved)
  return next
}

/** Sets one side of a boundary to `target`, keeping the pair's sum. */
const place = (
  sizes: ReadonlyArray<number>,
  before: number,
  target: number,
  a: { readonly min: number; readonly max: number },
  b: { readonly min: number; readonly max: number }
): ReadonlyArray<number> => {
  const pair = sizes[before]! + sizes[before + 1]!
  const lower = Math.max(a.min, pair - b.max)
  const upper = Math.min(a.max, pair - b.min)
  if (lower > upper) return sizes
  const moved = clamp(round1(target), lower, upper)
  const other = round1(pair - moved)
  if (moved === sizes[before] && other === sizes[before + 1]) return sizes
  const next = sizes.slice()
  next[before] = moved
  next[before + 1] = other
  return next
}

/**
 * Sets panel `index` to `target` percent and lets its neighbour absorb the
 * change. The last panel takes from the one before it.
 */
const setPanelSize = (
  sizes: ReadonlyArray<number>,
  index: number,
  target: number,
  panels: ReadonlyArray<ResizableBounds>,
  belowMin: boolean
): ReadonlyArray<number> => {
  if (sizes.length < 2 || index < 0 || index >= sizes.length) return sizes
  const panel = boundsOf(panels[index])
  // Collapsing goes below the panel's minimum, down to 0.
  const own = belowMin ? { min: 0, max: panel.max } : panel
  const desired = clamp(target, own.min, own.max)
  const before = index === sizes.length - 1 ? index - 1 : index
  if (before === index) {
    return place(sizes, before, desired, own, boundsOf(panels[index + 1]))
  }
  const pair = sizes[before]! + sizes[before + 1]!
  return place(sizes, before, pair - desired, boundsOf(panels[before]), own)
}

/**
 * Collapses a collapsible panel to 0 percent and gives its space to the
 * neighbour after it, or to the one before it when it is the last panel.
 * A panel that is already at 0 is left as it is.
 */
export const collapse = (
  sizes: ReadonlyArray<number>,
  index: number,
  panels: ReadonlyArray<ResizableBounds> = []
): ReadonlyArray<number> => {
  if (index < 0 || index >= sizes.length || sizes[index] === 0) return sizes
  return setPanelSize(sizes, index, 0, panels, true)
}

/**
 * Expands a collapsed panel back to `size` percent and takes the space from
 * its neighbour. The size is clamped to the panel's own bounds, and to what
 * the neighbour can give.
 */
export const expand = (
  sizes: ReadonlyArray<number>,
  index: number,
  size: number,
  panels: ReadonlyArray<ResizableBounds> = []
): ReadonlyArray<number> => setPanelSize(sizes, index, size, panels, false)

/**
 * Reports the group's size as it changes, from a handle's mount: the handle's
 * parent is the group. Turns pointer pixels into percent, and stays right
 * when the page resizes.
 */
export const MeasureGroup = Mount.makeStream(
  "Resizable.MeasureGroup",
  {},
  (node: HTMLElement) =>
    Stream.callback<{ readonly width: number; readonly height: number }>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const group = node.parentElement
          if (group === null) return undefined
          const measure = () =>
            Queue.offerUnsafe(queue, { width: group.clientWidth, height: group.clientHeight })
          const observer = new ResizeObserver(measure)
          observer.observe(group)
          measure()
          return observer
        }),
        (observer) => Effect.sync(() => observer?.disconnect())
      )
    )
)

export const ResizableHandleProps = Schema.Struct({
  /** Which boundary this handle moves: the one after panel `index`. */
  index: Schema.Number,
  direction: Schema.Literals(["horizontal", "vertical"]),
  sizes: Schema.Array(Schema.Number),
  /** One entry per panel, in order. */
  mins: Schema.Array(Schema.Number),
  maxs: Schema.Array(Schema.Number),
  step: Schema.Number,
  /** The id and label of the panel before the handle. */
  panelId: Schema.String,
  label: Schema.String,
  /** The panel before the handle can collapse and the app offered `onToggleCollapse`. */
  toggleable: Schema.Boolean
})
export type ResizableHandleProps = typeof ResizableHandleProps.Type

export const ResizableHandleModel = Schema.Struct({
  /** The pointer that is pressing the handle, or null. */
  dragging: Schema.NullOr(Schema.Number),
  /** Where on the group's axis that pointer went down. */
  start: Schema.Number,
  /** The sizes when the drag started: every move is measured from them. */
  startSizes: Schema.Array(Schema.Number),
  /** The group's size along its axis in pixels, measured from the mount. */
  width: Schema.Number
})
export type ResizableHandleModel = typeof ResizableHandleModel.Type

export const ResizableHandleMessage = UiSchema.TaggedEnum({
  PressedHandle: { x: Schema.Number, y: Schema.Number, pointerId: Schema.Number },
  MovedPointer: { x: Schema.Number, y: Schema.Number, pointerId: Schema.Number },
  ReleasedPointer: {},
  MeasuredGroup: { width: Schema.Number, height: Schema.Number },
  PressedKey: { key: Schema.String, shift: Schema.Boolean }
})

export const ResizableHandleEvents = UiSchema.TaggedEnum({
  /** A handle moved: the app writes the new sizes into its model. */
  Resized: { sizes: Schema.Array(Schema.Number) },
  /** Enter on a collapsible panel's handle: collapse it, or restore it. */
  ToggledCollapse: { index: Schema.Number }
})

const sameSizes = (a: ReadonlyArray<number>, b: ReadonlyArray<number>) =>
  a.length === b.length && a.every((value, index) => value === b[index])

const panelsOf = (props: ResizableHandleProps): ReadonlyArray<ResizableBounds> =>
  props.sizes.map((_, index) => ({ min: props.mins[index], max: props.maxs[index] }))

/** How far a key moves the boundary, or undefined for a key this handle leaves alone. */
const keyDelta = (props: ResizableHandleProps, key: string, shift: boolean): number | undefined => {
  const current = props.sizes[props.index] ?? 0
  if (key === "Home") return (props.mins[props.index] ?? 0) - current
  if (key === "End") return (props.maxs[props.index] ?? 100) - current
  const amount = shift ? props.step * 2 : props.step
  if (props.direction === "horizontal") {
    if (key === "ArrowRight") return amount
    if (key === "ArrowLeft") return -amount
    return undefined
  }
  if (key === "ArrowDown") return amount
  if (key === "ArrowUp") return -amount
  return undefined
}

const handlesKey = (props: ResizableHandleProps, key: string) =>
  key === "Home" || key === "End" ||
  (key === "Enter" && props.toggleable) ||
  keyDelta(props, key, false) !== undefined

const round4 = (value: number) => Math.round(value * 10000) / 10000

/** `flex` for a panel: its percentage, less its share of the handles between the panels. */
const basis = (size: number, count: number) =>
  `0 0 calc(${round1(size)}% - ${round4(size / 100 * (count - 1) * handleSize)}px)`

/**
 * One handle. It owns the pointer drag and the keys, since a view helper can't
 * keep state; it reports what happened with `Resized` and `ToggledCollapse`.
 */
export const ResizableHandle = Html.component({
  name: "ResizableHandle",
  props: ResizableHandleProps,
  model: ResizableHandleModel,
  message: ResizableHandleMessage,
  events: ResizableHandleEvents,
  restore: false
}).make({
  init: () => ({ dragging: null, start: 0, startSizes: [], width: 0 }),
  update: ($, message) => {
    const props = $.props
    const moved = (sizes: ReadonlyArray<number>) =>
      sameSizes(sizes, props.sizes) ? $.model : $.emit(ResizableHandleEvents.Resized({ sizes }))
    return ResizableHandleMessage.match(message, {
      PressedHandle: ({ x, y, pointerId }) => {
        if ($.model.dragging !== null) return $.model
        return $.evolve({
          dragging: pointerId,
          start: props.direction === "horizontal" ? x : y,
          startSizes: props.sizes
        })
      },
      MeasuredGroup: ({ width, height }) => {
        const next = props.direction === "horizontal" ? width : height
        return next === $.model.width ? $.model : $.evolve({ width: next })
      },
      MovedPointer: ({ x, y, pointerId }) => {
        if ($.model.dragging !== pointerId || $.model.width <= 0) return $.model
        const along = props.direction === "horizontal" ? x : y
        const delta = (along - $.model.start) / $.model.width * 100
        return moved(resize($.model.startSizes, props.index, delta, panelsOf(props)))
      },
      ReleasedPointer: () => $.model.dragging === null ? $.model : $.evolve({ dragging: null }),
      PressedKey: ({ key, shift }) => {
        if (key === "Enter") return $.emit(ResizableHandleEvents.ToggledCollapse({ index: props.index }))
        const delta = keyDelta(props, key, shift)
        return delta === undefined ? $.model : moved(resize(props.sizes, props.index, delta, panelsOf(props)))
      }
    })
  },
  view: (h, model) => {
    const props = h.props
    const size = props.sizes[props.index] ?? 0
    return h.div
      .class("ui-resizable-handle", model.dragging !== null && "is-dragging")
      .attr("role", "separator")
      // The separator runs across the group, so its orientation is the other one.
      .attr("aria-orientation", props.direction === "horizontal" ? "vertical" : "horizontal")
      .attr("aria-label", `Resize ${props.label}`)
      .attr("aria-controls", props.panelId)
      .attr("aria-valuenow", String(round1(size)))
      .attr("aria-valuemin", String(props.mins[props.index] ?? 0))
      .attr("aria-valuemax", String(props.maxs[props.index] ?? 100))
      .attr("tabindex", "0")
      // The handle owns its own element, so a mount here reaches the group around it and
      // keeps its size current, which turns pointer pixels into percent.
      .onMount(
        MeasureGroup().pipe(
          Mount.map(({ width, height }) => ResizableHandleMessage.MeasuredGroup({ width, height }))
        )
      )
      .on("keydown", ({ key, shift }) =>
        handlesKey(props, key)
          ? ResizableHandleMessage.PressedKey({ key, shift })
          : undefined, { preventDefault: true })
      // Capture the press, so its moves and release come here wherever the pointer goes.
      .on("pointerdown", ({ button, x, y, pointerId }) =>
        button === 0 && model.dragging === null
          ? ResizableHandleMessage.PressedHandle({ x, y, pointerId })
          : undefined, { capturePointer: true })
      .on("pointermove", ({ x, y, pointerId }) =>
        model.dragging === pointerId
          ? ResizableHandleMessage.MovedPointer({ x, y, pointerId })
          : undefined)
      .on("pointerup", () => model.dragging === null ? undefined : ResizableHandleMessage.ReleasedPointer())
      .on("pointercancel", () => model.dragging === null ? undefined : ResizableHandleMessage.ReleasedPointer())
  }
})

/**
 * Panels with a draggable handle between each pair. Controlled: `sizes` comes
 * from the model and `onResize` returns the message to send; Enter on a
 * collapsible panel's handle returns `onToggleCollapse`'s message instead.
 */
export const Resizable = <Msg>(h: Html.H<Msg>, props: ResizableProps<Msg>) => {
  const step = props.step ?? 5
  const mins = props.panels.map((panel) => panel.min ?? 0)
  const maxs = props.panels.map((panel) => panel.max ?? 100)
  const collapsed = props.collapsed ?? []
  const handle = (index: number) => {
    const panel = props.panels[index]!
    return ResizableHandle(h, {
      // Groups also sit beside each other in one view, so the id keeps their handles apart.
      key: `${props.id}-${index}`,
      props: {
        index,
        direction: props.direction,
        sizes: props.sizes,
        mins,
        maxs,
        step,
        panelId: panel.id,
        label: panel.label,
        toggleable: panel.collapsible === true && props.onToggleCollapse !== undefined
      },
      onEmit: {
        Resized: ({ sizes }) => props.onResize(sizes),
        // Never emitted without `onToggleCollapse`: `toggleable` is false then.
        ToggledCollapse: ({ index }) =>
          props.onToggleCollapse === undefined ? props.onResize(props.sizes) : props.onToggleCollapse(index)
      }
    })
  }
  return h.div
    .class("ui-resizable", `ui-resizable-${props.direction}`)
    .attr("id", props.id)
    .children(
      props.panels.flatMap((panel, index) => {
        const size = props.sizes[index] ?? 0
        const isCollapsed = collapsed.includes(index) || size <= 0
        const element = h.div
          .class("ui-resizable-panel", isCollapsed && "is-collapsed")
          .attr("id", panel.id)
          .style({ flex: basis(size, props.panels.length) })
          // A collapsed panel keeps its content out of the tab order and the accessibility tree.
          .attr("inert", isCollapsed ? "" : undefined)
          .attr("aria-hidden", isCollapsed ? "true" : undefined)
          .children(panel.content)
        return index < props.panels.length - 1 ? [element, handle(index)] : [element]
      })
    )
}
