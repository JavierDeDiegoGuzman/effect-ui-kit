import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect } from "effect"
import { assert, describe, it } from "vitest"
import {
  ColorPicker,
  ColorPickerEvents,
  hsvToRgb,
  parseColor,
  rememberedHue,
  rgbToHsv,
  sameColor,
  shownColor,
  stepColor,
  toHex
} from "./ColorPicker.ts"

const close = (actual: number, expected: number, epsilon = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} is not within ${epsilon} of ${expected}`)

const area = HtmlLocator.role("slider", { name: "Saturation and brightness" })
const hue = HtmlLocator.role("slider", { name: "Hue" })
const alpha = HtmlLocator.role("slider", { name: "Alpha" })
const field = (name = "Brand colour") => HtmlLocator.role("textbox", { name })
const preset = (value: string) => HtmlLocator.role("radio", { name: value })

const props = {
  id: "brand",
  label: "Brand colour",
  value: "#0ea5e9",
  presets: ["#000000", "#808080", "#ff0000", "#00ff00"]
}

describe("ColorPicker helpers", () => {
  it("reads hex with 3, 4, 6 and 8 digits", () => {
    const short = parseColor("#f00")!
    assert.deepStrictEqual({ h: short.h, s: short.s, v: short.v, a: short.a }, { h: 0, s: 100, v: 100, a: 1 })
    const shortAlpha = parseColor("#f008")!
    close(shortAlpha.a, 0x88 / 255)
    const long = parseColor("#123456")!
    const rgb = { r: 0x12, g: 0x34, b: 0x56 }
    assert.deepStrictEqual(hsvToRgb(long), rgb)
    const longAlpha = parseColor("#12345680")!
    close(longAlpha.a, 0x80 / 255)
    assert.deepStrictEqual(hsvToRgb(longAlpha), rgb)
  })

  it("reads rgb() and rgba() with commas, spaces and slash alpha", () => {
    const blue = { r: 0, g: 128, b: 255 }
    const commas = parseColor("rgb(0, 128, 255)")!
    assert.deepStrictEqual(hsvToRgb(commas), blue)
    close(commas.a, 1)
    const spaces = parseColor("rgb(0 128 255 / 50%)")!
    assert.deepStrictEqual(hsvToRgb(spaces), blue)
    close(spaces.a, 0.5)
    const legacy = parseColor("rgba(0, 128, 255, 0.25)")!
    assert.deepStrictEqual(hsvToRgb(legacy), blue)
    close(legacy.a, 0.25)
    const percents = parseColor("rgb(100% 0% 0%)")!
    assert.deepStrictEqual(hsvToRgb(percents), { r: 255, g: 0, b: 0 })
    // CSS clamps out-of-range channels and alpha rather than rejecting them.
    close(parseColor("rgb(1 2 3 / 200%)")!.a, 1)
  })

  it("reads hsl() and hsla() in their comma and space forms", () => {
    const blue = { r: 0, g: 128, b: 255 }
    const spaces = parseColor("hsl(210 100% 50%)")!
    assert.deepStrictEqual(hsvToRgb(spaces), blue)
    close(spaces.h, 210, 0.5)
    const legacy = parseColor("hsla(210, 100%, 50%, 0.4)")!
    assert.deepStrictEqual(hsvToRgb(legacy), blue)
    close(legacy.a, 0.4)
    const degrees = parseColor("hsl(210deg 100% 50%)")!
    assert.deepStrictEqual(hsvToRgb(degrees), blue)
  })

  it("reads a few named colours, ignoring case", () => {
    assert.deepStrictEqual(hsvToRgb(parseColor("RebeccaPurple")!), { r: 0x66, g: 0x33, b: 0x99 })
    assert.deepStrictEqual(hsvToRgb(parseColor("white")!), { r: 255, g: 255, b: 255 })
    close(parseColor("transparent")!.a, 0)
  })

  it("returns null for text that isn't a colour", () => {
    for (
      const text of [
        "",
        "   ",
        "hello",
        "#12345",
        "#ggg",
        "#",
        "rgb(1, 2)",
        "rgb(1 2 3 4)",
        "hsl(1 2)",
        "hsl(deg 10% 10%)"
      ]
    ) {
      assert.strictEqual(parseColor(text), null, text)
    }
  })

  it("round trips every hex through HSV", () => {
    const hexes = [
      "#000000",
      "#ffffff",
      "#ff0000",
      "#00ff00",
      "#0000ff",
      "#123456",
      "#abcdef",
      "#0ea5e9",
      "#663399",
      "#808080",
      "#7f7f80",
      "#ff000080",
      "#12345678",
      "#ffffff00"
    ]
    for (const hex of hexes) {
      assert.strictEqual(toHex(parseColor(hex)!, hex.length === 9), hex, hex)
    }
    // Every 8-bit colour on a coarse grid survives the trip byte for byte.
    for (let r = 0; r <= 255; r += 17) {
      for (let g = 0; g <= 255; g += 17) {
        for (let b = 0; b <= 255; b += 17) {
          const hex = `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`
          assert.strictEqual(toHex(parseColor(hex)!, false), hex, hex)
        }
      }
    }
  })

  it("turns RGB into HSV and back", () => {
    for (const rgb of [{ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }, { r: 18, g: 52, b: 86 }, { r: 14, g: 165, b: 233 }]) {
      assert.deepStrictEqual(hsvToRgb(rgbToHsv(rgb)), rgb)
    }
    const grey = rgbToHsv({ r: 128, g: 128, b: 128 })
    assert.strictEqual(grey.s, 0)
    assert.strictEqual(grey.h, 0)
  })

  it("matches colours however they are written", () => {
    assert.strictEqual(sameColor("#f00", "rgb(255 0 0)", false), true)
    assert.strictEqual(sameColor("#ff000080", "#ff0000", false), true)
    assert.strictEqual(sameColor("#ff000080", "#ff0000", true), false)
    assert.strictEqual(sameColor("nope", "#ff0000", false), false)
  })
})

describe("ColorPicker", () => {
  it("is a named field with the area, the hue, the text field and the presets", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ColorPicker, props)
      s.expect(field()).toHaveValue("#0ea5e9")
        .expect(area).toHaveAttribute("aria-valuetext", "Saturation 94%, brightness 91%")
        .expect(area).toHaveAttribute("aria-valuenow", "94")
        .expect(hue).toHaveValue("199")
        .expect(HtmlLocator.role("radiogroup", { name: "Presets" })).toHaveCount(1)
        .expect(preset("#000000")).toBeChecked(false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("draws the hue on the area and the current colour on its thumb", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ColorPicker, props)
      s.expect(Locator.className("ui-colorpicker-area"))
        .toHaveStyle({
          background:
            /^linear-gradient\(to top, #000, transparent\), linear-gradient\(to right, #fff, transparent\), hsl\(198\.6[0-9]* 100% 50%\)$/
        })
        .expect(Locator.className("ui-colorpicker-thumb")).toHaveStyle({ background: "#0ea5e9" })
    }).pipe(Effect.scoped, Effect.runSync))

  it("ArrowRight steps saturation and Shift+ArrowDown steps brightness by ten", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ColorPicker, props)
      const parsed = parseColor("#0ea5e9")!
      s.keydown(area, "ArrowRight")
        .emitted(ColorPickerEvents.Changed({ value: toHex({ ...parsed, s: parsed.s + 1 }, false) }))
      s.keydown(area, "ArrowDown", { shift: true })
        .emitted(ColorPickerEvents.Changed({ value: toHex({ ...parsed, v: parsed.v - 10 }, false) }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("Home and End go to saturation 0 and 100, Page Up adds ten brightness", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ColorPicker, props)
      const parsed = parseColor("#0ea5e9")!
      s.keydown(area, "Home").emitted(ColorPickerEvents.Changed({ value: toHex({ ...parsed, s: 0 }, false) }))
      s.keydown(area, "End").emitted(ColorPickerEvents.Changed({ value: toHex({ ...parsed, s: 100 }, false) }))
      s.keydown(area, "PageUp").emitted(ColorPickerEvents.Changed({ value: toHex({ ...parsed, v: parsed.v + 10 }, false) }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("other keys on the thumb are left alone", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ColorPicker, props)
      s.keydown(area, "a").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("the hue slider moves the hue and keeps saturation and brightness", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ColorPicker, props)
      const parsed = parseColor("#0ea5e9")!
      s.type(hue, "40")
        .emitted(ColorPickerEvents.Changed({ value: toHex({ ...parsed, h: 40 }, false) }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("the alpha slider writes eight digits and keeps the colour", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ColorPicker, { ...props, value: "#0ea5e980", alpha: true })
      const parsed = parseColor("#0ea5e980")!
      s.expect(alpha).toHaveValue("50")
        .type(alpha, "25")
        .emitted(ColorPickerEvents.Changed({ value: toHex({ ...parsed, a: 0.25 }, true) }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("Enter reads any CSS colour, and the draft is cleared", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ColorPicker, props)
      s.type(field(), "#ff0000")
        .expect(field()).toHaveValue("#ff0000")
        .keydown(field(), "Enter")
        .emitted(ColorPickerEvents.Changed({ value: "#ff0000" }))
      s.type(field(), "rgb(0 0 255)")
        .keydown(field(), "Enter")
        .emitted(ColorPickerEvents.Changed({ value: "#0000ff" }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("text that isn't a colour goes back to the value", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ColorPicker, props)
      s.type(field(), "not a colour")
        .expect(field()).toHaveValue("not a colour")
        .keydown(field(), "Enter")
        .expect(field()).toHaveValue("#0ea5e9")
    }).pipe(Effect.scoped, Effect.runSync))

  it("leaving the field commits like Enter", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ColorPicker, props)
      s.type(field(), "#00ff00").change(field(), "#00ff00")
        .emitted(ColorPickerEvents.Changed({ value: "#00ff00" }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("Escape puts the value back without sending anything", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ColorPicker, props)
      s.type(field(), "#ff0000")
        .keydown(field(), "Escape")
        .expect(field()).toHaveValue("#0ea5e9")
        .expect(preset("#ff0000")).toBeChecked(false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("picking a preset sends its colour and leaves the value to the app", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ColorPicker, props)
      s.click(preset("#ff0000")).emitted(ColorPickerEvents.Changed({ value: "#ff0000" }))
      // Controlled: the app didn't move the value, so the radio goes back.
      s.expect(preset("#ff0000")).toBeChecked(false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("fades everything out when disabled", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ColorPicker, { ...props, disabled: true })
      s.expect(field()).toBeDisabled(true)
        .expect(hue).toBeDisabled(true)
        .expect(area).toHaveAttribute("tabindex", "-1")
        .expect(area).toHaveAttribute("aria-disabled", "true")
        .expect(preset("#ff0000")).toBeDisabled(true)
    }).pipe(Effect.scoped, Effect.runSync))
})

describe("ColorPicker hue", () => {
  it("survives a trip through grey, so stepping out returns to the hue", () => {
    const blue = parseColor("#0000ff")!
    const grey = parseColor("#808080")!
    // Picking the grey leaves the blue's hue 240 behind.
    const hue = rememberedHue(grey, blue.h)
    assert.strictEqual(hue, 240)
    // The shown grey carries the remembered hue, so one percent of saturation is blue, not red.
    const next = stepColor(shownColor("#808080", hue), "ArrowRight", false)!
    assert.strictEqual(toHex(next, false), "#7f7f80")
    assert.ok(hsvToRgb(next).b > hsvToRgb(next).r)
  })

  it("keeps a grey grey when a hue step lands on it, and remembers the new hue", () => {
    const grey = parseColor("#808080")!
    const shown = shownColor("#808080", 240)
    assert.strictEqual(shown.h, 240)
    // A hue change on a grey writes the same grey, since it has no hue of its own.
    assert.strictEqual(toHex({ ...shown, h: 40 }, false), "#808080")
    assert.strictEqual(toHex(stepColor(shown, "ArrowRight", false)!, false), "#7f7f80")
  })
})
