/**
 * ImageCropper: choose the part of an image to keep by moving and resizing a
 * crop box over it.
 *
 * The crop is a box in the image's own pixels, `{ x, y, width, height }`, so
 * the app can pass it straight to whatever crops the file. The pure helpers
 * do the geometry and the component only turns pointers and keys into new
 * crops:
 *
 * - `clampCrop(crop, image, aspect?, minSize?)` fits a crop inside the image,
 *   keeping it at least `minSize` pixels on each side and, with `aspect`, at
 *   that width over height. With an aspect it reads the width as the one that
 *   counts and derives the height, so a box that already has the ratio comes
 *   back unchanged.
 * - `moveCrop(crop, dx, dy, image)` slides a crop without changing its size,
 *   stopping at the image's edges.
 * - `resizeCrop(crop, handle, dx, dy, image, aspect?, minSize?)` drags one
 *   edge or corner. The opposite edge or corner stays put; with `aspect` the
 *   other dimension follows to keep the ratio, centred on the edge that
 *   stayed put.
 * - `centeredCrop(image, aspect?)` starts a crop at the middle, four fifths
 *   as large as the image allows at the ratio.
 *
 * - Controlled: `crop` comes from props and every change emits
 *   `Cropped({ crop })`. The Model holds only what the app never stores: the
 *   drag in flight, with the pointer where it started, the crop it started
 *   from and how many screen pixels one image pixel takes.
 * - The image scales to the container's width, and the crop box sits over it
 *   in percentages, so it follows the image at any size, 390px included.
 *   A wide shadow dims the image outside the box and a thirds grid marks the
 *   inside.
 * - The box is a focusable `group` named by `label` and described by a hidden
 *   live line such as "Crop 320 by 240 at 40, 60". The arrow keys move it by
 *   `step`, ten times as far with Shift. Each of the eight handles is a
 *   focusable spot on its edge or corner; its arrows move that edge. Only the
 *   keys a part takes return a message.
 * - A press on the box moves it and a press on a handle resizes it. The press
 *   measures the rendered image to convert screen pixels to image pixels and
 *   captures the pointer, so a drag that leaves the box still follows it.
 *   Escape during a drag puts the crop back where the drag started.
 *
 * Zooming and rotating are out of scope: this component only chooses a box.
 *
 * ```ts
 * ImageCropper(h, {
 *   key: "cover",
 *   props: {
 *     id: "cover",
 *     label: "Cover photo",
 *     src: model.photo,
 *     alt: "The photo you picked",
 *     imageWidth: 800,
 *     imageHeight: 600,
 *     crop: model.cover,
 *     aspect: 16 / 9
 *   },
 *   onEmit: { Cropped: ({ crop }) => Message.CroppedCover({ crop }) }
 * })
 * ```
 */
import { UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Option, Schema } from "effect"

/** A box in the image's own pixels, from its top left. */
export const CropRect = Schema.Struct({
  x: Schema.Number,
  y: Schema.Number,
  width: Schema.Number,
  height: Schema.Number
})
export type CropRect = typeof CropRect.Type

/** The image's size in its own pixels. */
export const ImageSize = Schema.Struct({
  width: Schema.Number,
  height: Schema.Number
})
export type ImageSize = typeof ImageSize.Type

/** The eight edges and corners of a crop box. */
export const CropHandles = ["n", "s", "e", "w", "ne", "nw", "se", "sw"] as const

/** One edge or corner of the crop box: `"nw"` is the top left. */
export const CropHandle = Schema.Literals(CropHandles)
export type CropHandle = typeof CropHandle.Type

/** The default sides below which a crop does not shrink, in image pixels. */
export const defaultMinSize = 32

/** The default distance one arrow key moves, in image pixels. */
export const defaultStep = 10

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

const ratioOf = (aspect: number) => Number.isFinite(aspect) && aspect > 0 ? aspect : 1

const fits = (a: CropRect, b: CropRect) =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height

/** The width bounds of a crop at a ratio: the largest at the image's size, and the smallest at `minSize`. */
const ratioWidths = (image: ImageSize, ratio: number, minSize: number) => {
  const maxWidth = Math.max(0, Math.min(image.width, image.height * ratio))
  return { maxWidth, minWidth: Math.min(Math.max(minSize, minSize * ratio), maxWidth) }
}

/**
 * The same crop fitted inside the image: no wider or taller than it, no
 * smaller than `minSize` on a side, fully inside it, and at `aspect` (width
 * over height) when one is given.
 */
