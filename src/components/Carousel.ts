/**
 * Carousel: a row of slides that pages sideways, one page at a time.
 *
 * Native first: the viewport is a real horizontal scroller with CSS scroll
 * snap (`overflow-x: auto`, `scroll-snap-type: x mandatory`), so a swipe, a
 * trackpad, a wheel and the scrollbar page the slides with no script, and
 * the slides stay reachable when the script hasn't run. Previous, Next and
 * the indicators scroll the viewport with `HtmlCommand.scrollIntoView`, and
 * the arrow keys page it while it has focus. Auto-rotation is out of scope:
 * nothing moves on its own, so the viewport is always a polite live region.
 *
 * - State: the component owns the page (`index`, from 0) and reports each
 *   change as `Changed({ index })`. The Model holds the page a smooth scroll
 *   is heading to (`pending`), so a jump past several pages doesn't report
 *   the ones it flies over.
 * - Scrolling: a `scroll` event carries only the viewport's offsets, so the
 *   page width comes from a mount that measures the track and follows it
 *   with a `ResizeObserver` (window resizes, the 480px breakpoint, a new
 *   `perView`). The page is `round(scrollLeft / pageWidth)`.
 * - Keys: ArrowLeft and ArrowRight page back and forward, Home and End go to
 *   the ends. Other keys are left to the browser, so the viewport still
 *   scrolls natively with ArrowUp, ArrowDown and Page Up/Down.
 * - Loop: Next on the last page scrolls back to the first and Previous on the
 *   first goes to the last. The slides don't clone or reorder themselves, so
 *   the wrap is a plain scroll the whole way; a native wrap that keeps slides
 *   on both sides is out of scope.
 * - ARIA: the WAI-ARIA carousel pattern. A `region` described as a carousel
 *   and named by `label`, a polite live viewport, slides as `group`s
 *   described as slides and named by position ("2 of 5"), Previous and Next
 *   buttons that `aria-controls` the viewport, and indicators with
 *   `aria-current`. Previous and Next are `disabled` at their end unless
 *   `loop`.
 * - Sizing: `perView` slides fill the viewport. More than one becomes one
 *   under 480px wide, which the stylesheet does on the slides' basis, so the
 *   measured page width follows it.
 *
 * ```ts
 * Carousel(h, {
 *   key: "featured",
 *   props: { id: "featured", label: "Featured", slides, perView: 2 },
 *   onEmit: { Changed: ({ index }) => Message.ChangedFeatured({ index }) }
 * })
 * ```
 */
import { Component, Mount, UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Effect, Queue, Schema, Stream } from "effect"

export const CarouselSlide = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  /** A second line under the title. */
  description: Schema.optional(Schema.String)
})
export type CarouselSlide = typeof CarouselSlide.Type

export const CarouselProps = Schema.Struct({
  /** Prefix for the viewport's id. Unique on the page. */
  id: Schema.String,
  /** Names the carousel region for screen readers. */
  label: Schema.String,
  slides: Schema.Array(CarouselSlide),
  /** How many slides fill the viewport. Defaults to 1, and is 1 under 480px wide. */
  perView: Schema.optional(Schema.Number),
  /** Next on the last page goes to the first, and Previous on the first to the last. */
  loop: Schema.optional(Schema.Boolean)
})
export type CarouselProps = typeof CarouselProps.Type

const CarouselModel = Schema.Struct({
  /** The page shown, from 0. */
  index: Schema.Number,
  /** The page a smooth scroll is heading to, so its way there isn't reported. */
  pending: Schema.NullOr(Schema.Number),
  /** The viewport's width, measured in the browser. 0 until then. */
  viewportWidth: Schema.Number,
  /** One slide's width, which is how far a page scrolls. 0 until the browser measured it. */
  slideWidth: Schema.Number
})
type CarouselModel = typeof CarouselModel.Type

export const CarouselMessage = UiSchema.TaggedEnum({
  ClickedPrevious: {},
  ClickedNext: {},
  ClickedIndicator: { index: Schema.Number },
  PressedKey: { key: Schema.String },
  Scrolled: { index: Schema.Number },
  CompletedMeasureCarousel: { viewportWidth: Schema.Number, slideWidth: Schema.Number }
})

export const CarouselEvents = UiSchema.TaggedEnum({
  Changed: { index: Schema.Number }
})

