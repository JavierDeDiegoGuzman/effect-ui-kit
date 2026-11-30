import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Toggle } from "./Toggle.ts"

const Message = UiSchema.TaggedEnum({
  ToggledPin: { pressed: Schema.Boolean },
  ToggledBold: { pressed: Schema.Boolean }
})

const Harness = Html.component({
  name: "ToggleHarness",
  model: Schema.Struct({ pinned: Schema.Boolean, bold: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ pinned: false, bold: false }),
  update: ($, message) =>
    Message.match(message, {
      ToggledPin: ({ pressed }) => $.evolve({ pinned: pressed }),
      ToggledBold: ({ pressed }) => $.evolve({ bold: pressed })
    }),
  view: (h, model) =>
    h.div(
      Toggle(h, { label: "Pin", pressed: model.pinned, onChange: (pressed) => Message.ToggledPin({ pressed }) }),
      Toggle(h, {
        ariaLabel: "Bold",
        icon: h.svg.attr("viewBox", "0 0 16 16").attr("fill", "none").attr("stroke", "currentColor")
          .children(h.path.attr("d", "M5 2.5h4a2.75 2.75 0 0 1 0 5.5H5zM5 8h4.75a2.75 2.75 0 0 1 0 5.5H5z")),
        pressed: model.bold,
        onChange: (pressed) => Message.ToggledBold({ pressed })
      }),
      Toggle(h, { label: "Archive", pressed: true, disabled: true, onChange: () => Message.ToggledPin({ pressed: true }) }),
      h.p.attr("role", "status").children(
        `pin ${model.pinned ? "on" : "off"}, bold ${model.bold ? "on" : "off"}`
      )
    )
})

const toggle = (name: string) => HtmlLocator.role("button", { name })

describe("Toggle", () => {
  it("is a button named by its label, unpressed at first, and clicking toggles it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(toggle("Pin")).toHaveAttribute("aria-pressed", "false")
        .expect(HtmlLocator.role("status")).toHaveText("pin off, bold off")
        .click(toggle("Pin"))
        .expect(toggle("Pin")).toHaveAttribute("aria-pressed", "true")
        .expect(HtmlLocator.role("status")).toHaveText("pin on, bold off")
        .click(toggle("Pin"))
        .expect(toggle("Pin")).toHaveAttribute("aria-pressed", "false")
        .expect(HtmlLocator.role("status")).toHaveText("pin off, bold off")
    }).pipe(Effect.scoped, Effect.runSync))

  it("an icon-only toggle is named by aria-label and keeps its name when pressed", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(toggle("Bold")).toHaveAccessibleName("Bold")
        .expect(toggle("Bold")).toHaveAttribute("aria-pressed", "false")
        .click(toggle("Bold"))
        .expect(toggle("Bold")).toHaveAccessibleName("Bold")
        .expect(toggle("Bold")).toHaveAttribute("aria-pressed", "true")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a disabled toggle can start pressed and is disabled", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(toggle("Archive")).toBeDisabled()
        .expect(toggle("Archive")).toHaveAttribute("aria-pressed", "true")
    }).pipe(Effect.scoped, Effect.runSync))
})