export const clampCrop = (
  crop: CropRect,
  image: ImageSize,
  aspect?: number,
  minSize: number = defaultMinSize
): CropRect => {
  const min = Math.max(0, minSize)
  if (aspect !== undefined) {
    const ratio = ratioOf(aspect)
    const { minWidth, maxWidth } = ratioWidths(image, ratio, min)
    const width = clamp(crop.width, minWidth, maxWidth)
    const height = width / ratio
    return {
      x: clamp(crop.x, 0, Math.max(0, image.width - width)),
      y: clamp(crop.y, 0, Math.max(0, image.height - height)),
      width,
      height
    }
  }
  const width = clamp(crop.width, Math.min(min, image.width), image.width)
  const height = clamp(crop.height, Math.min(min, image.height), image.height)
  return {
    x: clamp(crop.x, 0, Math.max(0, image.width - width)),
    y: clamp(crop.y, 0, Math.max(0, image.height - height)),
    width,
    height
  }
}

/** The crop slid by `dx` and `dy` image pixels, keeping its size, within the image. */
export const moveCrop = (crop: CropRect, dx: number, dy: number, image: ImageSize): CropRect => ({
  x: clamp(crop.x + dx, 0, Math.max(0, image.width - crop.width)),
  y: clamp(crop.y + dy, 0, Math.max(0, image.height - crop.height)),
  width: crop.width,
  height: crop.height
})

/** The width a handle's horizontal move asks for, before fitting it. */
const widthFromX = (crop: CropRect, handle: CropHandle, dx: number) => {
  const left = crop.x
  const right = crop.x + crop.width
  if (handle.includes("w")) return right - (left + dx)
  if (handle.includes("e")) return (right + dx) - left
  return crop.width
}

/** The width a handle's vertical move asks for at the ratio, before fitting it. */
const widthFromY = (crop: CropRect, handle: CropHandle, dy: number, ratio: number) => {
  const top = crop.y
  const bottom = crop.y + crop.height
  if (handle.includes("n")) return (bottom - (top + dy)) * ratio
  if (handle.includes("s")) return ((bottom + dy) - top) * ratio
  return crop.width
}

/**
 * Drags one edge or corner by `dx` and `dy` image pixels. The opposite edge
 * or corner stays put. With `aspect` the box keeps its ratio: a corner follows
 * whichever direction moved more, and an edge grows or shrinks the other
 * dimension around the middle of the edge that stayed.
 */
export const resizeCrop = (
  crop: CropRect,
  handle: CropHandle,
  dx: number,
  dy: number,
  image: ImageSize,
  aspect?: number,
  minSize: number = defaultMinSize
): CropRect => {
  const min = Math.max(0, minSize)
  const left = crop.x
  const top = crop.y
  const right = crop.x + crop.width
  const bottom = crop.y + crop.height
  const centerX = left + crop.width / 2
  const centerY = top + crop.height / 2
  const horizontal = handle.includes("e") || handle.includes("w")
  const vertical = handle.includes("n") || handle.includes("s")
  if (aspect === undefined) {
    const minWidth = Math.min(min, image.width)
    const minHeight = Math.min(min, image.height)
    const nextLeft = horizontal && handle.includes("w")
      ? clamp(left + dx, 0, Math.max(0, right - minWidth))
      : left
    const nextRight = horizontal && handle.includes("e")
      ? clamp(right + dx, left + minWidth, image.width)
      : right
    const nextTop = vertical && handle.includes("n")
      ? clamp(top + dy, 0, Math.max(0, bottom - minHeight))
      : top
    const nextBottom = vertical && handle.includes("s")
      ? clamp(bottom + dy, top + minHeight, image.height)
      : bottom
    return {
      x: nextLeft,
      y: nextTop,
      width: nextRight - nextLeft,
      height: nextBottom - nextTop
    }
  }
  const ratio = ratioOf(aspect)
  const { minWidth } = ratioWidths(image, ratio, min)
  const fromX = widthFromX(crop, handle, dx)
  const fromY = widthFromY(crop, handle, dy, ratio)
  const asked = horizontal && vertical
    ? Math.abs(fromX - crop.width) >= Math.abs(fromY - crop.width) ? fromX : fromY
    : horizontal
    ? fromX
    : fromY
  const fit = (upper: number) => {
    const most = Math.max(0, Math.min(upper, image.width, image.height * ratio))
    return clamp(asked, Math.min(minWidth, most), most)
  }
  switch (handle) {
    case "nw": {
      const width = fit(Math.min(right, bottom * ratio))
      return { x: right - width, y: bottom - width / ratio, width, height: width / ratio }
    }
    case "ne": {
      const width = fit(Math.min(image.width - left, bottom * ratio))
      return { x: left, y: bottom - width / ratio, width, height: width / ratio }
    }
    case "se": {
      const width = fit(Math.min(image.width - left, (image.height - top) * ratio))
      return { x: left, y: top, width, height: width / ratio }
    }
    case "sw": {
      const width = fit(Math.min(right, (image.height - top) * ratio))
      return { x: right - width, y: top, width, height: width / ratio }
    }
    case "w": {
      const width = fit(Math.min(right, 2 * Math.min(centerY, image.height - centerY) * ratio))
      const height = width / ratio
      return { x: right - width, y: centerY - height / 2, width, height }
    }
    case "e": {
      const width = fit(
        Math.min(image.width - left, 2 * Math.min(centerY, image.height - centerY) * ratio)
      )
      const height = width / ratio
      return { x: left, y: centerY - height / 2, width, height }
    }
    case "n": {
      const width = fit(Math.min(bottom * ratio, 2 * Math.min(centerX, image.width - centerX)))
      const height = width / ratio
      return { x: centerX - width / 2, y: bottom - height, width, height }
    }
    case "s": {
      const width = fit(
        Math.min((image.height - top) * ratio, 2 * Math.min(centerX, image.width - centerX))
      )
      const height = width / ratio
      return { x: centerX - width / 2, y: top, width, height }
    }
  }
}

