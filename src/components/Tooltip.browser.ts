import { expect, describe, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Tooltip")
const status = (page: import("playwright-core").Page) => page.getByRole("status").textContent()

describe("Tooltip in a browser", () => {
  it("a hover shows it and moving away hides it", async () => {
    const { page, errors, close } = await open()
    const bold = page.getByRole("button", { name: "Bold" })
    expect(await ax(page, "tooltip")).toHaveLength(0)
    await bold.hover()
    await settle(page)
    expect(await ax(page, "tooltip")).toHaveLength(1)
    expect((await ax(page, "tooltip"))[0]!.name).toBe("Bold")
    // The tooltip repeats the name, so it is not read again as a description.
    expect((await ax(page, "button", "Bold"))[0]!.description).toBe("")
    expect((await ax(page, "button", "Share"))[0]!.description).toBe("Anyone with the link can view")
    await page.mouse.move(700, 600)
    await settle(page)
    expect(await ax(page, "tooltip")).toHaveLength(0)
    expect(errors).toEqual([])
    await close()
  })

  it("Tab focus shows it, Escape hides it and focus stays on the button", async () => {
    const { page, close } = await open()
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "button", "Bold")
    expect((await ax(page, "tooltip"))[0]?.name).toBe("Bold")
    await press(page, "Escape")
    await settle(page)
    expect(await ax(page, "tooltip")).toHaveLength(0)
    await expectFocus(page, "button", "Bold")
    await close()
  })

  it("Tab moves the tooltip to the next button", async () => {
    const { page, close } = await open()
    await press(page, "Tab")
    await settle(page)
    expect((await ax(page, "tooltip"))[0]?.name).toBe("Bold")
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "button", "Italic")
    expect(await ax(page, "tooltip")).toHaveLength(1)
    expect((await ax(page, "tooltip"))[0]!.name).toBe("Italic")
    await press(page, "Tab")
    await settle(page)
    expect((await ax(page, "tooltip"))[0]?.name).toBe("Link")
    await close()
  })

  it("a click runs the action and leaves no tooltip behind once the pointer leaves", async () => {
    const { page, close } = await open()
    const link = page.getByRole("button", { name: "Link" })
    await link.hover()
    await settle(page)
    expect(await ax(page, "tooltip")).toHaveLength(1)
    await link.click()
    await settle(page)
    expect(await status(page)).toBe("Pressed Link, 1 time.")
    await page.mouse.move(700, 600)
    await settle(page)
    expect(await ax(page, "tooltip")).toHaveLength(0)
    await expectFocus(page, "button", "Link")
    await close()
  })

  it("the labelled button's tooltip opens below it, and a click on it runs its action", async () => {
    const { page, close } = await open()
    const share = page.getByRole("button", { name: "Share" })
    await share.hover()
    await settle(page)
    const t = (await share.boundingBox())!
    const b = (await page.locator("#demo-share").boundingBox())!
    expect(b.y).toBeGreaterThan(t.y + t.height - 1)
    await share.click()
    await settle(page)
    expect(await status(page)).toBe("Pressed Share, 1 time.")
    await close()
  })
})
