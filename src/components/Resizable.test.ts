import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, expect, it } from "vitest"
import {
  collapse,
  expand,
  Resizable,
  MeasureGroup,
  ResizableHandle,
  ResizableHandleEvents,
  resize
} from "./Resizable.ts"

const sizes = [30, 70]
const three = [25, 35, 40]

describe("resize", () => {
  it("moves the boundary and the neighbour absorbs it, keeping the sum", () => {
    expect(resize(sizes, 0, 5, [])).toEqual([35, 65])
    expect(resize(sizes, 0, -5, [])).toEqual([25, 75])
  })

  it("stops at the panels' min and max", () => {
    expect(resize(sizes, 0, 30, [{ min: 15, max: 40 }, {}])).toEqual([40, 60])
    expect(resize(sizes, 0, -30, [{ min: 15, max: 40 }, {}])).toEqual([15, 85])
  })

  it("leaves the sizes when the neighbour's max has no room to take", () => {
    // The neighbour is already at 80: the panel before can't give more.
    expect(resize([20, 80], 0, -10, [{}, { max: 80 }])).toEqual([20, 80])
  })

  it("leaves the sizes when the bounds can't both hold", () => {
    expect(resize([50, 50], 0, 10, [{ min: 60 }, { min: 60 }])).toEqual([50, 50])
  })

  it("moves only the pair around the handle in a three-panel group", () => {
    expect(resize(three, 1, 5, [])).toEqual([25, 40, 35])
    expect(resize(three, 0, -10, [])).toEqual([15, 45, 40])
  })

  it("rounds to one decimal and still sums to 100", () => {
    const next = resize([33.3, 66.7], 0, 1.27, [])
    expect(next).toEqual([34.6, 65.4])
    expect(next[0]! + next[1]!).toBe(100)
  })

  it("returns the sizes unchanged for a handle that can't move", () => {
    expect(resize(sizes, 1, 5, [])).toEqual(sizes)
    expect(resize(sizes, -1, 5, [])).toEqual(sizes)
    expect(resize(sizes, 0, Number.NaN, [])).toEqual(sizes)
  })
})

describe("collapse and expand", () => {
  it("collapses a panel to 0 and gives the space to the one after it", () => {
    expect(collapse(sizes, 0)).toEqual([0, 100])
  })

  it("collapses the last panel and gives its space to the one before it", () => {
    expect(collapse([70, 30], 1)).toEqual([100, 0])
  })

  it("stops collapsing where the neighbour's max is reached", () => {
    expect(collapse(sizes, 0, [{}, { max: 80 }])).toEqual([20, 80])
  })

  it("leaves an already collapsed panel alone", () => {
    const collapsed = [0, 100]
    // Even a neighbour that can't grow to 100 must not pull the collapsed panel open.
    expect(collapse(collapsed, 0, [{}, { max: 80 }])).toBe(collapsed)
  })

  it("expands a collapsed panel back to the given size", () => {
    expect(expand([0, 100], 0, 30)).toEqual([30, 70])
    expect(expand([100, 0], 1, 40)).toEqual([60, 40])
  })

  it("expands within the panel's bounds and the neighbour's", () => {
    expect(expand([0, 100], 0, 5, [{ min: 15 }])).toEqual([15, 85])
    expect(expand([0, 100], 0, 90, [{ min: 15, max: 50 }])).toEqual([50, 50])
    // The neighbour before a last panel keeps its own minimum.
    expect(expand([100, 0], 1, 50, [{ min: 70 }, {}])).toEqual([70, 30])
  })
})

/**
 * A scene doesn't run a child component's view (see NumberInput.test.ts), so
 * the handle is mounted on its own, with the props `Resizable` gives it.
 */
const handleProps = {
  index: 0,
  direction: "horizontal" as const,
  sizes: [30, 70],
  mins: [15, 0],
  maxs: [50, 100],
  step: 5,
  panelId: "files",
  label: "Files",
  toggleable: true
}

const handle = HtmlLocator.role("separator", { name: "Resize Files" })

