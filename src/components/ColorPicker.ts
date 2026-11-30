/**
 * ColorPicker: pick a colour with a saturation/brightness area, a hue
 * slider, an optional alpha slider, a text field that reads any CSS colour,
 * and a row of presets.
 *
 * The value is a hex string, `#rrggbb`, or `#rrggbbaa` when `alpha` is on,
 * so every part writes the same format. The pure helpers do the colour work:
 * `parseColor` reads hex (3, 4, 6 and 8 digits), `rgb()`/`rgba()` with commas
 * or spaces and `/` alpha, `hsl()`/`hsla()` and a small table of named
 * colours; `hsvToRgb`, `rgbToHsv` and `toHex` convert and write it back, so a
 * hex survives the round trip through HSV.
 *
 * - Controlled: `value` comes from props and every change emits
 *   `Changed({ value })`. The Model holds only what the app never stores: the
 *   hue to return to when the colour turns grey or black, the text being
 *   typed, whether a drag is running, and the area's box for that drag.
 * - The area is a plain `div` painted with the hue; its thumb is a
 *   `role="slider"` named "Saturation and brightness" whose arrows move one
 *   channel (Left/Right saturation, Up/Down brightness, Shift ten steps,
 *   PageUp/PageDown brightness by ten, Home/End to saturation 0/100). A press
 *   measures the area and sets the colour from the pointer, then drags until
 *   the pointer lifts; the press captures the pointer, so a drag that leaves
 *   the area still follows it.
 * - Hue and alpha are native range inputs, so the slider role, arrows and
 *   focus come from the browser. Their tracks are gradients and their thumbs
 *   match `Slider`.
 * - The text field is a native text input, labelled by `label`, that keeps
 *   the typed text in the Model until Enter, `change` or Escape. Enter and
 *   `change` parse any CSS colour; text that isn't one goes back to the value.
 * - Presets are native radios sharing a name inside a `radiogroup` named
 *   "Presets", so one Tab stop and the arrow keys work with no script. The
 *   one matching the colour is checked, named by its colour.
 *
 * The hue survives a trip through grey: dragging to the left edge keeps the
 * hue in the Model, and dragging out again returns to the same colour family.
 *
 * ```ts
 * ColorPicker(h, {
 *   id: "brand",
 *   label: "Brand colour",
 *   value: model.brand,
 *   presets: ["#000000", "#ffffff", "#0ea5e9"],
 *   onChange: (value) => Message.ChangedBrand({ value })
 * })
 * ```
 */
import { Component, UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Option, Schema } from "effect"
import { Field } from "./Field.ts"

/** A colour in HSV, with hue in degrees (0–360), saturation and brightness as percentages, and alpha from 0 to 1. */
export interface ColorValue {
  readonly h: number
  readonly s: number
  readonly v: number
  readonly a: number
}

/** Red, green and blue, each from 0 to 255. */
export interface Rgb {
  readonly r: number
  readonly g: number
  readonly b: number
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

const hue360 = (hue: number) => ((hue % 360) + 360) % 360

/** A few named colours, including the ones people type most. */
const namedColors: Readonly<Record<string, string>> = {
  black: "#000000",
  white: "#ffffff",
  red: "#ff0000",
  lime: "#00ff00",
  green: "#008000",
  blue: "#0000ff",
  yellow: "#ffff00",
  cyan: "#00ffff",
  aqua: "#00ffff",
  magenta: "#ff00ff",
  fuchsia: "#ff00ff",
  gray: "#808080",
  grey: "#808080",
  silver: "#c0c0c0",
  maroon: "#800000",
  olive: "#808000",
  navy: "#000080",
  purple: "#800080",
  teal: "#008080",
  orange: "#ffa500",
  rebeccapurple: "#663399",
  transparent: "#00000000"
}

const hexPair = (value: number) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, "0")

/** HSV to red, green and blue, each rounded to 0–255. */
export const hsvToRgb = (color: Pick<ColorValue, "h" | "s" | "v">): Rgb => {
  const hue = hue360(color.h)
  const saturation = clamp(color.s, 0, 100) / 100
  const brightness = clamp(color.v, 0, 100) / 100
  const chroma = brightness * saturation
  const second = chroma * (1 - Math.abs(((hue / 60) % 2) - 1))
  const floor = brightness - chroma
  const [r, g, b] = hue < 60
    ? [chroma, second, 0]
    : hue < 120
    ? [second, chroma, 0]
    : hue < 180
    ? [0, chroma, second]
    : hue < 240
    ? [0, second, chroma]
    : hue < 300
    ? [second, 0, chroma]
    : [chroma, 0, second]
  return { r: Math.round((r + floor) * 255), g: Math.round((g + floor) * 255), b: Math.round((b + floor) * 255) }
}

