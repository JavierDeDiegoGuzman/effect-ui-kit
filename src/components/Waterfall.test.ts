import { HtmlCommand } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect } from "effect"
import { assert, describe, it } from "vitest"
import { timeline, visibleRows, Waterfall, WaterfallEvents, WaterfallRowRef, type WaterfallSpan } from "./Waterfall.ts"

const spans: ReadonlyArray<WaterfallSpan> = [
  {
    id: "document",
    label: "Document",
    start: 0,
    duration: 300,
    children: [
      { id: "styles", label: "styles.css", start: 40, duration: 80 },
      {
        id: "script",
        label: "app.js",
        start: 40,
        duration: 220,
        children: [{ id: "chunk", label: "chunk.js", start: 180, duration: 60 }]
      },
      { id: "fonts", label: "fonts.woff2", start: 130, duration: 70 }
    ]
  },
  { id: "hero", label: "hero.jpg", start: 150, duration: 270, status: "error" }
]

const props = {
  id: "trace",
  label: "Page load",
  spans,
  expanded: ["document"],
  selected: null
}

const row = (name: string) => HtmlLocator.role("row", { name })
const timing = (name: string) => HtmlLocator.role("gridcell", { name })

/** Ref commands hold a function, so they don't compare by value: read the focused ref's key. */
const focusOn = (id: string) => ({ pending }: { pending: ReadonlyArray<unknown> }) =>
  assert.deepStrictEqual(
    pending.map((p) => (p as { readonly command: { readonly args: { readonly ref: { readonly key: string } } } }).command.args.ref.key),
    [WaterfallRowRef.at(id).key]
  )

describe("visibleRows", () => {
  it("shows the top-level spans only while nothing is expanded", () => {
    assert.deepStrictEqual(visibleRows(spans, []).map((entry) => entry.span.id), ["document", "hero"])
  })

  it("flattens the open spans depth first, with level, position and set size", () => {
    const rows = visibleRows(spans, ["document", "script"])
    assert.deepStrictEqual(rows.map((entry) => entry.span.id), ["document", "styles", "script", "chunk", "fonts", "hero"])
    assert.deepStrictEqual(rows.map((entry) => entry.level), [1, 2, 2, 3, 2, 1])
    assert.deepStrictEqual(rows.map((entry) => entry.posinset), [1, 1, 2, 1, 3, 2])
    assert.deepStrictEqual(rows.map((entry) => entry.setsize), [2, 3, 3, 1, 3, 2])
  })
})

describe("timeline", () => {
  it("runs from 0 to the last moment any span reaches, even a closed one", () => {
    assert.strictEqual(timeline(spans).total, 420)
    assert.strictEqual(timeline([]).total, 0)
    assert.deepStrictEqual(timeline([]).ticks, [{ at: 0, label: "0 ms" }])
  })

  it("puts four or five round ticks on the axis", () => {
    const { ticks } = timeline(spans)
    assert.deepStrictEqual(ticks.map((tick) => tick.at), [0, 100, 200, 300, 400])
    assert.deepStrictEqual(ticks.map((tick) => tick.label), ["0 ms", "100 ms", "200 ms", "300 ms", "400 ms"])
    const thousand = timeline([{ id: "a", label: "a", start: 0, duration: 1000 }])
    assert.deepStrictEqual(thousand.ticks.map((tick) => tick.at), [0, 250, 500, 750, 1000])
    const short = timeline([{ id: "a", label: "a", start: 0, duration: 30 }])
    assert.deepStrictEqual(short.ticks.map((tick) => tick.at), [0, 10, 20, 30])
  })
})

