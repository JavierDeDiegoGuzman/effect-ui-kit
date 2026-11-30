import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, expect, it } from "vitest"
import { Pagination, paginationRange } from "./Pagination.ts"

const Message = UiSchema.TaggedEnum({
  WentToPage: { page: Schema.Number },
  WentToLinkPage: { page: Schema.Number },
  WentToSinglePage: { page: Schema.Number }
})

const Harness = Html.component({
  name: "PaginationHarness",
  model: Schema.Struct({ page: Schema.Number, linkPage: Schema.Number, singlePage: Schema.Number }),
  message: Message
}).make({
  init: () => ({ page: 1, linkPage: 1, singlePage: 1 }),
  update: ($, message) =>
    Message.match(message, {
      WentToPage: ({ page }) => $.evolve({ page }),
      WentToLinkPage: ({ page }) => $.evolve({ linkPage: page }),
      WentToSinglePage: ({ page }) => $.evolve({ singlePage: page })
    }),
  view: (h, model) =>
    h.div(
      Pagination(h, {
        page: model.page,
        pageCount: 10,
        showFirstLast: true,
        onChange: (page) => Message.WentToPage({ page })
      }),
      h.p.attr("role", "status").attr("data-case", "main").children(`Page ${model.page} of 10`),
      Pagination(h, {
        label: "Links",
        page: model.linkPage,
        pageCount: 10,
        href: (page) => `#page-${page}`,
        onChange: (page) => Message.WentToLinkPage({ page })
      }),
      h.p.attr("role", "status").attr("data-case", "links").children(`Page ${model.linkPage} of 10`),
      Pagination(h, {
        label: "Single",
        page: model.singlePage,
        pageCount: 1,
        onChange: (page) => Message.WentToSinglePage({ page })
      }),
      h.p.attr("role", "status").attr("data-case", "single").children(`Page ${model.singlePage} of 1`)
    )
})

const nav = (name: string) => HtmlLocator.role("navigation", { name })
const inNav = (name: string, button: Locator.Locator) => Locator.inside(nav(name), button)
const button = (name: string, label: string) => inNav(name, HtmlLocator.role("button", { name: label }))
const link = (name: string, label: string) => inNav(name, HtmlLocator.role("link", { name: label }))
/** A link at an end has no href, so it has no link role: find it by its state. */
const disabledLink = (name: string) =>
  inNav(name, Locator.and(Locator.className("ui-pagination-control"), Locator.attr("aria-disabled", "true")))
const status = (name: string) => Locator.attr("data-case", name)
const main = "Pagination"