/** Red, green and blue to hue, saturation and brightness. A grey has hue 0 and saturation 0. */
export const rgbToHsv = (rgb: Rgb): Pick<ColorValue, "h" | "s" | "v"> => {
  const r = clamp(rgb.r, 0, 255) / 255
  const g = clamp(rgb.g, 0, 255) / 255
  const b = clamp(rgb.b, 0, 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  const hue = delta === 0
    ? 0
    : max === r
    ? 60 * (((g - b) / delta) % 6)
    : max === g
    ? 60 * ((b - r) / delta + 2)
    : 60 * ((r - g) / delta + 4)
  return {
    h: hue360(Number.isFinite(hue) ? hue : 0),
    s: max === 0 ? 0 : delta / max * 100,
    v: max * 100
  }
}

/** Writes a colour as `#rrggbb`, with `#rrggbbaa` when `alpha` is true. */
export const toHex = (color: ColorValue, alpha: boolean): string => {
  const { r, g, b } = hsvToRgb(color)
  const pair = alpha ? hexPair(color.a * 255) : ""
  return `#${hexPair(r)}${hexPair(g)}${hexPair(b)}${pair}`
}

const parseHex = (text: string): ColorValue | null => {
  const digits = text.slice(1).toLowerCase()
  if (!/^[0-9a-f]+$/.test(digits)) return null
  const size = digits.length
  if (size !== 3 && size !== 4 && size !== 6 && size !== 8) return null
  const step = size <= 4 ? 1 : 2
  const part = (index: number) => {
    const value = digits.slice(index * step, index * step + step)
    return parseInt(step === 1 ? value + value : value, 16)
  }
  const a = size === 4 || size === 8 ? part(3) / 255 : 1
  return { ...rgbToHsv({ r: part(0), g: part(1), b: part(2) }), a }
}

const isBlank = (value: string) => value === "" || value === "none"

const parseChannel = (text: string, scale: number): number | null => {
  const value = text.trim()
  if (value === "") return null
  const percent = value.endsWith("%")
  const number = Number(percent ? value.slice(0, -1) : value)
  if (!Number.isFinite(number) || number < 0) return null
  return clamp(percent ? number / 100 * scale : number, 0, scale)
}

const parseAlpha = (text: string): number | null => {
  const value = text.trim()
  if (value === "") return null
  const percent = value.endsWith("%")
  const number = Number(percent ? value.slice(0, -1) : value)
  if (!Number.isFinite(number) || number < 0) return null
  return clamp(percent ? number / 100 : number, 0, 1)
}

/** The four values inside `rgb(a)`, or null when the text isn't one. */
const functionParts = (text: string): ReadonlyArray<string> | null => {
  const open = text.indexOf("(")
  if (open < 0 || !text.endsWith(")")) return null
  const body = text.slice(open + 1, -1).trim()
  if (body === "") return []
  const halves = body.split("/")
  if (halves.length > 2) return null
  const head = halves[0]!
  const tail = halves[1]
  const commas = head.includes(",")
  const channels = head.replace(/,/g, " ").trim().split(/\s+/).filter((part) => part !== "")
  if (tail !== undefined) {
    const alpha = tail.trim()
    if (alpha === "" || /\s/.test(alpha)) return null
    return [...channels, alpha]
  }
  // Alpha after spaces needs the slash; commas may still carry it, as `rgba(1, 2, 3, .5)`.
  if (!commas && channels.length > 3) return null
  return channels
}

const parseRgb = (text: string): ColorValue | null => {
  const parts = functionParts(text)
  if (parts === null || (parts.length !== 3 && parts.length !== 4)) return null
  const [r, g, b] = parts
  const red = parseChannel(r!, 255)
  const green = parseChannel(g!, 255)
  const blue = parseChannel(b!, 255)
  if (red === null || green === null || blue === null) return null
  const a = parts.length === 4 ? parseAlpha(parts[3]!) : 1
  if (a === null) return null
  return { ...rgbToHsv({ r: red, g: green, b: blue }), a }
}

const hslToRgb = (hue: number, saturation: number, lightness: number): Rgb => {
  const h = hue360(hue)
  const s = clamp(saturation, 0, 100) / 100
  const l = clamp(lightness, 0, 100) / 100
  const chroma = s * Math.min(l, 1 - l)
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    return l - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255) }
}