describe("ResizableHandle", () => {
  it("is a focusable separator valued with the panel before it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ResizableHandle, handleProps)
      s.expectMount(MeasureGroup())
        .expect(handle).toHaveCount(1)
        .expect(handle).toHaveAttribute("role", "separator")
        .expect(handle).toHaveAttribute("aria-orientation", "vertical")
        .expect(handle).toHaveAttribute("aria-label", "Resize Files")
        .expect(handle).toHaveAttribute("aria-controls", "files")
        .expect(handle).toHaveAttribute("aria-valuenow", "30")
        .expect(handle).toHaveAttribute("aria-valuemin", "15")
        .expect(handle).toHaveAttribute("aria-valuemax", "50")
        .expect(handle).toHaveAttribute("tabindex", "0")
    }).pipe(Effect.scoped, Effect.runSync))

  it("an arrow key emits the new sizes: one step, or twice with Shift", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ResizableHandle, handleProps)
      s.expectMount(MeasureGroup()).keydown(handle, "ArrowRight").emitted(ResizableHandleEvents.Resized({ sizes: [35, 65] }))
        .keydown(handle, "ArrowLeft").emitted(ResizableHandleEvents.Resized({ sizes: [25, 75] }))
        .keydown(handle, "ArrowRight", { shift: true })
        .emitted(ResizableHandleEvents.Resized({ sizes: [40, 60] }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("Home and End go to the panel's bounds", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ResizableHandle, handleProps)
      s.expectMount(MeasureGroup()).keydown(handle, "Home").emitted(ResizableHandleEvents.Resized({ sizes: [15, 85] }))
        .keydown(handle, "End").emitted(ResizableHandleEvents.Resized({ sizes: [50, 50] }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("a key across the axis or another key is left alone", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ResizableHandle, handleProps)
      s.expectMount(MeasureGroup()).keydown(handle, "ArrowUp").expectIgnored()
      s.keydown(handle, "a").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("Enter asks to collapse the collapsible panel before it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ResizableHandle, handleProps)
      s.expectMount(MeasureGroup()).keydown(handle, "Enter").emitted(ResizableHandleEvents.ToggledCollapse({ index: 0 }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("Enter is left alone when the panel can't collapse", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ResizableHandle, { ...handleProps, toggleable: false })
      s.expectMount(MeasureGroup()).keydown(handle, "Enter").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("a vertical group moves with ArrowDown and ArrowUp, and the separator runs across", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ResizableHandle, {
        ...handleProps,
        direction: "vertical",
        index: 0,
        label: "Console",
        panelId: "console",
        sizes: [60, 40],
        mins: [0, 0],
        maxs: [100, 100]
      })
      const separator = HtmlLocator.role("separator", { name: "Resize Console" })
      s.expectMount(MeasureGroup())
        .expect(separator).toHaveAttribute("aria-orientation", "horizontal")
        .keydown(separator, "ArrowDown").emitted(ResizableHandleEvents.Resized({ sizes: [65, 35] }))
        .keydown(separator, "ArrowUp").emitted(ResizableHandleEvents.Resized({ sizes: [55, 45] }))
        .keydown(separator, "ArrowRight").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("the second handle of a three-panel group moves only its pair", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ResizableHandle, {
        ...handleProps,
        index: 1,
        label: "List",
        panelId: "list",
        sizes: three,
        mins: [0, 0, 0],
        maxs: [100, 100, 100]
      })
      s.expectMount(MeasureGroup())
        .keydown(HtmlLocator.role("separator", { name: "Resize List" }), "ArrowRight")
        .emitted(ResizableHandleEvents.Resized({ sizes: [25, 40, 35] }))
    }).pipe(Effect.scoped, Effect.runSync))
})

/** `Resizable` is a view helper, so a harness gives it its app-owned sizes. */
const Message = UiSchema.TaggedEnum({
  ResizedEditor: { sizes: Schema.Array(Schema.Number) },
  ToggledFiles: { index: Schema.Number }
})

const Harness = Html.component({
  name: "ResizableHarness",
  model: Schema.Struct({ sizes: Schema.Array(Schema.Number) }),
  message: Message
}).make({
  init: () => ({ sizes: [30, 70] }),
  update: ($, message) =>
    Message.match(message, {
      ResizedEditor: ({ sizes }) => $.evolve({ sizes }),
      ToggledFiles: () => $.model
    }),
  view: (h, model) =>
    h.div(
      Resizable(h, {
        id: "editor",
        direction: "horizontal",
        sizes: model.sizes,
        onResize: (sizes) => Message.ResizedEditor({ sizes }),
        collapsed: [0],
        onToggleCollapse: (index) => Message.ToggledFiles({ index }),
        panels: [
          { id: "files", label: "Files", min: 15, max: 50, collapsible: true, content: h.p.children("Files") },
          { id: "editor-panel", label: "Editor", content: h.p.children("Editor") }
        ]
      })
    )
})

describe("Resizable", () => {
  it("lays the panels out with their share, less their part of the handles", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(Locator.attr("id", "files")).toHaveAttribute("style", "flex:0 0 calc(30% - 2.4px)")
        .expect(Locator.attr("id", "editor-panel")).toHaveAttribute("style", "flex:0 0 calc(70% - 5.6px)")
        .expect(Locator.attr("id", "files")).toHaveText("Files")
        .expect(Locator.attr("id", "editor-panel")).toHaveText("Editor")
    }).pipe(Effect.scoped, Effect.runSync))

  it("takes a collapsed panel out of the tab order and the accessibility tree", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(Locator.attr("id", "files")).toHaveAttribute("inert", "")
        .expect(Locator.attr("id", "files")).toHaveAttribute("aria-hidden", "true")
        .expect(Locator.attr("id", "editor-panel")).toHaveAttribute("aria-hidden", false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("frames the group and puts it in the requested direction", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(Locator.attr("id", "editor")).toHaveAttribute("class", "ui-resizable ui-resizable-horizontal")
    }).pipe(Effect.scoped, Effect.runSync))
})