/** The slides, one per id: `CarouselSlideRef.at(slide.id)`. */
export const CarouselSlideRef = Html.ref("Carousel.slide", "div")

/** The id of the scrolling viewport, for `aria-controls`. */
export const carouselViewportId = (carouselId: string) => `${carouselId}-viewport`

const silent = () => Component.noop

/**
 * Measures the viewport and a slide, and measures again whenever either
 * resizes: a slide's width is how far a page scrolls, and the viewport
 * divided by it is how many slides show, which the update uses to read the
 * page from the viewport's `scrollLeft`.
 */
export const MeasureCarousel = Mount.makeStream(
  "MeasureCarousel",
  {},
  (node: HTMLElement) =>
    Stream.callback<{ readonly viewportWidth: number; readonly slideWidth: number }>((queue) => {
      const measure = () => {
        const slide = node.querySelector(".ui-carousel-slide")
        Queue.offerUnsafe(queue, {
          viewportWidth: node.clientWidth,
          slideWidth: slide === null ? 0 : slide.getBoundingClientRect().width
        })
      }
      return Effect.acquireRelease(
        Effect.sync(() => {
          measure()
          const observer = new ResizeObserver(measure)
          observer.observe(node)
          // The slides take their width from the viewport, but a `perView`
          // change resizes them without resizing the viewport.
          const slide = node.querySelector(".ui-carousel-slide")
          if (slide !== null) observer.observe(slide)
          return observer
        }),
        (observer) => Effect.sync(() => observer.disconnect())
      )
    })
)

interface Layout {
  /** The distance one page scrolls, in px. 0 until the browser measured it. */
  readonly pageWidth: number
  /** How many pages there are: the slides less the ones past the first page. */
  readonly pages: number
}

const layout = (props: CarouselProps, model: CarouselModel): Layout => {
  const count = props.slides.length
  const perViewProp = Math.max(1, Math.round(props.perView ?? 1))
  const pageWidth = model.slideWidth
  // What the layout does, which the 480px breakpoint can take to 1.
  const perView = pageWidth > 0 && model.viewportWidth > 0
    ? Math.max(1, Math.round(model.viewportWidth / pageWidth))
    : Math.min(perViewProp, Math.max(1, count))
  return { pageWidth, pages: Math.max(1, count - perView + 1) }
}

const clampPage = (index: number, pages: number) => Math.min(Math.max(index, 0), pages - 1)
const wrapPage = (index: number, pages: number) => ((index % pages) + pages) % pages

/** The page the viewport's `scrollLeft` is on, or null before the browser measured the layout. */
const pageAt = (left: number, props: CarouselProps, model: CarouselModel): number | null => {
  const { pageWidth, pages } = layout(props, model)
  return pageWidth > 0 ? clampPage(Math.round(left / pageWidth), pages) : null
}

const isNavKey = (key: string) => key === "ArrowRight" || key === "ArrowLeft" || key === "Home" || key === "End"

const chevron = <Msg>(h: Html.H<Msg>, direction: "start" | "end") =>
  h.svg
    .class("ui-carousel-icon")
    .attr("viewBox", "0 0 16 16")
    .attr("aria-hidden", "true")
    .attr("fill", "none")
    .attr("stroke", "currentColor")
    .attr("stroke-width", "1.5")
    .attr("stroke-linecap", "round")
    .attr("stroke-linejoin", "round")
    .children(h.path.attr("d", direction === "start" ? "M10 4L6 8l4 4" : "M6 4l4 4-4 4"))