/** A crop in the middle of the image, four fifths as large as the image allows at `aspect`. */
export const centeredCrop = (image: ImageSize, aspect?: number): CropRect => {
  const ratio = aspect === undefined ? undefined : ratioOf(aspect)
  const width = ratio === undefined
    ? image.width * 0.8
    : Math.min(image.width, image.height * ratio) * 0.8
  const height = ratio === undefined ? image.height * 0.8 : width / ratio
  return {
    x: (image.width - width) / 2,
    y: (image.height - height) / 2,
    width,
    height
  }
}

/** What a drag follows: the box itself, or one of its edges or corners. */
export const CropDragHandle = Schema.Literals(["move", ...CropHandles])
export type CropDragHandle = typeof CropDragHandle.Type

export const ImageCropperProps = Schema.Struct({
  /** The id the focusable crop area and its description derive their ids from. Unique on the page. */
  id: Schema.String,
  /** Names the crop area for screen readers. Defaults to "Crop area". */
  label: Schema.optional(Schema.String),
  /** The image's URL, such as an object URL or a `data:` URL. */
  src: Schema.String,
  /** The image's alternative text. */
  alt: Schema.String,
  /** The image's width in its own pixels. */
  imageWidth: Schema.Number,
  /** The image's height in its own pixels. */
  imageHeight: Schema.Number,
  /** The crop box, in the image's own pixels. */
  crop: CropRect,
  /** Keeps the crop's width over its height, such as 1 for a square. */
  aspect: Schema.optional(Schema.Number),
  /** The narrowest and shortest a crop may get, in image pixels. Defaults to 32. */
  minSize: Schema.optional(Schema.Number),
  /** How far one arrow key moves, in image pixels. Defaults to 10. */
  step: Schema.optional(Schema.Number)
})
export type ImageCropperProps = typeof ImageCropperProps.Type

export const ImageCropperMessage = UiSchema.TaggedEnum({
  /** A press on the crop box, with the pointer's viewport position. */
  PressedBox: { x: Schema.Number, y: Schema.Number },
  /** A press on one of the eight handles. */
  PressedHandle: { handle: CropHandle, x: Schema.Number, y: Schema.Number },
  /** The rendered image's width, measured after a press, or none when it wasn't there. */
  CompletedMeasure: {
    handle: CropDragHandle,
    x: Schema.Number,
    y: Schema.Number,
    renderedWidth: Schema.NullOr(Schema.Number)
  },
  MovedPointer: { x: Schema.Number, y: Schema.Number },
  ReleasedPointer: {},
  /** An arrow key on the box (`handle` null) or on a handle. */
  PressedKey: { key: Schema.String, shift: Schema.Boolean, handle: Schema.NullOr(CropHandle) }
})
export type ImageCropperMessage = typeof ImageCropperMessage.Type

