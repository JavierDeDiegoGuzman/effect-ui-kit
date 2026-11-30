import { describe, expect, it } from "vitest"
import { ax, expectFocus, focused, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Drawer")

describe("Drawer in a browser", () => {
  it("opens as a modal, focuses the first switch, traps Tab, Escape closes and focus returns", async () => {
    const { page, errors, close } = await open()
    const trigger = page.getByRole("button", { name: "Open filters" })
    await trigger.focus()
    await press(page, "Enter")
    await settle(page)
    const drawer = (await ax(page, "dialog", "Filters"))[0]!
    expect(drawer.props.modal).toBe(true)
    expect(drawer.description).toBe("Narrow down the results.")
    await expectFocus(page, "switch", /In stock/)
    // The page behind is inert: the trigger is not in the tree.
    expect(await ax(page, "button", "Open filters")).toHaveLength(0)
    // Tab order: switches → Reset → Apply → ×, and never the page behind.
    await press(page, "Tab")
    await expectFocus(page, "switch", /Free shipping/)
    await press(page, "Tab", "Tab")
    await expectFocus(page, "button", "Reset")
    await press(page, "Tab", "Tab")
    await expectFocus(page, "button", "Close")
    // Past the last control the browser wraps back into the sheet (it may pass through its own UI first).
    await press(page, "Tab")
    const next = await focused(page)
    if (next.role !== "switch") await press(page, "Tab")
    await expectFocus(page, "switch", /In stock/)
    await press(page, "Escape")
    await settle(page)
    expect(await ax(page, "dialog")).toHaveLength(0)
    expect(await page.getByRole("status").textContent()).toBe("Filters closed.")
    await expectFocus(page, "button", "Open filters")
    expect(errors).toEqual([])
    await close()
  })

  it("Apply runs the footer action; a backdrop click closes", async () => {
    const { page, close } = await open()
    await page.getByRole("button", { name: "Open filters" }).click()
    await settle(page)
    await page.getByRole("button", { name: "Apply" }).click()
    await settle(page)
    expect(await page.getByRole("status").textContent()).toBe("Filters applied.")
    expect(await ax(page, "dialog")).toHaveLength(0)
    await expectFocus(page, "button", "Open filters")
    await page.getByRole("button", { name: "Open filters" }).click()
    await settle(page)
    await page.mouse.click(5, 5)
    await settle(page)
    expect(await ax(page, "dialog")).toHaveLength(0)
    expect(await page.getByRole("status").textContent()).toBe("Filters closed.")
    await close()
  })

  it("sits against its edge: right touches the right, bottom touches the bottom, left touches the left", async () => {
    const { page, close } = await open()
    const viewport = page.viewportSize()!
    await page.getByRole("button", { name: "Open filters" }).click()
    await settle(page)
    const right = (await page.getByRole("dialog", { name: "Filters" }).boundingBox())!
    expect(Math.abs(right.x + right.width - viewport.width)).toBeLessThanOrEqual(1)
    expect(right.y).toBe(0)
    expect(Math.abs(right.height - viewport.height)).toBeLessThanOrEqual(1)
    await press(page, "Escape")
    await settle(page)
    await page.getByRole("button", { name: "Open menu" }).click()
    await settle(page)
    await expectFocus(page, "link", "Overview")
    const left = (await page.getByRole("dialog", { name: "Menu" }).boundingBox())!
    expect(left.x).toBe(0)
    expect(Math.abs(left.y + left.height - viewport.height)).toBeLessThanOrEqual(1)
    await press(page, "Escape")
    await settle(page)
    await page.getByRole("button", { name: "Open sheet" }).click()
    await settle(page)
    const bottom = (await page.getByRole("dialog", { name: "Release notes" }).boundingBox())!
    expect(bottom.x).toBe(0)
    expect(Math.abs(bottom.x + bottom.width - viewport.width)).toBeLessThanOrEqual(1)
    expect(Math.abs(bottom.y + bottom.height - viewport.height)).toBeLessThanOrEqual(1)
    // The body scrolls on its own while the header and the footer stay visible.
    const body = page.locator(".ui-drawer-bottom .ui-drawer-body")
    expect(await body.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true)
    const header = (await page.getByRole("dialog", { name: "Release notes" }).locator(".ui-drawer-header").boundingBox())!
    await body.evaluate((el) => el.scrollTo({ top: 200 }))
    await settle(page)
    const headerAfter = (await page.getByRole("dialog", { name: "Release notes" }).locator(".ui-drawer-header").boundingBox())!
    expect(headerAfter.y).toBe(header.y)
    expect(await page.getByRole("button", { name: "Done" }).isVisible()).toBe(true)
    await press(page, "Escape")
    await settle(page)
    expect(await page.getByRole("status").textContent()).toBe("Sheet closed.")
    await close()
  })
})
