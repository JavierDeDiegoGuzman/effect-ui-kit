import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Button } from "./Button.ts"
import { HoverCard } from "./HoverCard.ts"

const Message = UiSchema.TaggedEnum({
  RequestedCard: { open: Schema.Boolean },
  Followed: { name: Schema.String }
})

const Harness = Html.component({
  name: "HoverCardHarness",
  model: Schema.Struct({ open: Schema.Boolean, followed: Schema.Array(Schema.String) }),
  message: Message
}).make({
  init: () => ({ open: false, followed: [] }),
  update: ($, message) =>
    Message.match(message, {
      RequestedCard: ({ open }) => $.evolve({ open }),
      Followed: ({ name }) => $.evolve({ followed: (names) => [...names, name] })
    }),
  view: (h, model) =>
    h.div(
      HoverCard(h, {
        id: "card",
        href: "#ada",
        label: "@ada",
        open: model.open,
        onOpenChange: (open) => Message.RequestedCard({ open }),
        children: [
          h.p.children("Ada Lovelace"),
          h.p.children("Mathematician and first programmer."),
          Button(h, { label: "Follow", onClick: Message.Followed({ name: "Ada Lovelace" }) })
        ]
      }),
      h.p.attr("role", "status").children(
        `${model.open ? "open" : "closed"} ${model.followed.join(", ")}`
      )
    )
})

const link = HtmlLocator.role("link", { name: "@ada" })
const card = Locator.attr("id", "card")
const root = Locator.className("ui-hovercard-root")
const status = HtmlLocator.role("status")
const hover = (pointerType: "mouse" | "touch") => ({ pointerType })

describe("HoverCard", () => {
  it("is a plain link, described by a non-modal card while it is open", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(link).toHaveAttribute("href", "#ada")
        .expect(link).toHaveAttribute("aria-describedby", false)
        .expect(card).toHaveAttribute("popover", "manual")
        .expect(card).toHaveText(/Ada Lovelace.*first programmer.*Follow/)
        .fire(root, "pointerenter", hover("mouse"))
        .expect(link).toHaveAttribute("aria-describedby", "card")
        .expect(status).toHaveText("open")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a pointer rests on the root to open it, and leaving closes it, once each", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(status).toHaveText("closed")
        .fire(root, "pointerenter", hover("mouse"))
        .expect(status).toHaveText("open")
        .fire(root, "pointerenter", hover("mouse")).expectIgnored()
        .fire(root, "pointerleave", hover("mouse"))
        .expect(status).toHaveText("closed")
        .fire(root, "pointerleave", hover("mouse")).expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("keyboard focus on the link opens it, a click's focus doesn't", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.fire(link, "focus", { focusVisible: false }).expectIgnored()
        .expect(status).toHaveText("closed")
        .focus(link)
        .expect(status).toHaveText("open")
    }).pipe(Effect.scoped, Effect.runSync))

  it("focus moving from the link into the card keeps it open, focus leaving the root closes it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.focus(link)
        .expect(status).toHaveText("open")
        .fire(root, "focusout", { within: true, disabled: false }).expectIgnored()
        .expect(status).toHaveText("open")
        .fire(root, "focusout", { within: false, disabled: false })
        .expect(status).toHaveText("closed")
        .fire(root, "focusout", { within: false, disabled: false }).expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("Escape closes it while open and is ignored while closed", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.fire(link, "keydown", { key: "Escape" }).expectIgnored()
        .focus(link)
        .fire(link, "keydown", { key: "a" }).expectIgnored()
        .fire(link, "keydown", { key: "Escape" })
        .expect(status).toHaveText("closed")
    }).pipe(Effect.scoped, Effect.runSync))

  it("the card's own controls send their messages without closing it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.focus(link)
        .click(HtmlLocator.role("button", { name: "Follow" }))
        .expect(status).toHaveText("open Ada Lovelace")
    }).pipe(Effect.scoped, Effect.runSync))
})