export const ImageCropperEvents = UiSchema.TaggedEnum({
  /** The crop the user asked for, in the image's own pixels. */
  Cropped: { crop: CropRect }
})
export type ImageCropperEvents = typeof ImageCropperEvents.Type

export const ImageCropperModel = Schema.Struct({
  /** The drag in flight, or null. */
  drag: Schema.NullOr(
    Schema.Struct({
      handle: CropDragHandle,
      startX: Schema.Number,
      startY: Schema.Number,
      startCrop: CropRect,
      /** Screen pixels per image pixel, measured from the rendered image. */
      scale: Schema.Number
    })
  )
})
export type ImageCropperModel = typeof ImageCropperModel.Type

/** The image, measured when a press starts. */
export const ImageCropperImage = Html.ref("ImageCropper.image", "img")

/** The names of the handles, as their visible position reads. */
const handleLabels: Readonly<Record<CropHandle, string>> = {
  n: "Resize from the top",
  s: "Resize from the bottom",
  e: "Resize from the right",
  w: "Resize from the left",
  ne: "Resize from the top right",
  nw: "Resize from the top left",
  se: "Resize from the bottom right",
  sw: "Resize from the bottom left"
}

const arrowKeys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]

/** Whether a handle takes `key`, or null for the box, which takes all four arrows. */
const handleTakesKey = (handle: CropHandle | null, key: string) => {
  if (!arrowKeys.includes(key)) return false
  if (handle === null) return true
  if (handle === "n" || handle === "s") return key === "ArrowUp" || key === "ArrowDown"
  if (handle === "e" || handle === "w") return key === "ArrowLeft" || key === "ArrowRight"
  return true
}

/** The step a key asks for, or null for any other key. */
const arrowStep = (key: string, step: number): { readonly dx: number; readonly dy: number } | null => {
  switch (key) {
    case "ArrowLeft":
      return { dx: -step, dy: 0 }
    case "ArrowRight":
      return { dx: step, dy: 0 }
    case "ArrowUp":
      return { dx: 0, dy: -step }
    case "ArrowDown":
      return { dx: 0, dy: step }
    default:
      return null
  }
}

/**
 * An image cropper. Controlled: `crop` comes from props and every change
 * calls `onCropped` with the crop it asks for.
 */
