import { describe, expect, it } from "vitest"
import { ax, expectFocus, focused, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("HoverCard")
const status = (page: import("playwright-core").Page) => page.getByRole("status").textContent()
const description = async (page: import("playwright-core").Page, name: string) =>
  (await ax(page, "link", name))[0]!.description

describe("HoverCard in a browser", () => {
  it("a hover shows it, moving into the card keeps it, and moving away hides it", async () => {
    const { page, errors, close } = await open()
    const ada = page.getByRole("link", { name: "@ada" })
    expect(await description(page, "@ada")).toBe("")
    await ada.hover()
    await settle(page)
    expect(await description(page, "@ada")).toContain("Ada Lovelace")
    expect((await ax(page, "button", "Follow"))[0]!.name).toBe("Follow")
    // The pointer moves from the link into the card without closing it.
    await page.locator("#demo-ada").hover()
    await settle(page)
    expect(await description(page, "@ada")).toContain("Ada Lovelace")
    expect(await page.locator("#demo-ada").isVisible()).toBe(true)
    await page.mouse.move(700, 600)
    await settle(page)
    expect(await description(page, "@ada")).toBe("")
    expect(await page.locator("#demo-ada").isVisible()).toBe(false)
    expect(errors).toEqual([])
    await close()
  })

  it("Tab opens it, Tab goes into the card, Enter follows, and Escape closes it", async () => {
    const { page, errors, close } = await open()
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "link", "@ada")
    expect(await description(page, "@ada")).toContain("Ada Lovelace")
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "button", "Follow")
    expect(await description(page, "@ada")).toContain("Ada Lovelace")
    await press(page, "Enter")
    await settle(page)
    expect(await status(page)).toBe("Following Ada Lovelace.")
    await press(page, "Escape")
    await settle(page)
    expect(await page.locator("#demo-ada").isVisible()).toBe(false)
    expect(await description(page, "@ada")).toBe("")
    // Closing hides the focused button. A view helper can't move focus, so
    // the browser drops it to the page body instead of the link.
    const f = await focused(page)
    expect(f).toEqual({ role: "none", name: "" })
    expect(errors).toEqual([])
    await close()
  })

  it("Escape with focus on the link closes it and leaves focus on the link", async () => {
    const { page, close } = await open()
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "link", "@ada")
    expect(await description(page, "@ada")).toContain("Ada Lovelace")
    await press(page, "Escape")
    await settle(page)
    expect(await page.locator("#demo-ada").isVisible()).toBe(false)
    await expectFocus(page, "link", "@ada")
    await close()
  })

  it("Enter on the link follows it", async () => {
    const { page, close } = await open()
    await press(page, "Tab")
    await settle(page)
    await press(page, "Enter")
    await settle(page)
    expect(await page.evaluate(() => location.hash)).toBe("#ada")
    await close()
  })

  it("a hover opens the second link's own card, under it and on screen at 390px", async () => {
    const { page, errors, close } = await open({ width: 390 })
    const grace = page.getByRole("link", { name: "@grace" })
    await grace.hover()
    await settle(page)
    expect(await description(page, "@grace")).toContain("Grace Hopper")
    expect(await description(page, "@ada")).toBe("")
    const l = (await grace.boundingBox())!
    const c = (await page.locator("#demo-grace").boundingBox())!
    expect(c.y).toBeGreaterThan(l.y + l.height - 1)
    expect(c.x).toBeGreaterThanOrEqual(0)
    expect(c.x + c.width).toBeLessThanOrEqual(390)
    expect(errors).toEqual([])
    await close()
  })
})
