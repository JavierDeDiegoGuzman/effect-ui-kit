import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, useDemo } from "../../browser/harness.ts"

const open = useDemo("ScrollArea")

const metrics = (page: Page, name: string) =>
  page.getByRole("region", { name }).evaluate((element) => ({
    top: element.scrollTop,
    left: element.scrollLeft,
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth
  }))

describe("ScrollArea in a browser", () => {
  it("is a region named by its label; Tab reaches it and the keys scroll it to the bottom", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "region", "Rows")).toHaveLength(1)

    await page.keyboard.press("Tab")
    await expectFocus(page, "region", "Rows")
    const start = await metrics(page, "Rows")

    // Keyboard scrolling is animated in Chromium, so poll instead of reading at once.
    await press(page, "ArrowDown")
    await expect.poll(async () => (await metrics(page, "Rows")).top).toBeGreaterThan(start.top)

    const afterArrow = await metrics(page, "Rows")
    await press(page, "PageDown")
    await expect.poll(async () => (await metrics(page, "Rows")).top).toBeGreaterThan(afterArrow.top)

    await press(page, "End")
    await expect.poll(async () => {
      const end = await metrics(page, "Rows")
      return end.top + end.clientHeight >= end.scrollHeight - 1
    }).toBe(true)

    expect(errors).toEqual([])
    await close()
  })

  it("scrolls horizontally with ArrowRight", async () => {
    const { page, errors, close } = await open()
    await page.getByRole("region", { name: "Palette" }).focus()
    await expectFocus(page, "region", "Palette")
    const start = await metrics(page, "Palette")
    await press(page, "ArrowRight")
    await expect.poll(async () => (await metrics(page, "Palette")).left).toBeGreaterThan(start.left)
    expect(errors).toEqual([])
    await close()
  })

  it("the wheel scrolls it and not the page", async () => {
    const { page, errors, close } = await open()
    const region = page.getByRole("region", { name: "Rows" })
    await region.scrollIntoViewIfNeeded()
    const box = await region.boundingBox()
    if (box === null) throw new Error("Rows is not visible")
    // The page can scroll, so the assertion below is not vacuous.
    expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true)

    const start = await metrics(page, "Rows")
    const pageY = await page.evaluate(() => window.scrollY)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.wheel(0, 240)
    await expect.poll(async () => (await metrics(page, "Rows")).top).toBeGreaterThan(start.top)

    expect(await page.evaluate(() => window.scrollY)).toBe(pageY)
    expect(errors).toEqual([])
    await close()
  })

  it("short content has nothing to scroll", async () => {
    const { page, errors, close } = await open()
    const summary = await metrics(page, "Summary")
    expect(summary.scrollHeight).toBeLessThanOrEqual(summary.clientHeight)
    expect(summary.scrollWidth).toBeLessThanOrEqual(summary.clientWidth)
    expect(errors).toEqual([])
    await close()
  })
})