export const ImageCropper = Html.component({
  name: "ImageCropper",
  props: ImageCropperProps,
  model: ImageCropperModel,
  message: ImageCropperMessage,
  events: ImageCropperEvents,
  restore: false
}).make({
  init: () => ({ drag: null }),
  update: ($, message) => {
    const props = $.props
    const image = { width: props.imageWidth, height: props.imageHeight }
    const minSize = props.minSize ?? defaultMinSize
    const step = props.step ?? defaultStep
    const shown = clampCrop(props.crop, image, props.aspect, minSize)
    const startDrag = (
      handle: CropDragHandle,
      x: number,
      y: number,
      renderedWidth: number | null
    ) => {
      if (renderedWidth === null || !(renderedWidth > 0) || !(image.width > 0)) return $.model
      return $.evolve({
        drag: {
          handle,
          startX: x,
          startY: y,
          startCrop: shown,
          scale: renderedWidth / image.width
        }
      })
    }
    const cropped = (crop: CropRect) =>
      fits(crop, shown) ? $.model : $.emit(ImageCropperEvents.Cropped({ crop }))
    return ImageCropperMessage.match(message, {
      PressedBox: ({ x, y }) =>
        $.run(
          HtmlCommand.measure(
            ImageCropperImage,
            (rect) =>
              ImageCropperMessage.CompletedMeasure({
                handle: "move",
                x,
                y,
                renderedWidth: Option.match(rect, {
                  onNone: () => null,
                  onSome: (size) => size.width
                })
              })
          )
        ),
      PressedHandle: ({ handle, x, y }) =>
        $.run(
          HtmlCommand.measure(
            ImageCropperImage,
            (rect) =>
              ImageCropperMessage.CompletedMeasure({
                handle,
                x,
                y,
                renderedWidth: Option.match(rect, {
                  onNone: () => null,
                  onSome: (size) => size.width
                })
              })
          )
        ),
      CompletedMeasure: ({ handle, x, y, renderedWidth }) =>
        startDrag(handle, x, y, renderedWidth),
      MovedPointer: ({ x, y }) => {
        const drag = $.model.drag
        if (drag === null || !(drag.scale > 0)) return $.model
        const dx = (x - drag.startX) / drag.scale
        const dy = (y - drag.startY) / drag.scale
        const next = drag.handle === "move"
          ? moveCrop(drag.startCrop, dx, dy, image)
          : resizeCrop(drag.startCrop, drag.handle, dx, dy, image, props.aspect, minSize)
        return cropped(next)
      },
      ReleasedPointer: () => $.evolve({ drag: null }),
      PressedKey: ({ key, shift, handle }) => {
        const drag = $.model.drag
        if (key === "Escape") {
          if (drag === null) return $.model
          const back = drag.startCrop
          return fits(back, shown)
            ? $.evolve({ drag: null })
            : $.evolve({ drag: null }).emit(ImageCropperEvents.Cropped({ crop: back }))
        }
        const move = arrowStep(key, shift ? step * 10 : step)
        if (move === null) return $.model
        if (handle === null) return cropped(moveCrop(shown, move.dx, move.dy, image))
        return cropped(
          resizeCrop(shown, handle, move.dx, move.dy, image, props.aspect, minSize)
        )
      }
    })
  },
  view: (h, model) => {
    const props = h.props
    const image = { width: props.imageWidth, height: props.imageHeight }
    const crop = clampCrop(props.crop, image, props.aspect, props.minSize ?? defaultMinSize)
    const label = props.label ?? "Crop area"
    const descriptionId = `${props.id}-description`
    const percent = (value: number, total: number) =>
      total > 0 ? `${value / total * 100}%` : "0%"
    const description = `Crop ${Math.round(crop.width)} by ${Math.round(crop.height)} at ${
      Math.round(crop.x)
    }, ${Math.round(crop.y)}`
    const keyHandler = (handle: CropHandle | null) =>
      ({ key, shift, ctrl, alt, meta, composing }: {
        readonly key: string
        readonly shift: boolean
        readonly ctrl: boolean
        readonly alt: boolean
        readonly meta: boolean
        readonly composing: boolean
      }) => {
        if (composing || ctrl || alt || meta) return undefined
        if (key === "Escape") {
          return model.drag === null
            ? undefined
            : ImageCropperMessage.PressedKey({ key, shift, handle })
        }
        return handleTakesKey(handle, key)
          ? ImageCropperMessage.PressedKey({ key, shift, handle })
          : undefined
      }
    return h.div
      .class("ui-imagecropper")
      .children(
        h.div.class("ui-imagecropper-frame").children(
          h.img
            .class("ui-imagecropper-image")
            .ref(ImageCropperImage)
            .attr("src", props.src)
            .attr("alt", props.alt)
            .attr("draggable", "false")
            .style({ aspectRatio: `${props.imageWidth} / ${props.imageHeight}` }),
          h.div
            .class("ui-imagecropper-box")
            .attr("tabindex", "0")
            .attr("role", "group")
            .attr("aria-label", label)
            .attr("aria-roledescription", "crop area")
            .attr("aria-describedby", descriptionId)
            .style({
              left: percent(crop.x, image.width),
              top: percent(crop.y, image.height),
              width: percent(crop.width, image.width),
              height: percent(crop.height, image.height)
            })
            .on(
              "pointerdown",
              ({ x, y, button }) => button === 0 ? ImageCropperMessage.PressedBox({ x, y }) : undefined,
              { capturePointer: true }
            )
            .on("keydown", keyHandler(null), { preventDefault: true })
            .children(
              h.div.class("ui-imagecropper-grid").attr("aria-hidden", "true"),
              CropHandles.map((handle) =>
                h.div
                  .class("ui-imagecropper-handle", `is-${handle}`)
                  .attr("tabindex", "0")
                  .attr("aria-label", handleLabels[handle])
                  .on(
                    "pointerdown",
                    ({ x, y, button }) =>
                      button === 0
                        ? ImageCropperMessage.PressedHandle({ handle, x, y })
                        : undefined,
                    { capturePointer: true }
                  )
                  .on("keydown", keyHandler(handle), { preventDefault: true })
              )
            )
        ),
        h.span
          .class("ui-visually-hidden")
          .attr("id", descriptionId)
          .attr("aria-live", "polite")
          .children(description)
      )
      .on(
        "pointermove",
        ({ x, y }) => model.drag === null ? undefined : ImageCropperMessage.MovedPointer({ x, y })
      )
      .on(
        "pointerup",
        () => model.drag === null ? undefined : ImageCropperMessage.ReleasedPointer()
      )
      .on(
        "pointercancel",
        () => model.drag === null ? undefined : ImageCropperMessage.ReleasedPointer()
      )
  }
})