describe("Waterfall", () => {
  it("is a named treegrid whose rows carry their place in the tree", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Waterfall, props)
      s.expect(HtmlLocator.role("treegrid", { name: "Page load" })).toHaveCount(1)
        .expect(HtmlLocator.role("treegrid", { name: "Page load" })).toHaveAttribute("id", "trace")
        .expect(row("Document")).toHaveAttribute("aria-level", "1")
        .expect(row("Document")).toHaveAttribute("aria-posinset", "1")
        .expect(row("Document")).toHaveAttribute("aria-setsize", "2")
        .expect(row("Document")).toHaveAttribute("aria-expanded", "true")
        .expect(row("Document")).toHaveAttribute("aria-selected", "false")
        .expect(row("Document")).toHaveAttribute("tabindex", "0")
        .expect(row("styles.css")).toHaveAttribute("aria-level", "2")
        .expect(row("styles.css")).toHaveAttribute("aria-posinset", "1")
        .expect(row("styles.css")).toHaveAttribute("aria-setsize", "3")
        .expect(row("styles.css")).toHaveAttribute("aria-expanded", false)
        .expect(row("styles.css")).toHaveAttribute("tabindex", "-1")
    }).pipe(Effect.scoped, Effect.runSync))

  it("shows only the top-level rows while a span is closed", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Waterfall, { ...props, expanded: [] })
      s.expect(row("styles.css")).toHaveCount(0)
        .expect(row("hero.jpg")).toHaveCount(1)
        .expect(row("Document")).toHaveAttribute("aria-expanded", "false")
    }).pipe(Effect.scoped, Effect.runSync))

  it("labels each timing cell with when its span starts and how long it lasts", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Waterfall, props)
      s.expect(timing("starts at 40 ms, lasts 80 ms")).toHaveCount(1)
        .expect(timing("starts at 0 ms, lasts 300 ms")).toHaveCount(1)
        .expect(Locator.attr("aria-label", "starts at 150 ms, lasts 270 ms")).toHaveCount(1)
    }).pipe(Effect.scoped, Effect.runSync))

  it("marks the selected span", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Waterfall, { ...props, selected: "fonts" })
      s.expect(row("fonts.woff2")).toHaveAttribute("aria-selected", "true")
        .expect(row("Document")).toHaveAttribute("aria-selected", "false")
    }).pipe(Effect.scoped, Effect.runSync))

  it("Down and Up move focus to the next and previous visible row", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Waterfall, props)
      s.keydown(row("Document"), "ArrowDown")
        .check(focusOn("styles"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(row("styles.css"), "ArrowUp")
        .check(focusOn("document"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("Home, End and PageDown move focus to the first, last and tenth row", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Waterfall, props)
      s.keydown(row("fonts.woff2"), "Home")
        .check(focusOn("document"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(row("Document"), "End")
        .check(focusOn("hero"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(row("Document"), "PageDown")
        .check(focusOn("hero"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(row("hero.jpg"), "PageDown")
        .check(focusOn("hero"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(row("hero.jpg"), "PageUp")
        .check(focusOn("document"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("Right opens a closed span, then moves into its first child", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Waterfall, { ...props, expanded: [] })
      s.keydown(row("Document"), "ArrowRight")
        .emitted(WaterfallEvents.Expanded({ value: ["document"] }))
        .expectNone()
      const open = yield* HtmlScene.make(Waterfall, props)
      open.keydown(row("Document"), "ArrowRight")
        .check(focusOn("styles"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("Right on a span without children does nothing", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Waterfall, props)
      s.keydown(row("styles.css"), "ArrowRight").expectNone()
    }).pipe(Effect.scoped, Effect.runSync))

  it("Left closes an open span, and moves a closed one to its parent", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Waterfall, { ...props, expanded: ["document", "script"] })
      s.keydown(row("Document"), "ArrowLeft")
        .emitted(WaterfallEvents.Expanded({ value: ["script"] }))
        .expectNone()
        .keydown(row("chunk.js"), "ArrowLeft")
        .check(focusOn("script"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(row("app.js"), "ArrowLeft")
        .emitted(WaterfallEvents.Expanded({ value: ["document"] }))
        .expectNone()
      const closed = yield* HtmlScene.make(Waterfall, { ...props, expanded: ["document"] })
      closed.keydown(row("app.js"), "ArrowLeft")
        .check(focusOn("document"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("Enter and Space select the focused row", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Waterfall, props)
      s.keydown(row("fonts.woff2"), "Enter").emitted(WaterfallEvents.Selected({ id: "fonts" }))
        .keydown(row("styles.css"), " ").emitted(WaterfallEvents.Selected({ id: "styles" }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("typing a letter moves focus to the next row starting with it, wrapping around", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Waterfall, props)
      s.keydown(row("Document"), "s")
        .check(focusOn("styles"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(row("styles.css"), "h")
        .check(focusOn("hero"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(row("hero.jpg"), "d")
        .check(focusOn("document"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("a click on a row selects it and focuses it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Waterfall, props)
      s.click(row("fonts.woff2"))
        .emitted(WaterfallEvents.Selected({ id: "fonts" }))
        .check(focusOn("fonts"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("a click on an already selected row focuses it without selecting again", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Waterfall, { ...props, selected: "fonts" })
      s.click(row("fonts.woff2"))
        .check(focusOn("fonts"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("a click on the chevron opens the span without selecting it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Waterfall, { ...props, expanded: [] })
      s.click(Locator.attr("class", "ui-waterfall-chevron"))
        .emitted(WaterfallEvents.Expanded({ value: ["document"] }))
        .expectNone()
    }).pipe(Effect.scoped, Effect.runSync))

  it("leaves Tab, Escape, modified keys and the arrows when a command key is down to the page", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Waterfall, props)
      s.keydown(row("Document"), "Escape").expectIgnored()
        .keydown(row("Document"), "Tab").expectIgnored()
        .keydown(row("Document"), "ArrowDown", { ctrl: true }).expectIgnored()
        .keydown(row("Document"), "a", { meta: true }).expectIgnored()
        .keydown(row("Document"), "ArrowDown", { alt: true }).expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))
})
