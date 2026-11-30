import { HtmlCommand } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect } from "effect"
import { assert, describe, it } from "vitest"
import { Timeline, TimelineEventRef, type TimelineProps } from "./Timeline.ts"

const order: TimelineProps = {
  id: "order",
  label: "Order status",
  events: [
    { id: "placed", title: "Order placed", time: "2026-11-01", timeLabel: "1 Nov", status: "done" },
    {
      id: "packed",
      title: "Packed",
      time: "2026-11-02",
      timeLabel: "2 Nov",
      description: "Your items left the shelf.",
      status: "done"
    },
    {
      id: "shipped",
      title: "Shipped",
      time: "2026-11-03",
      timeLabel: "3 Nov, 10:15",
      description: "On its way with the carrier.",
      status: "current",
      href: "#track",
      linkLabel: "Track package"
    },
    {
      id: "delivered",
      title: "Delivered",
      time: "2026-11-05",
      timeLabel: "5 Nov",
      description: "Expected by Thursday.",
      status: "upcoming"
    }
  ]
}

const roadmap: TimelineProps = {
  id: "roadmap",
  label: "Roadmap",
  orientation: "horizontal",
  events: [
    { id: "design", title: "Design review", time: "2026-03", timeLabel: "March", status: "done" },
    { id: "beta", title: "Beta", time: "2026-06", timeLabel: "June", status: "done" },
    { id: "launch", title: "Launch", time: "2026-09", timeLabel: "September", status: "current" }
  ]
}

const item = (name: string) => HtmlLocator.role("listitem", { name })

const focusOn = (id: string) => ({ pending }: { pending: ReadonlyArray<unknown> }) =>
  assert.deepStrictEqual(
    pending.map((p) =>
      (p as { readonly command: { readonly args: { readonly ref: { readonly key: string } } } }).command.args.ref.key
    ),
    [TimelineEventRef.at(id).key]
  )

describe("Timeline", () => {
  it("is a named list; the current event is aria-current and the only tab stop", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Timeline, order)
      s.expect(HtmlLocator.role("list", { name: "Order status" })).toHaveCount(1)
        .expect(item("Shipped")).toHaveAttribute("aria-current", "step")
        .expect(item("Shipped")).toHaveAttribute("tabindex", "0")
        .expect(item("Order placed")).toHaveAttribute("aria-current", false)
        .expect(item("Order placed")).toHaveAttribute("tabindex", "-1")
        .expect(item("Delivered")).toHaveAttribute("tabindex", "-1")
    }).pipe(Effect.scoped, Effect.runSync))

  it("names each event by its title and describes it by its time and description", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Timeline, order)
      s.expect(Locator.attr("datetime", "2026-11-03")).toHaveText("3 Nov, 10:15")
        .expect(item("Shipped")).toHaveAttribute(
          "aria-describedby",
          "order-shipped-time order-shipped-description"
        )
        .expect(item("Order placed")).toHaveAttribute("aria-describedby", "order-placed-time")
        .expect(Locator.attr("id", "order-placed-description")).toBeAbsent()
        .expect(HtmlLocator.role("link", { name: "Track package" })).toHaveAttribute("href", "#track")
    }).pipe(Effect.scoped, Effect.runSync))

  it("moves the tab stop to the event focused last", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Timeline, order)
      s.focus(item("Delivered"))
        .expect(item("Delivered")).toHaveAttribute("tabindex", "0")
        .expect(item("Shipped")).toHaveAttribute("tabindex", "-1")
    }).pipe(Effect.scoped, Effect.runSync))

  it("ArrowDown and ArrowUp move focus and stop at the ends", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Timeline, order)
      s.keydown(item("Shipped"), "ArrowDown")
        .check(focusOn("delivered"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Delivered"), "ArrowDown").expectHandled()
        .keydown(item("Delivered"), "ArrowUp")
        .check(focusOn("shipped"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Order placed"), "ArrowUp").expectHandled()
    }).pipe(Effect.scoped, Effect.runSync))

  it("Home and End jump to the first and last events", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Timeline, order)
      s.keydown(item("Shipped"), "Home")
        .check(focusOn("placed"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Order placed"), "End")
        .check(focusOn("delivered"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("leaves the horizontal arrows and other keys alone in a vertical timeline", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Timeline, order)
      s.keydown(item("Shipped"), "ArrowRight").expectIgnored()
        .keydown(item("Shipped"), "ArrowLeft").expectIgnored()
        .keydown(item("Shipped"), "a").expectIgnored()
        .keydown(item("Shipped"), "ArrowDown", { shift: true }).expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("keys pressed on a link inside an event stay with the link", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Timeline, order)
      s.keydown(HtmlLocator.role("link", { name: "Track package" }), "ArrowDown").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("a horizontal timeline moves with ArrowRight and ArrowLeft and stops at the ends", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Timeline, roadmap)
      s.keydown(item("Design review"), "ArrowRight")
        .check(focusOn("beta"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Beta"), "ArrowRight")
        .check(focusOn("launch"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Launch"), "ArrowRight").expectHandled()
        .keydown(item("Beta"), "ArrowLeft")
        .check(focusOn("design"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Launch"), "ArrowDown").expectIgnored()
        .keydown(item("Launch"), "Home")
        .check(focusOn("design"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))
})
