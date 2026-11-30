import { HtmlCommand } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Option } from "effect"
import { assert, describe, it } from "vitest"
import {
  centeredCrop,
  clampCrop,
  ImageCropper,
  ImageCropperEvents,
  moveCrop,
  resizeCrop,
  type CropHandle,
  type CropRect
} from "./ImageCropper.ts"

const image = { width: 800, height: 600 }

const crop = (x: number, y: number, width: number, height: number): CropRect => ({ x, y, width, height })

const close = (actual: number, expected: number, epsilon = 0.0001) =>
  assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} is not within ${epsilon} of ${expected}`)

const same = (actual: CropRect, expected: CropRect) => {
  close(actual.x, expected.x)
  close(actual.y, expected.y)
  close(actual.width, expected.width)
  close(actual.height, expected.height)
}

const bounds = { x: 0, y: 0, width: 400, height: 300, top: 0, right: 400, bottom: 300, left: 0 }

const pointer = (x: number, y: number) => ({
  button: 0,
  x,
  y,
  shift: false,
  ctrl: false,
  alt: false,
  meta: false,
  pointerId: 1,
  pointerType: "mouse" as const
})

const props = {
  id: "photo",
  label: "Photo",
  src: "photo.png",
  alt: "A photo",
  imageWidth: 800,
  imageHeight: 600,
  crop: crop(80, 60, 640, 480)
}

const box = HtmlLocator.role("group", { name: "Photo" })
const handle = (name: string) => Locator.attr("aria-label", name)
const description = Locator.attr("id", "photo-description")

describe("ImageCropper helpers", () => {
  it("fits a crop inside the image at every edge", () => {
    same(clampCrop(crop(-10, -20, 900, 700), image), crop(0, 0, 800, 600))
    same(clampCrop(crop(700, 500, 200, 200), image), crop(600, 400, 200, 200))
  })

  it("keeps a crop at least as large as the minimum, and never larger than the image", () => {
    same(clampCrop(crop(10, 10, 5, 5), image, undefined, 32), crop(10, 10, 32, 32))
    same(clampCrop(crop(0, 0, 10, 10), { width: 20, height: 10 }, undefined, 32), crop(0, 0, 20, 10))
  })

  it("fits a crop at an aspect, reading the width as the one that counts", () => {
    same(clampCrop(crop(0, 0, 500, 100), image, 1), crop(0, 0, 500, 500))
    same(clampCrop(crop(0, 0, 2000, 100), image, 2), crop(0, 0, 800, 400))
    same(clampCrop(crop(600, 0, 400, 400), image, 1), crop(400, 0, 400, 400))
    same(clampCrop(crop(0, 0, 10, 10), image, 2, 32), crop(0, 0, 64, 32))
  })

  it("moves a crop without changing its size, stopping at the edges", () => {
    const start = crop(10, 10, 100, 100)
    same(moveCrop(start, -50, -50, image), crop(0, 0, 100, 100))
    same(moveCrop(start, 1000, 1000, image), crop(700, 500, 100, 100))
    same(moveCrop(start, 30, 40, image), crop(40, 50, 100, 100))
  })

  it("resizes from each edge and corner with the opposite side still", () => {
    const start = crop(10, 10, 100, 100)
    same(resizeCrop(start, "e", 50, 0, image), crop(10, 10, 150, 100))
    same(resizeCrop(start, "w", 50, 0, image), crop(60, 10, 50, 100))
    same(resizeCrop(start, "n", 0, 20, image), crop(10, 30, 100, 80))
    same(resizeCrop(start, "s", 0, -20, image), crop(10, 10, 100, 80))
    same(resizeCrop(start, "nw", -10, -10, image), crop(0, 0, 110, 110))
    same(resizeCrop(start, "ne", 10, -10, image), crop(10, 0, 110, 110))
    same(resizeCrop(start, "se", 10, 10, image), crop(10, 10, 110, 110))
    same(resizeCrop(start, "sw", -10, 10, image), crop(0, 10, 110, 110))
  })

  it("stops at the minimum size and at the image's edges", () => {
    const start = crop(10, 10, 100, 100)
    same(resizeCrop(start, "w", 500, 0, image, undefined, 32), crop(78, 10, 32, 100))
    same(resizeCrop(start, "w", -500, 0, image, undefined, 32), crop(0, 10, 110, 100))
    same(resizeCrop(start, "e", 1000, 0, image, undefined, 32), crop(10, 10, 790, 100))
    same(resizeCrop(start, "n", 0, 500, image, undefined, 32), crop(10, 78, 100, 32))
  })

  it("keeps the ratio on every handle", () => {
    const start = crop(100, 100, 200, 100)
    for (const name of ["n", "s", "e", "w", "ne", "nw", "se", "sw"] as ReadonlyArray<CropHandle>) {
      const next = resizeCrop(start, name, -10, -10, image, 2)
      close(next.width / next.height, 2)
    }
  })

  it("keeps the ratio about the opposite corner or edge with an aspect", () => {
    const start = crop(100, 100, 200, 100)
    same(resizeCrop(start, "se", 20, 0, image, 2), crop(100, 100, 220, 110))
    same(resizeCrop(start, "nw", -20, 0, image, 2), crop(80, 90, 220, 110))
    same(resizeCrop(start, "e", 20, 0, image, 2), crop(100, 95, 220, 110))
    same(resizeCrop(start, "s", 0, 20, image, 2), crop(80, 100, 240, 120))
    same(resizeCrop(start, "se", -190, 0, image, 2, 32), crop(100, 100, 64, 32))
  })

  it("starts a crop in the middle, four fifths as large as the image allows", () => {
    same(centeredCrop(image), crop(80, 60, 640, 480))
    same(centeredCrop(image, 1), crop(160, 60, 480, 480))
    same(centeredCrop(image, 16 / 9), crop(80, 120, 640, 360))
  })
})

describe("ImageCropper", () => {
  it("is a named crop area described by the crop's numbers", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ImageCropper, props)
      s.expect(box)
        .toHaveAttribute("role", "group")
      s.expect(box)
        .toHaveAttribute("aria-roledescription", "crop area")
      s.expect(box)
        .toHaveAttribute("aria-describedby", "photo-description")
      s.expect(box)
        .toHaveAttribute("tabindex", "0")
      s.expect(box)
        .toHaveStyle({ left: "10%", top: "10%", width: "80%", height: "80%" })
      s.expect(description).toHaveText("Crop 640 by 480 at 80, 60")
    }).pipe(Effect.scoped, Effect.runSync))

  it("ArrowRight moves the box by the step, and Shift moves it ten times as far", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ImageCropper, props)
      s.keydown(box, "ArrowRight").emitted(ImageCropperEvents.Cropped({ crop: crop(90, 60, 640, 480) }))
      s.keydown(box, "ArrowDown", { shift: true })
        .emitted(ImageCropperEvents.Cropped({ crop: crop(80, 120, 640, 480) }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("a handle's arrows move its edge, and only its own axis", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ImageCropper, props)
      s.keydown(handle("Resize from the left"), "ArrowLeft")
        .emitted(ImageCropperEvents.Cropped({ crop: crop(70, 60, 650, 480) }))
      s.keydown(handle("Resize from the top"), "ArrowUp")
        .emitted(ImageCropperEvents.Cropped({ crop: crop(80, 50, 640, 490) }))
      s.keydown(handle("Resize from the right"), "ArrowDown").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("leaves other keys alone", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ImageCropper, props)
      s.keydown(box, "a").expectIgnored()
      s.keydown(box, "Escape").expectIgnored()
      s.keydown(handle("Resize from the top left"), "PageUp").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("keeps its ratio when the box moves or a handle resizes it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ImageCropper, {
        ...props,
        aspect: 1,
        crop: crop(160, 60, 480, 480)
      })
      s.keydown(box, "ArrowRight").emitted(ImageCropperEvents.Cropped({ crop: crop(170, 60, 480, 480) }))
      s.keydown(handle("Resize from the bottom right"), "ArrowRight")
        .emitted(ImageCropperEvents.Cropped({ crop: crop(160, 60, 490, 490) }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("a drag of the box moves it, measured from the rendered image", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ImageCropper, props)
      s.fire(box, "pointerdown", pointer(100, 100))
        .resolve(HtmlCommand.Measure, Option.some(bounds))
        .fire(box, "pointermove", pointer(200, 100))
        .emitted(ImageCropperEvents.Cropped({ crop: crop(160, 60, 640, 480) }))
        .fire(box, "pointerup", pointer(200, 100))
        .fire(box, "pointermove", pointer(300, 100))
        .expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("a drag of a corner resizes it with the opposite corner still", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ImageCropper, props)
      s.fire(handle("Resize from the bottom right"), "pointerdown", pointer(700, 500))
        .resolve(HtmlCommand.Measure, Option.some(bounds))
        .fire(handle("Resize from the bottom right"), "pointermove", pointer(750, 550))
        .emitted(ImageCropperEvents.Cropped({ crop: crop(80, 60, 720, 540) }))
        .fire(handle("Resize from the top left"), "pointerdown", pointer(100, 100))
        .resolve(HtmlCommand.Measure, Option.some(bounds))
        .fire(handle("Resize from the top left"), "pointermove", pointer(95, 95))
        .emitted(ImageCropperEvents.Cropped({ crop: crop(70, 50, 650, 490) }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("sends nothing when the image could not be measured", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ImageCropper, props)
      s.fire(box, "pointerdown", pointer(100, 100))
        .resolve(HtmlCommand.Measure, Option.none())
        .fire(box, "pointermove", pointer(200, 100))
        .expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))
})