const parseHsl = (text: string): ColorValue | null => {
  const parts = functionParts(text)
  if (parts === null || (parts.length !== 3 && parts.length !== 4)) return null
  const [rawHue, rawSaturation, rawLightness] = parts
  const hueText = rawHue!.trim().replace(/deg$/i, "")
  if (hueText === "") return null
  const hue = Number(hueText)
  const saturation = parseChannel(rawSaturation!, 100)
  const lightness = parseChannel(rawLightness!, 100)
  if (!Number.isFinite(hue) || saturation === null || lightness === null) return null
  const a = parts.length === 4 ? parseAlpha(parts[3]!) : 1
  if (a === null) return null
  return { ...rgbToHsv(hslToRgb(hue, saturation, lightness)), a }
}

/**
 * Reads a CSS colour: hex with 3, 4, 6 or 8 digits, `rgb()`/`rgba()` with
 * commas or spaces and `/` alpha, `hsl()`/`hsla()`, or a common named colour.
 * Returns null for anything else.
 */
export const parseColor = (css: string): ColorValue | null => {
  const text = css.trim().toLowerCase()
  if (text === "") return null
  const named = namedColors[text]
  if (named !== undefined) return parseColor(named)
  if (text.startsWith("#")) return parseHex(text)
  if (/^rgba?\(/.test(text)) return parseRgb(text)
  if (/^hsla?\(/.test(text)) return parseHsl(text)
  return null
}

/** Whether two CSS colours look the same, ignoring alpha when `alpha` is false. */
export const sameColor = (left: string, right: string, alpha: boolean): boolean => {
  const a = parseColor(left)
  const b = parseColor(right)
  return a !== null && b !== null && toHex(a, alpha) === toHex(b, alpha)
}

/** The distance between two hues, around the circle, in degrees. */
const hueDistance = (a: number, b: number) => Math.abs((((a - b) % 360) + 540) % 360 - 180)

/**
 * The colour parts show for `value`, keeping `hue` while the colour has none
 * of its own (a grey or black). A hue within two degrees of the remembered one
 * is the same hue after the value was written as bytes, so it keeps the exact
 * one and the slider does not drift with every pick. An unreadable value shows
 * black at `hue`.
 */
export const shownColor = (value: string, hue: number): ColorValue => {
  const parsed = parseColor(value)
  if (parsed === null) return { h: hue, s: 0, v: 0, a: 1 }
  const keep = parsed.s === 0 || parsed.v === 0 || hueDistance(parsed.h, hue) <= 2
  return { h: keep ? hue : parsed.h, s: parsed.s, v: parsed.v, a: parsed.a }
}

/** The hue a colour leaves behind: its own when it has one, else the one remembered. */
export const rememberedHue = (color: ColorValue, previous: number) =>
  color.s === 0 || color.v === 0 ? previous : color.h

/** The box of the area, in viewport pixels, kept while a drag runs. */
export const ColorPickerRect = Schema.Struct({
  x: Schema.Number,
  y: Schema.Number,
  width: Schema.Number,
  height: Schema.Number,
  top: Schema.Number,
  right: Schema.Number,
  bottom: Schema.Number,
  left: Schema.Number
})
export type ColorPickerRect = typeof ColorPickerRect.Type

export const ColorPickerProps = Schema.Struct({
  /** The text field's id; the sliders derive their ids from it. Unique on the page. */
  id: Schema.String,
  /** Names the text field, and through it the value, for screen readers. */
  label: Schema.String,
  /** A hex colour: `#rrggbb`, or `#rrggbbaa` when `alpha` is on. */
  value: Schema.String,
  /** Show the alpha slider and write eight digits. */
  alpha: Schema.optional(Schema.Boolean),
  /** Colours offered as swatches under the controls, as any CSS colour. */
  presets: Schema.optional(Schema.Array(Schema.String)),
  disabled: Schema.optional(Schema.Boolean)
})
export type ColorPickerProps = typeof ColorPickerProps.Type

export const ColorPickerMessage = UiSchema.TaggedEnum({
  /** A press on the area, with the pointer's viewport position. */
  PressedArea: { x: Schema.Number, y: Schema.Number },
  /** The area's box, measured after the press. */
  CompletedMeasureArea: { x: Schema.Number, y: Schema.Number, area: Schema.NullOr(ColorPickerRect) },
  MovedPointer: { x: Schema.Number, y: Schema.Number },
  ReleasedPointer: {},
  PressedKey: { key: Schema.String, shift: Schema.Boolean },
  TypedText: { text: Schema.String },
  CommittedText: { text: Schema.String },
  PressedEscape: {},
  PickedPreset: { value: Schema.String },
  MovedHue: { value: Schema.Number },
  MovedAlpha: { value: Schema.Number }
})
export type ColorPickerMessage = typeof ColorPickerMessage.Type

export const ColorPickerEvents = UiSchema.TaggedEnum({
  /** The user picked a colour; the value is a hex string. */
  Changed: { value: Schema.String }
})
export type ColorPickerEvents = typeof ColorPickerEvents.Type

export const ColorPickerModel = Schema.Struct({
  /** The hue to return to when the colour turns grey or black. */
  hue: Schema.Number,
  /** The text being typed, or null when the field shows the value's hex. */
  draft: Schema.NullOr(Schema.String),
  /** Whether a press on the area is still dragging. */
  dragging: Schema.Boolean,
  /** The area's box, measured when a press starts, in viewport pixels. */
  area: Schema.NullOr(ColorPickerRect)
})
export type ColorPickerModel = typeof ColorPickerModel.Type

/** The area, measured when a press starts. */
export const ColorPickerArea = Html.ref("ColorPicker.area", "div")
/** The area's thumb, focused when a press starts and where the keys go. */
export const ColorPickerThumb = Html.ref("ColorPicker.thumb", "div")

/** Where a viewport point falls in the area: saturation across, brightness up. */
const pointInArea = (area: ColorPickerRect, x: number, y: number) => ({
  s: area.width > 0 ? clamp((x - area.left) / area.width * 100, 0, 100) : 0,
  v: area.height > 0 ? clamp((1 - (y - area.top) / area.height) * 100, 0, 100) : 0
})

/** The keys the area's thumb takes, and only those. */
const areaKeys = ["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End"]

/** The saturation and brightness a key asks for, or null for any other key. */
const stepped = (
  key: string,
  shift: boolean,
  s: number,
  v: number
): { readonly s: number; readonly v: number } | null => {
  const step = shift ? 10 : 1
  switch (key) {
    case "ArrowLeft":
      return { s: clamp(s - step, 0, 100), v }
    case "ArrowRight":
      return { s: clamp(s + step, 0, 100), v }
    case "ArrowDown":
      return { s, v: clamp(v - step, 0, 100) }
    case "ArrowUp":
      return { s, v: clamp(v + step, 0, 100) }
    case "PageDown":
      return { s, v: clamp(v - 10, 0, 100) }
    case "PageUp":
      return { s, v: clamp(v + 10, 0, 100) }
    case "Home":
      return { s: 0, v }
    case "End":
      return { s: 100, v }
    default:
      return null
  }
}

/** The colour a key on the area asks for, from a shown colour, or null for any other key. */
export const stepColor = (color: ColorValue, key: string, shift: boolean): ColorValue | null => {
  const next = stepped(key, shift, color.s, color.v)
  return next === null ? null : { ...color, s: next.s, v: next.v }
}

const sliderRow = <Msg>(
  h: Html.H<Msg>,
  props: {
    readonly id: string
    readonly label: string
    readonly text: string
    readonly min: number
    readonly max: number
    readonly value: number
    readonly className: string
    readonly disabled: boolean
    readonly onInput: (value: number) => Msg
  }
) =>
  h.div.class("ui-colorpicker-slider").children(
    h.div.class("ui-colorpicker-slider-row").children(
      h.label.class("ui-colorpicker-slider-label").attr("for", props.id).children(props.label),
      h.span.class("ui-colorpicker-slider-value").attr("aria-hidden", "true").children(props.text)
    ),
    h.input
      .class("ui-colorpicker-range", props.className)
      .attr("type", "range")
      .attr("id", props.id)
      .attr("min", String(props.min))
      .attr("max", String(props.max))
      .attr("step", "1")
      .value(String(props.value))
      .disabled(props.disabled)
      .on("input", ({ value }) => {
        const next = Number(value)
        return Number.isFinite(next) ? props.onInput(next) : undefined
      })
  )

/**
 * A colour picker. Controlled: `value` comes from props and `onChange`
 * returns the message to send with the hex it asks for.
 */
export const ColorPicker = Html.component({
  name: "ColorPicker",
  props: ColorPickerProps,
  model: ColorPickerModel,
  message: ColorPickerMessage,
  events: ColorPickerEvents,
  restore: false
}).make({
  init: ($) => {
    const parsed = parseColor($.props.value)
    return {
      hue: parsed === null ? 0 : parsed.s === 0 || parsed.v === 0 ? 0 : parsed.h,
      draft: null,
      dragging: false,
      area: null
    }
  },
  update: ($, message) => {
    const props = $.props
    const alpha = props.alpha === true
    const shown = shownColor(props.value, $.model.hue)
    const hex = toHex(shown, alpha)
    // The Model fields a pick leaves: the hue it keeps, the drag's box and the cleared draft.
    const pick = (
      color: ColorValue,
      next: { readonly area: ColorPickerRect | null; readonly dragging: boolean },
      hue: number = rememberedHue(color, $.model.hue)
    ) => {
      const value = toHex(color, alpha)
      const step = $.evolve({
        hue,
        area: next.area,
        dragging: next.dragging,
        draft: null
      })
      return value === hex ? step : step.emit(ColorPickerEvents.Changed({ value }))
    }
    const here = { area: $.model.area, dragging: $.model.dragging }
    return ColorPickerMessage.match(message, {
      PressedArea: ({ x, y }) =>
        $.run(
          HtmlCommand.measure(
            ColorPickerArea,
            (rect) =>
              ColorPickerMessage.CompletedMeasureArea({
                x,
                y,
                area: Option.match(rect, {
                  onNone: () => null,
                  onSome: (area) => ({
                    x: area.x,
                    y: area.y,
                    width: area.width,
                    height: area.height,
                    top: area.top,
                    right: area.right,
                    bottom: area.bottom,
                    left: area.left
                  })
                })
              })
          )
        ),
      CompletedMeasureArea: ({ x, y, area }) => {
        if (area === null) return $.model
        const { s, v } = pointInArea(area, x, y)
        return pick({ h: shown.h, s, v, a: shown.a }, { area, dragging: true })
          .run(HtmlCommand.focus(ColorPickerThumb, () => Component.noop))
      },
      MovedPointer: ({ x, y }) => {
        if (!$.model.dragging || $.model.area === null) return $.model
        const { s, v } = pointInArea($.model.area, x, y)
        return pick({ h: shown.h, s, v, a: shown.a }, { area: $.model.area, dragging: true })
      },
      ReleasedPointer: () => $.evolve({ dragging: false }),
      PressedKey: ({ key, shift }) => {
        const next = stepColor(shown, key, shift)
        if (next === null) return $.model
        return pick(next, here)
      },
      TypedText: ({ text }) => $.evolve({ draft: text }),
      CommittedText: ({ text }) => {
        const parsed = parseColor(text)
        if (parsed === null) return $.evolve({ draft: null })
        return pick(parsed, here)
      },
      PressedEscape: () => $.evolve({ draft: null }),
      PickedPreset: ({ value }) => {
        const parsed = parseColor(value)
        if (parsed === null) return $.model
        return pick(parsed, here)
      },
      MovedHue: ({ value }) => {
        const hue = clamp(value, 0, 360)
        return pick({ h: hue, s: shown.s, v: shown.v, a: shown.a }, here, hue)
      },
      MovedAlpha: ({ value }) =>
        pick({ h: shown.h, s: shown.s, v: shown.v, a: clamp(value, 0, 100) / 100 }, here)
    })
  },
  view: (h, model) => {
    const props = h.props
    const alpha = props.alpha === true
    const disabled = props.disabled === true
    const shown = shownColor(props.value, model.hue)
    const hex = toHex(shown, alpha)
    const opaque = toHex({ ...shown, a: 1 }, false)
    const saturation = clamp(shown.s, 0, 100)
    const brightness = clamp(shown.v, 0, 100)
    const text = model.draft ?? hex
    const hueId = `${props.id}-hue`
    const alphaId = `${props.id}-alpha`
    return Field(h, {
      id: props.id,
      label: props.label,
      children: [
        h.div
          .class("ui-colorpicker", disabled && "is-disabled")
          .style({ "--ui-colorpicker-color": opaque })
          .children(
            h.div
              .class("ui-colorpicker-area")
              .ref(ColorPickerArea)
              .style({
                background:
                  `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), hsl(${shown.h} 100% 50%)`
              })
              .on(
                "pointerdown",
                ({ x, y }) => disabled ? undefined : ColorPickerMessage.PressedArea({ x, y }),
                { capturePointer: true }
              )
              .on(
                "pointermove",
                ({ x, y }) =>
                  !disabled && model.dragging ? ColorPickerMessage.MovedPointer({ x, y }) : undefined
              )
              .on(
                "pointerup",
                () => !disabled && model.dragging ? ColorPickerMessage.ReleasedPointer() : undefined
              )
              .on(
                "pointercancel",
                () => !disabled && model.dragging ? ColorPickerMessage.ReleasedPointer() : undefined
              )
              .children(
                h.div
                  .class("ui-colorpicker-thumb")
                  .ref(ColorPickerThumb)
                  .attr("role", "slider")
                  .attr("tabindex", disabled ? "-1" : "0")
                  .attr("aria-label", "Saturation and brightness")
                  .attr("aria-valuemin", "0")
                  .attr("aria-valuemax", "100")
                  .attr("aria-valuenow", String(Math.round(saturation)))
                  .attr(
                    "aria-valuetext",
                    `Saturation ${Math.round(saturation)}%, brightness ${Math.round(brightness)}%`
                  )
                  .attr("aria-disabled", disabled ? "true" : undefined)
                  .style({
                    left: `${saturation}%`,
                    top: `${100 - brightness}%`,
                    background: opaque
                  })
                  .on(
                    "keydown",
                    ({ key, shift, ctrl, alt, meta, composing }) =>
                      disabled || composing || ctrl || meta || alt || !areaKeys.includes(key)
                        ? undefined
                        : ColorPickerMessage.PressedKey({ key, shift }),
                    { preventDefault: true }
                  )
              ),
            sliderRow(h, {
              id: hueId,
              label: "Hue",
              text: `${Math.round(shown.h)}°`,
              min: 0,
              max: 360,
              value: Math.round(clamp(shown.h, 0, 360)),
              className: "ui-colorpicker-hue",
              disabled,
              onInput: (value) => ColorPickerMessage.MovedHue({ value })
            }),
            alpha &&
              sliderRow(h, {
                id: alphaId,
                label: "Alpha",
                text: `${Math.round(clamp(shown.a, 0, 1) * 100)}%`,
                min: 0,
                max: 100,
                value: Math.round(clamp(shown.a, 0, 1) * 100),
                className: "ui-colorpicker-alpha",
                disabled,
                onInput: (value) => ColorPickerMessage.MovedAlpha({ value })
              }),
            h.input
              .class("ui-colorpicker-input")
              .attr("type", "text")
              .attr("id", props.id)
              .attr("autocomplete", "off")
              .attr("autocapitalize", "none")
              .attr("spellcheck", "false")
              .value(text)
              .disabled(disabled)
              .on("input", ({ value, composing }) => composing ? undefined : ColorPickerMessage.TypedText({ text: value }))
              .on("change", ({ value }) => ColorPickerMessage.CommittedText({ text: value }))
              .on(
                "keydown",
                ({ key, composing }) => {
                  if (composing) return undefined
                  if (key === "Enter") return ColorPickerMessage.CommittedText({ text })
                  if (key === "Escape") return ColorPickerMessage.PressedEscape()
                  return undefined
                },
                { preventDefault: true }
              ),
            props.presets !== undefined && props.presets.length > 0 &&
              h.div
                .class("ui-colorpicker-presets")
                .attr("role", "radiogroup")
                .attr("aria-label", "Presets")
                .children(
                  props.presets.map((preset) =>
                    h.label.class("ui-colorpicker-preset").children(
                      h.input
                        .class("ui-colorpicker-preset-input")
                        .attr("type", "radio")
                        .attr("name", `${props.id}-preset`)
                        .attr("value", preset)
                        .attr("aria-label", preset)
                        .checked(sameColor(preset, props.value, alpha))
                        .disabled(disabled)
                        .on(
                          "change",
                          ({ checked }) => checked ? ColorPickerMessage.PickedPreset({ value: preset }) : undefined
                        ),
                      h.span
                        .class("ui-colorpicker-preset-face")
                        .attr("aria-hidden", "true")
                        .style({ "--ui-preset": preset })
                    )
                  )
                )
          )
      ]
    })
  }
})
