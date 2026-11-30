import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Effect } from "effect"
import { assert, describe, it } from "vitest"
import { Command, CommandEvents } from "./Command.ts"
import { normalizeText } from "./Combobox.ts"

const props = {
  id: "cmd",
  label: "Search commands",
  placeholder: "Type a command…",
  groups: [
    {
      heading: "Suggestions",
      items: [
        { value: "new-note", label: "New note", keywords: ["create"] },
        { value: "archive", label: "Archive note", keywords: ["trash"], disabled: true },
        { value: "search-notes", label: "Search notes", keywords: ["find"] }
      ]
    },
    {
      heading: "Settings",
      items: [
        { value: "settings", label: "Open settings", keywords: ["preferences"] },
        { value: "config", label: "Configuración", keywords: ["ajustes"] }
      ]
    }
  ]
}
const input = HtmlLocator.role("combobox", { name: "Search commands" })

describe("Command", () => {
  it("normalizes accents and case", () => {
    assert.strictEqual(normalizeText("Configuración"), "configuracion")
  })

  it("highlights the first enabled command; typing filters and highlights the best match; Enter runs it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Command, props)
      s.expect(input).toHaveAttribute("aria-expanded", "true")
        .expect(input).toHaveAttribute("aria-activedescendant", "cmd-option-new-note")
        .type(input, "sett")
        .expect(input).toHaveValue("sett")
        .expect(input).toHaveAttribute("aria-activedescendant", "cmd-option-settings")
        .expect(HtmlLocator.role("option")).toHaveCount(1)
        .expect(HtmlLocator.role("group")).toHaveCount(1)
        .keydown(input, "Enter")
        .emitted(CommandEvents.Ran({ value: "settings" }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("matches keywords and ignores accents", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Command, props)
      s.type(input, "preferences")
        .expect(input).toHaveAttribute("aria-activedescendant", "cmd-option-settings")
        .expect(HtmlLocator.role("option")).toHaveCount(1)
        .type(input, "configuracion")
        .expect(input).toHaveAttribute("aria-activedescendant", "cmd-option-config")
        .keydown(input, "Enter")
        .emitted(CommandEvents.Ran({ value: "config" }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("arrows move across groups, wrap and skip disabled; Home and End go to the ends", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Command, props)
      s.keydown(input, "ArrowDown")
        .expect(input).toHaveAttribute("aria-activedescendant", "cmd-option-search-notes")
        .keydown(input, "ArrowDown")
        .expect(input).toHaveAttribute("aria-activedescendant", "cmd-option-settings")
        .keydown(input, "ArrowDown")
        .expect(input).toHaveAttribute("aria-activedescendant", "cmd-option-config")
        .keydown(input, "ArrowDown")
        .expect(input).toHaveAttribute("aria-activedescendant", "cmd-option-new-note")
        .keydown(input, "ArrowUp")
        .expect(input).toHaveAttribute("aria-activedescendant", "cmd-option-config")
        .keydown(input, "Home")
        .expect(input).toHaveAttribute("aria-activedescendant", "cmd-option-new-note")
        .keydown(input, "End")
        .expect(input).toHaveAttribute("aria-activedescendant", "cmd-option-config")
    }).pipe(Effect.scoped, Effect.runSync))

  it("Escape clears the text and restores the first highlight; with nothing typed it sends nothing", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Command, props)
      s.keydown(input, "Escape").expectIgnored()
        .type(input, "settings")
        .expect(input).toHaveValue("settings")
        .keydown(input, "Escape")
        .expect(input).toHaveValue("")
        .expect(input).toHaveAttribute("aria-activedescendant", "cmd-option-new-note")
        .keydown(input, "Enter")
        .emitted(CommandEvents.Ran({ value: "new-note" }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("a disabled command never runs; nothing matching shows the empty message", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Command, props)
      s.type(input, "archive")
        .expect(input).toHaveAttribute("aria-activedescendant", false)
        .expect(HtmlLocator.role("option")).toHaveCount(1)
        .keydown(input, "Enter")
        .check(({ emitted }) => assert.deepStrictEqual(emitted, []))
        .click(HtmlLocator.role("option", { name: "Archive note" }))
        .check(({ emitted }) => assert.deepStrictEqual(emitted, []))
        .expect(input).toHaveAttribute("aria-activedescendant", false)
        .type(input, "zzz")
        .expect(HtmlLocator.role("option")).toHaveCount(0)
        .expect(HtmlLocator.role("group")).toHaveCount(0)
        .expect(HtmlLocator.role("status")).toHaveText("No results")
    }).pipe(Effect.scoped, Effect.runSync))
})
