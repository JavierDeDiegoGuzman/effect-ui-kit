import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Avatar, AvatarGroup } from "./Avatar.ts"

const Message = UiSchema.TaggedEnum({ ImageFailed: {} })

const Harness = Html.component({
  name: "AvatarHarness",
  model: Schema.Struct({ failed: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ failed: false }),
  update: ($) => $.evolve({ failed: true }),
  view: (h, model) =>
    h.div(
      Avatar(h, {
        name: "Ada Lovelace",
        src: "ada.png",
        status: "online",
        onError: Message.ImageFailed()
      }),
      Avatar(h, { name: "Grace Hopper", size: "sm" }),
      Avatar(h, {
        name: "Katherine Johnson",
        src: "katherine.png",
        failed: model.failed,
        onError: Message.ImageFailed()
      }),
      AvatarGroup(h, {
        label: "Core team",
        max: 4,
        size: "lg",
        avatars: [
          { name: "Mary Jackson" },
          { name: "Dorothy Vaughan" },
          { name: "Annie Easley" },
          { name: "Margaret Hamilton" },
          { name: "Hedy Lamarr" },
          { name: "Joan Clarke" }
        ]
      }),
      h.p.attr("role", "note").children(model.failed ? "failed" : "ok")
    )
})

describe("Avatar", () => {
  it("is an image named by the person and their status", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("img", { name: "Ada Lovelace, online" })).toHaveText("AL")
        .expect(HtmlLocator.role("img", { name: "Grace Hopper" })).toHaveText("GH")
    }).pipe(Effect.scoped, Effect.runSync))

  it("shows the initials of the first and last words when there is no picture", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("img", { name: "Grace Hopper" })).toHaveText("GH")
        .expect(Locator.attr("src", "ada.png")).toHaveCount(1)
        .expect(Locator.attr("src", "katherine.png")).toHaveCount(1)
    }).pipe(Effect.scoped, Effect.runSync))

  it("sends onError when the picture fails, and then shows the initials", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("note")).toHaveText("ok")
        .fire(Locator.attr("src", "katherine.png"), "error", {})
        .expect(HtmlLocator.role("note")).toHaveText("failed")
        .expect(Locator.attr("src", "katherine.png")).toBeAbsent()
        .expect(HtmlLocator.role("img", { name: "Katherine Johnson" })).toHaveText("KJ")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a group is named by its label, overlaps its avatars and counts the rest", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("group", { name: "Core team" })).toHaveCount(1)
        .expect(HtmlLocator.role("img", { name: "3 more" })).toHaveText("+3")
        .expect(HtmlLocator.role("img")).toHaveCount(7)
    }).pipe(Effect.scoped, Effect.runSync))
})
