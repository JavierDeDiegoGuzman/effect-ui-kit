import { describe, expect, it } from "vitest"
import { ax, expectFocus, focused, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Popover")
const status = (page: import("playwright-core").Page) => page.getByRole("status").textContent()

describe("Popover in a browser", () => {
  it("Enter opens it, Tab goes in, Escape closes it and focus returns to the trigger", async () => {
    const { page, errors, close } = await open()
    const trigger = page.getByRole("button", { name: "Filters" })
    expect(await trigger.getAttribute("aria-expanded")).toBe(null)
    expect((await ax(page, "button", "Filters"))[0]!.props.expanded).toBe(false)
    await trigger.focus()
    await press(page, "Enter")
    await settle(page)
    expect((await ax(page, "button", "Filters"))[0]!.props.expanded).toBe(true)
    expect(await ax(page, "dialog", "Filters")).toHaveLength(1)
    expect(await status(page)).toMatch(/^Filters open/)
    await press(page, "Tab")
    await expectFocus(page, "switch", "Show archived")
    await press(page, "Space")
    await settle(page)
    expect(await status(page)).toMatch(/Archived shown/)
    await press(page, "Escape")
    await settle(page)
    expect(await ax(page, "dialog")).toHaveLength(0)
    expect(await status(page)).toMatch(/^Filters closed/)
    await expectFocus(page, "button", "Filters")
    expect(errors).toEqual([])
    await close()
  })

  it("a click outside closes it; opening another closes the first", async () => {
    const { page, close } = await open()
    await page.getByRole("button", { name: "Filters" }).click()
    await settle(page)
    await page.getByRole("button", { name: "About this page" }).click()
    await settle(page)
    expect(await ax(page, "dialog", "Filters")).toHaveLength(0)
    expect(await ax(page, "dialog", "About this page")).toHaveLength(1)
    await page.mouse.click(700, 600)
    await settle(page)
    expect(await ax(page, "dialog")).toHaveLength(0)
    expect(await status(page)).toMatch(/^Filters closed/)
    const f = await focused(page)
    expect(f.role).not.toBe("dialog")
    await close()
  })

  it("sits under its trigger", async () => {
    const { page, close } = await open()
    await page.getByRole("button", { name: "Filters" }).click()
    await settle(page)
    const t = (await page.getByRole("button", { name: "Filters" }).boundingBox())!
    const p = (await page.getByRole("dialog", { name: "Filters" }).boundingBox())!
    expect(p.y).toBeGreaterThan(t.y + t.height - 1)
    expect(Math.abs(p.x - t.x)).toBeLessThan(2)
    await close()
  })
})
