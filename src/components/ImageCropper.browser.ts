import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("ImageCropper")

type Crop = { readonly width: number; readonly height: number; readonly x: number; readonly y: number }

const read = async (page: Awaited<ReturnType<typeof open>>["page"], label: string): Promise<Crop> => {
  const text = await page.getByRole("status").textContent()
  const match = new RegExp(`${label} (\\d+) × (\\d+) at (\\d+), (\\d+)`).exec(text ?? "")
  if (match === null) throw new Error(`No ${label} crop in "${text}"`)
  return {
    width: Number(match[1]),
    height: Number(match[2]),
    x: Number(match[3]),
    y: Number(match[4])
  }
}

const box = (page: Awaited<ReturnType<typeof open>>["page"], name: string) =>
  page.getByRole("group", { name })

const focusedLabel = (page: Awaited<ReturnType<typeof open>>["page"]) =>
  page.evaluate(() => document.activeElement?.getAttribute("aria-label"))

describe("ImageCropper in a browser", () => {
  it("is a focusable crop area named and described in words, with eight handles after it", async () => {
    const { page, errors, close } = await open()
    const groups = await ax(page, "group", "Cover photo")
    expect(groups).toHaveLength(1)
    expect(groups[0]!.description).toBe("Crop 400 by 300 at 200, 150")

    await box(page, "Cover photo").focus()
    await expectFocus(page, "group", "Cover photo")
    expect(await page.locator('[aria-label^="Resize from"]').count()).toBe(16)

    // Tab leaves the box for the first handle, and every handle is reachable.
    await press(page, "Tab")
    await settle(page)
    expect(await focusedLabel(page)).toBe("Resize from the top")
    await press(page, "Tab")
    await settle(page)
    expect(await focusedLabel(page)).toBe("Resize from the bottom")
    expect(errors).toEqual([])
    await close()
  })

  it("moves the box by 10 with an arrow, and by 100 with Shift", async () => {
    const { page, errors, close } = await open()
    await box(page, "Cover photo").focus()
    const before = await read(page, "Cover")
    await press(page, "ArrowRight")
    await settle(page)
    const moved = await read(page, "Cover")
    expect(moved.x).toBe(before.x + 10)
    expect(moved.width).toBe(before.width)

    await press(page, "Shift+ArrowRight")
    await settle(page)
    const jumped = await read(page, "Cover")
    expect(jumped.x).toBe(moved.x + 100)
    expect(jumped.width).toBe(before.width)
    expect(errors).toEqual([])
    await close()
  })

  it("grows the box to the left from a handle's ArrowLeft", async () => {
    const { page, errors, close } = await open()
    await page.locator('[aria-label="Resize from the left"]').first().focus()
    const before = await read(page, "Cover")
    await press(page, "ArrowLeft")
    await settle(page)
    const after = await read(page, "Cover")
    expect(after.x).toBe(before.x - 10)
    expect(after.width).toBe(before.width + 10)
    expect(after.y).toBe(before.y)
    expect(after.height).toBe(before.height)
    expect(errors).toEqual([])
    await close()
  })

  it("never leaves the image, by key or by handle", async () => {
    const { page, errors, close } = await open()
    await box(page, "Cover photo").focus()
    const before = await read(page, "Cover")
    // Two Shift steps take the box to the left edge, and it stops there.
    await press(page, "Shift+ArrowLeft", "Shift+ArrowLeft", "Shift+ArrowLeft")
    await settle(page)
    expect((await read(page, "Cover")).x).toBe(0)

    // The right edge stops at the image's right side.
    await page.locator('[aria-label="Resize from the right"]').first().focus()
    for (let step = 0; step < 45; step++) await page.keyboard.press("ArrowRight")
    await settle(page)
    const grown = await read(page, "Cover")
    expect(grown.x).toBe(0)
    expect(grown.width).toBe(800)
    expect(grown.height).toBe(before.height)

    // And one more press changes nothing.
    await press(page, "ArrowRight")
    await settle(page)
    expect(await read(page, "Cover")).toEqual(grown)
    expect(errors).toEqual([])
    await close()
  })

  it("drags the box, drags a corner, and Escape puts a drag back", async () => {
    const { page, errors, close } = await open()
    const target = box(page, "Cover photo")
    const targetBounds = (await target.boundingBox())!
    const before = await read(page, "Cover")

    await page.mouse.move(
      targetBounds.x + targetBounds.width / 2,
      targetBounds.y + targetBounds.height / 2
    )
    await page.mouse.down()
    await page.mouse.move(
      targetBounds.x + targetBounds.width / 2 + 40,
      targetBounds.y + targetBounds.height / 2 + 20,
      { steps: 6 }
    )
    await settle(page)
    const dragged = await read(page, "Cover")
    expect(dragged.x).toBeGreaterThan(before.x)
    expect(dragged.y).toBeGreaterThan(before.y)
    expect(dragged.width).toBe(before.width)
    expect(dragged.height).toBe(before.height)

    // Escape while the pointer is still down puts the crop back.
    await press(page, "Escape")
    await settle(page)
    expect(await read(page, "Cover")).toEqual(before)
    await page.mouse.up()
    await settle(page)

    // The bottom right corner grows the box, with the top left still.
    const corner = page.locator('[aria-label="Resize from the bottom right"]').first()
    const cornerBounds = (await corner.boundingBox())!
    await page.mouse.move(
      cornerBounds.x + cornerBounds.width / 2,
      cornerBounds.y + cornerBounds.height / 2
    )
    await page.mouse.down()
    await page.mouse.move(
      cornerBounds.x + cornerBounds.width / 2 + 30,
      cornerBounds.y + cornerBounds.height / 2 + 30,
      { steps: 6 }
    )
    await page.mouse.up()
    await settle(page)
    const resized = await read(page, "Cover")
    expect(resized.x).toBe(before.x)
    expect(resized.y).toBe(before.y)
    expect(resized.width).toBeGreaterThan(before.width)
    expect(resized.height).toBeGreaterThan(before.height)
    expect(errors).toEqual([])
    await close()
  })

  it("keeps the avatar square while a corner is dragged", async () => {
    const { page, errors, close } = await open()
    const before = await read(page, "Avatar")
    expect(before.width).toBe(before.height)
    const corner = page.locator('[aria-label="Resize from the bottom right"]').nth(1)
    const bounds = (await corner.boundingBox())!
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
    await page.mouse.down()
    await page.mouse.move(bounds.x + bounds.width / 2 - 30, bounds.y + bounds.height / 2 - 30, {
      steps: 6
    })
    await page.mouse.up()
    await settle(page)
    const after = await read(page, "Avatar")
    expect(after.width).toBe(after.height)
    expect(after.width).toBeLessThan(before.width)
    expect(errors).toEqual([])
    await close()
  })
})