describe("paginationRange", () => {
  it("has nothing for no pages, and one page on its own", () => {
    expect(paginationRange(1, 0, 1, 1)).toEqual([])
    expect(paginationRange(1, 1, 1, 1)).toEqual([1])
    expect(paginationRange(5, 1, 1, 1)).toEqual([1])
  })

  it("shows every page while they fit", () => {
    expect(paginationRange(3, 5, 1, 1)).toEqual([1, 2, 3, 4, 5])
    expect(paginationRange(1, 3, 5, 5)).toEqual([1, 2, 3])
    expect(paginationRange(2, 2, 1, 1)).toEqual([1, 2])
  })

  it("keeps the current page in the middle, with an ellipsis for each gap", () => {
    expect(paginationRange(5, 10, 1, 1)).toEqual([1, "ellipsis", 4, 5, 6, "ellipsis", 10])
    expect(paginationRange(6, 10, 1, 1)).toEqual([1, "ellipsis", 5, 6, 7, "ellipsis", 10])
  })

  it("slides the window to each end", () => {
    expect(paginationRange(1, 10, 1, 1)).toEqual([1, 2, "ellipsis", 10])
    expect(paginationRange(2, 10, 1, 1)).toEqual([1, 2, 3, "ellipsis", 10])
    expect(paginationRange(9, 10, 1, 1)).toEqual([1, "ellipsis", 8, 9, 10])
    expect(paginationRange(10, 10, 1, 1)).toEqual([1, "ellipsis", 9, 10])
  })

  it("shows a page instead of an ellipsis that would hide only it", () => {
    expect(paginationRange(3, 10, 1, 1)).toEqual([1, 2, 3, 4, "ellipsis", 10])
    expect(paginationRange(4, 7, 1, 1)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(paginationRange(3, 5, 0, 1)).toEqual([1, 2, 3, 4, 5])
  })

  it("widens with siblings and boundaries", () => {
    expect(paginationRange(10, 20, 2, 1)).toEqual([1, "ellipsis", 8, 9, 10, 11, 12, "ellipsis", 20])
    expect(paginationRange(10, 20, 1, 2)).toEqual([1, 2, "ellipsis", 9, 10, 11, "ellipsis", 19, 20])
  })

  it("clamps a page out of the range", () => {
    expect(paginationRange(0, 10, 1, 1)).toEqual([1, 2, "ellipsis", 10])
    expect(paginationRange(99, 10, 1, 1)).toEqual([1, "ellipsis", 9, 10])
  })
})

describe("Pagination", () => {
  it("is a named navigation with a list of pages, the current one marked", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(nav(main)).toHaveAttribute("aria-label", "Pagination")
        .expect(Locator.inside(nav(main), Locator.tag("ul"))).toHaveCount(1)
        .expect(button(main, "Page 1")).toHaveAttributes({ "aria-current": "page" })
        .expect(button(main, "Page 2")).toHaveAttributes({ "aria-current": false })
        .expect(button(main, "Page 10")).toHaveAttributes({ "aria-current": false })
    }).pipe(Effect.scoped, Effect.runSync))

  it("keeps the steps focusable at the first page, where First and Previous are disabled", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(button(main, "First")).toHaveAttributes({ "aria-disabled": "true" })
        .expect(button(main, "First")).toBeDisabled(false)
        .expect(button(main, "Previous")).toHaveAttributes({ "aria-disabled": "true" })
        .expect(button(main, "Previous")).toBeDisabled(false)
        .expect(button(main, "Next")).toHaveAttributes({ "aria-disabled": false })
        .expect(button(main, "Last")).toHaveAttributes({ "aria-disabled": false })
    }).pipe(Effect.scoped, Effect.runSync))

  it("sends the page when a page or a step is pressed", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(status("main")).toHaveText("Page 1 of 10")
        .click(button(main, "Page 2"))
        .expect(status("main")).toHaveText("Page 2 of 10")
        .click(button(main, "Page 3"))
        .expect(status("main")).toHaveText("Page 3 of 10")
        .click(button(main, "Next"))
        .expect(status("main")).toHaveText("Page 4 of 10")
        .click(button(main, "Previous"))
        .expect(status("main")).toHaveText("Page 3 of 10")
        .click(button(main, "Last"))
        .expect(status("main")).toHaveText("Page 10 of 10")
        .expect(button(main, "Next")).toHaveAttributes({ "aria-disabled": "true" })
        .click(button(main, "First"))
        .expect(status("main")).toHaveText("Page 1 of 10")
        .expect(button(main, "Page 1")).toHaveAttributes({ "aria-current": "page" })
    }).pipe(Effect.scoped, Effect.runSync))

  it("does nothing on a step with nowhere to go", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(status("main")).toHaveText("Page 1 of 10")
        .click(button(main, "Previous"))
        .expectIgnored()
        .click(button(main, "First"))
        .expectIgnored()
        .expect(status("main")).toHaveText("Page 1 of 10")
        .click(button(main, "Last"))
        .expect(status("main")).toHaveText("Page 10 of 10")
        .click(button(main, "Next"))
        .expectIgnored()
        .expect(status("main")).toHaveText("Page 10 of 10")
    }).pipe(Effect.scoped, Effect.runSync))

  it("renders links with href when given one, and drops it at an end", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(link("Links", "Page 1")).toHaveAttributes({ href: "#page-1", "aria-current": "page" })
        .expect(link("Links", "Next")).toHaveAttributes({ "aria-disabled": false, href: "#page-2" })
        .expect(disabledLink("Links")).toHaveAttributes({ "aria-disabled": "true", href: false })
        .expect(disabledLink("Links")).toHaveText("Previous")
        .click(link("Links", "Page 2"))
        .expect(status("links")).toHaveText("Page 2 of 10")
        .expect(link("Links", "Page 3")).toHaveAttributes({ href: "#page-3", "aria-current": false })
        .click(link("Links", "Page 3"))
        .expect(status("links")).toHaveText("Page 3 of 10")
        .expect(link("Links", "Previous")).toHaveAttributes({ "aria-disabled": false, href: "#page-2" })
    }).pipe(Effect.scoped, Effect.runSync))

  it("has nothing to step to with a single page", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(button("Single", "Previous")).toHaveAttributes({ "aria-disabled": "true" })
        .expect(button("Single", "Next")).toHaveAttributes({ "aria-disabled": "true" })
        .click(button("Single", "Next"))
        .expectIgnored()
        .click(button("Single", "Previous"))
        .expectIgnored()
        .click(button("Single", "Page 1"))
        .expectIgnored()
        .expect(status("single")).toHaveText("Page 1 of 1")
    }).pipe(Effect.scoped, Effect.runSync))

  it("hides an ellipsis from screen readers", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(Locator.inside(nav(main), Locator.and(Locator.tag("li"), Locator.attr("aria-hidden", "true"))))
        .toHaveCount(1)
        .expect(Locator.inside(nav(main), Locator.text("…"))).toHaveCount(1)
        .expect(Locator.inside(nav(main), Locator.text("…"))).toHaveText("…")
    }).pipe(Effect.scoped, Effect.runSync))
})
