import { HtmlCommand } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect } from "effect"
import { assert, describe, it } from "vitest"
import {
  Carousel,
  type CarouselProps,
  CarouselEvents,
  CarouselSlideRef,
  carouselViewportId,
  MeasureCarousel
} from "./Carousel.ts"

const slides = [
  { id: "one", title: "One", description: "The first slide." },
  { id: "two", title: "Two" },
  { id: "three", title: "Three" },
  { id: "four", title: "Four" },
  { id: "five", title: "Five" }
]

const props: CarouselProps = { id: "c", label: "Featured", slides }
const looping: CarouselProps = { ...props, loop: true }

const viewport = Locator.attr("id", carouselViewportId("c"))
const next = HtmlLocator.role("button", { name: "Next slide" })
const previous = HtmlLocator.role("button", { name: "Previous slide" })
const indicator = (page: number) => HtmlLocator.role("button", { name: `Go to slide ${page}` })

/** A fresh scene with the measuring mount acknowledged, so its work isn't in flight. */
const scene = (given: CarouselProps) =>
  Effect.gen(function*() {
    const s = yield* HtmlScene.make(Carousel, given)
    return s.expectMount(MeasureCarousel({}))
  })

describe("Carousel", () => {
  it("is a named carousel with a focusable live viewport, and slides named by position", () =>
    Effect.gen(function*() {
      const s = yield* scene(props)
      s.expect(HtmlLocator.role("region", { name: "Featured" })).toHaveAttribute("aria-roledescription", "carousel")
        .expect(viewport).toHaveAttribute("tabindex", "0")
        .expect(viewport).toHaveAttribute("aria-live", "polite")
        .expect(HtmlLocator.role("group", { name: "1 of 5" })).toHaveAttribute("aria-roledescription", "slide")
        .expect(HtmlLocator.role("group", { name: "2 of 5" })).toHaveText("Two")
        .expect(HtmlLocator.role("group")).toHaveCount(5)
        .expect(indicator(1)).toHaveAttribute("aria-current", "true")
        .expect(indicator(2)).toHaveAttribute("aria-current", false)
        .expect(next).toHaveAttribute("aria-controls", carouselViewportId("c"))
    }).pipe(Effect.scoped, Effect.runSync))

  it("clicking Next reports the page and scrolls the second slide into view", () =>
    Effect.gen(function*() {
      const s = yield* scene(props)
      s.click(next)
        .emitted(CarouselEvents.Changed({ index: 1 }))
        // Refs hold a function, so they don't compare by value: read the scrolled ref's key.
        .check(({ pending }) =>
          assert.deepStrictEqual(
            pending.map((p) => (p.command.args as { readonly ref: { readonly key: string } }).ref.key),
            [CarouselSlideRef.at("two").key]
          )
        )
        .resolve(HtmlCommand.ScrollIntoView, { found: true })
        .expect(indicator(2)).toHaveAttribute("aria-current", "true")
        .expect(HtmlLocator.role("group", { name: "2 of 5" })).toExist()
    }).pipe(Effect.scoped, Effect.runSync))

  it("Previous is disabled on the first page and Next on the last", () =>
    Effect.gen(function*() {
      const s = yield* scene(props)
      s.expect(previous).toBeDisabled()
        .expect(next).toBeDisabled(false)
        .keydown(viewport, "End")
        .emitted(CarouselEvents.Changed({ index: 4 }))
        .resolve(HtmlCommand.ScrollIntoView, { found: true })
        .expect(next).toBeDisabled()
        .expect(previous).toBeDisabled(false)
        .expect(indicator(5)).toHaveAttribute("aria-current", "true")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a scroll event moves the page and the indicators", () =>
    Effect.gen(function*() {
      const s = yield* scene(props)
      // 5 slides over a 3000px track: a page is 600px.
      s.mounted(MeasureCarousel, { viewportWidth: 600, slideWidth: 600 })
        .fire(viewport, "scroll", { top: 0, left: 600 })
        .emitted(CarouselEvents.Changed({ index: 1 }))
        .expect(indicator(2)).toHaveAttribute("aria-current", "true")
        .expect(indicator(1)).toHaveAttribute("aria-current", false)
        .fire(viewport, "scroll", { top: 0, left: 2400 })
        .emitted(CarouselEvents.Changed({ index: 4 }))
        .expect(indicator(5)).toHaveAttribute("aria-current", "true")
        // A scroll that lands on the page it is on changes nothing.
        .fire(viewport, "scroll", { top: 0, left: 2390 }).expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("the arrow keys page it, and Home and End go to the ends", () =>
    Effect.gen(function*() {
      const s = yield* scene(props)
      s.keydown(viewport, "ArrowRight")
        .emitted(CarouselEvents.Changed({ index: 1 }))
        .resolve(HtmlCommand.ScrollIntoView, { found: true })
        .keydown(viewport, "ArrowLeft")
        .emitted(CarouselEvents.Changed({ index: 0 }))
        .resolve(HtmlCommand.ScrollIntoView, { found: true })
        .keydown(viewport, "End")
        .emitted(CarouselEvents.Changed({ index: 4 }))
        .resolve(HtmlCommand.ScrollIntoView, { found: true })
        .keydown(viewport, "Home")
        .emitted(CarouselEvents.Changed({ index: 0 }))
        .resolve(HtmlCommand.ScrollIntoView, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("an indicator goes to its page", () =>
    Effect.gen(function*() {
      const s = yield* scene(props)
      s.click(indicator(3))
        .emitted(CarouselEvents.Changed({ index: 2 }))
        .resolve(HtmlCommand.ScrollIntoView, { found: true })
        .expect(indicator(3)).toHaveAttribute("aria-current", "true")
    }).pipe(Effect.scoped, Effect.runSync))

  it("with loop, Next on the last page wraps to the first and Previous back", () =>
    Effect.gen(function*() {
      const s = yield* scene(looping)
      s.expect(previous).toBeDisabled(false)
        .expect(next).toBeDisabled(false)
        .keydown(viewport, "End")
        .emitted(CarouselEvents.Changed({ index: 4 }))
        .resolve(HtmlCommand.ScrollIntoView, { found: true })
        .expect(next).toBeDisabled(false)
        .click(next)
        .emitted(CarouselEvents.Changed({ index: 0 }))
        .check(({ pending }) =>
          assert.deepStrictEqual(
            pending.map((p) => (p.command.args as { readonly ref: { readonly key: string } }).ref.key),
            [CarouselSlideRef.at("one").key]
          )
        )
        .resolve(HtmlCommand.ScrollIntoView, { found: true })
        .click(previous)
        .emitted(CarouselEvents.Changed({ index: 4 }))
        .resolve(HtmlCommand.ScrollIntoView, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("perView 2 pages two slides at a time", () =>
    Effect.gen(function*() {
      const s = yield* scene({ ...props, perView: 2 })
      // Five slides, two to a view: four pages, the last one showing slides 4 and 5.
      s.expect(indicator(1)).toExist()
        .expect(indicator(4)).toExist()
        .expect(indicator(5)).toBeAbsent()
        .keydown(viewport, "End")
        .emitted(CarouselEvents.Changed({ index: 3 }))
        .check(({ pending }) =>
          assert.deepStrictEqual(
            pending.map((p) => (p.command.args as { readonly ref: { readonly key: string } }).ref.key),
            [CarouselSlideRef.at("four").key]
          )
        )
        .resolve(HtmlCommand.ScrollIntoView, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("other keys are left to the viewport", () =>
    Effect.gen(function*() {
      const s = yield* scene(props)
      s.keydown(viewport, "a").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))
})