export const Carousel = Html.component({
  name: "Carousel",
  props: CarouselProps,
  model: CarouselModel,
  message: CarouselMessage,
  events: CarouselEvents,
  restore: false
}).make({
  init: () => ({ index: 0, pending: null, viewportWidth: 0, slideWidth: 0 }),
  update: ($, message) => {
    const go = (target: number) => {
      const { pages } = layout($.props, $.model)
      const index = $.props.loop === true ? wrapPage(target, pages) : clampPage(target, pages)
      if (index === $.model.index) return $.model
      const slide = $.props.slides[index]
      const step = $.evolve({ index, pending: index }).emit(CarouselEvents.Changed({ index }))
      return slide === undefined
        ? step
        : step.run(
          HtmlCommand.scrollIntoView(CarouselSlideRef.at(slide.id), silent, { block: "nearest", inline: "start" })
        )
    }

    return CarouselMessage.match(message, {
      ClickedPrevious: () => go($.model.index - 1),
      ClickedNext: () => go($.model.index + 1),
      ClickedIndicator: ({ index }) => go(index),
      PressedKey: ({ key }) => {
        switch (key) {
          case "ArrowRight":
            return go($.model.index + 1)
          case "ArrowLeft":
            return go($.model.index - 1)
          case "Home":
            return go(0)
          case "End":
            return go(layout($.props, $.model).pages - 1)
          default:
            return $.model
        }
      },
      // The page follows the viewport: a swipe, a wheel or the scrollbar.
      Scrolled: ({ index }) => {
        const next = clampPage(index, layout($.props, $.model).pages)
        const step = $.evolve({ index: next, pending: null })
        return next === $.model.index ? step : step.emit(CarouselEvents.Changed({ index: next }))
      },
      CompletedMeasureCarousel: ({ viewportWidth, slideWidth }) =>
        $.evolve({ viewportWidth, slideWidth, pending: null })
    })
  },
  view: (h, model) => {
    const props = h.props
    const perView = Math.max(1, Math.round(props.perView ?? 1))
    const loop = props.loop === true
    const { pages } = layout(props, model)
    const current = clampPage(model.index, pages)
    const viewportId = carouselViewportId(props.id)
    return h.section
      .class("ui-carousel")
      .attr("aria-roledescription", "carousel")
      .attr("aria-label", props.label)
      .style({ "--ui-carousel-per-view": String(perView) })
      .children(
        h.div
          .class("ui-carousel-viewport")
          .attr("id", viewportId)
          .attr("tabindex", "0")
          .attr("aria-live", "polite")
          .on("scroll", ({ left }) => {
            const index = pageAt(left, props, model)
            if (index === null) return undefined
            // A smooth scroll reports the pages it flies over: keep the one it heads to.
            const landed = model.pending === null ? index !== model.index : index === model.pending
            return landed ? CarouselMessage.Scrolled({ index }) : undefined
          })
          .on(
            "keydown",
            ({ key }) => isNavKey(key) ? CarouselMessage.PressedKey({ key }) : undefined,
            { preventDefault: true }
          )
          .onMount(
            MeasureCarousel({}).pipe(
              Mount.map((geometry) => CarouselMessage.CompletedMeasureCarousel(geometry))
            )
          )
          .children(
            h.div.class("ui-carousel-track").children(
              props.slides.map((slide, index) =>
                h.div
                  .ref(CarouselSlideRef.at(slide.id))
                  .key(slide.id)
                  .class("ui-carousel-slide")
                  .attr("role", "group")
                  .attr("aria-roledescription", "slide")
                  .attr("aria-label", `${index + 1} of ${props.slides.length}`)
                  .children(
                    h.div.class("ui-carousel-card").children(
                      h.p.class("ui-carousel-title").children(slide.title),
                      slide.description !== undefined &&
                        h.p.class("ui-carousel-description").children(slide.description)
                    )
                  )
              )
            )
          ),
        h.div.class("ui-carousel-controls").children(
          h.button
            .class("ui-carousel-button")
            .attr("type", "button")
            .attr("aria-label", "Previous slide")
            .attr("aria-controls", viewportId)
            .disabled(!loop && current <= 0)
            .on("click", CarouselMessage.ClickedPrevious())
            .children(chevron(h, "start")),
          h.div
            .class("ui-carousel-indicators")
            .children(
              Array.from({ length: pages }, (_, index) =>
                h.button
                  .key(String(index))
                  .class("ui-carousel-indicator")
                  .attr("type", "button")
                  .attr("aria-label", `Go to slide ${index + 1}`)
                  .attr("aria-current", index === current ? "true" : undefined)
                  .on("click", CarouselMessage.ClickedIndicator({ index }))
              )
            ),
          h.button
            .class("ui-carousel-button")
            .attr("type", "button")
            .attr("aria-label", "Next slide")
            .attr("aria-controls", viewportId)
            .disabled(!loop && current >= pages - 1)
            .on("click", CarouselMessage.ClickedNext())
            .children(chevron(h, "end"))
        )
      )
  }
})
