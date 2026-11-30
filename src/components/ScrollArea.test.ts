import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { ScrollArea } from "./ScrollArea.ts"

const Harness = Html.component({
  name: "ScrollAreaHarness",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div(
      ScrollArea(h, {
        label: "Rows",
        children: [
          h.ul.class("rows").children(
            Array.from({ length: 40 }, (_, index) => h.li.children(`Row ${index + 1}`))
          )
        ]
      }),
      ScrollArea(h, {
        label: "Summary",
        focusable: false,
        maxHeight: "120px",
        maxWidth: "320px",
        children: [h.p.children("Nothing to scroll")]
      })
    )
})

describe("ScrollArea", () => {
  it("is a region named by its label, with its content inside", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("region", { name: "Rows" }))
        .toHaveAttributes({ "aria-label": "Rows", "class": /ui-scroll-area-vertical/ })
        .expect(Locator.text("Row 40")).toHaveText("Row 40")
    }).pipe(Effect.scoped, Effect.runSync))

  it("is a tab stop by default, so a region with nothing focusable can be scrolled by keyboard", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("region", { name: "Rows" })).toHaveAttribute("tabindex", "0")
    }).pipe(Effect.scoped, Effect.runSync))

  it("leaves the tab order when focusable is false", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("region", { name: "Summary" }))
        .toHaveAttributes({ "tabindex": "-1", "style": "max-height:120px;max-width:320px" })
    }).pipe(Effect.scoped, Effect.runSync))
})
