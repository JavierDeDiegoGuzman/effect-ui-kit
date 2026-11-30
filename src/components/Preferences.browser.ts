import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Preferences")
const area = (page: Page) => page.getByTestId("pref-area")
const bg = (page: Page) => area(page).evaluate((el) => getComputedStyle(el.parentElement!).backgroundColor)
const pick = async (page: Page, name: string) => {
  await page.getByText(name, { exact: true }).click()
  await settle(page)
}

describe("Preferences in a browser", () => {
  it("forces the area's theme over the system one, both ways", async () => {
    const { page, errors, close } = await open({ colorScheme: "light" })
    expect(await bg(page)).toBe("rgb(10, 10, 10)")
    await pick(page, "Light")
    expect(await bg(page)).toBe("rgb(255, 255, 255)")
    expect(errors).toEqual([])
    await close()
    const dark = await open({ colorScheme: "dark" })
    await pick(dark.page, "Light")
    expect(await bg(dark.page)).toBe("rgb(255, 255, 255)")
    // System follows the operating system: no attribute and no own background.
    await pick(dark.page, "System")
    expect(await dark.page.locator(".ui-preferences").getAttribute("data-theme")).toBe(null)
    await dark.close()
  })

  it("writes other preferences as data attributes your CSS can follow", async () => {
    const { page, close } = await open()
    const columns = () => page.locator(".demo-pref-files").evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length)
    expect(await columns()).toBe(1)
    await pick(page, "Grid")
    expect(await page.locator(".ui-preferences").getAttribute("data-view")).toBe("grid")
    expect(await columns()).toBeGreaterThan(1)
    await close()
  })

  it("reduce motion sets the duration token to zero inside", async () => {
    const { page, close } = await open({ reducedMotion: "no-preference" })
    const duration = () => area(page).evaluate((el) => getComputedStyle(el).getPropertyValue("--ui-duration").trim())
    expect(await duration()).not.toBe("0ms")
    await page.getByText("Reduce motion", { exact: true }).click()
    await settle(page)
    expect(await duration()).toBe("0ms")
    await close()
  })
})
