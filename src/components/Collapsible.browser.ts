import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Collapsible")

const summary = (page: Page, name: string) => page.locator("summary", { hasText: name })

const expanded = async (page: Page, name: string) =>
  (await ax(page, "DisclosureTriangle", name))[0]!.props.expanded

describe("Collapsible in a browser", () => {
  it("is a disclosure named by its summary; Enter, Space and click toggle it", async () => {
    const { page, errors, close } = await open()
    expect(await expanded(page, "Show advanced settings")).toBe(true)
    await summary(page, "Show advanced settings").focus()
    await expectFocus(page, "DisclosureTriangle", "Show advanced settings")
    await press(page, "Enter")
    await settle(page)
    expect(await expanded(page, "Show advanced settings")).toBe(false)
    expect(await page.getByText("Debug", { exact: true }).isVisible()).toBe(false)
    await press(page, "Space")
    await settle(page)
    expect(await expanded(page, "Show advanced settings")).toBe(true)
    expect(await page.getByText("Sync", { exact: true }).isVisible()).toBe(true)
    await summary(page, "Show advanced settings").click()
    await settle(page)
    expect(await expanded(page, "Show advanced settings")).toBe(false)
    expect(await page.locator("[role=status]").textContent()).toBe("Advanced settings: closed")
    expect(errors).toEqual([])
    await close()
  })

  it("opens its content to Tab; a disabled one stays focusable, says so and does not open", async () => {
    const { page, errors, close } = await open()
    await summary(page, "Show advanced settings").focus()
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "switch", "Debug")
    await press(page, "Tab")
    await expectFocus(page, "switch", /^Sync/)
    // The disabled one is still reachable, so people can find it; Enter does nothing.
    await press(page, "Tab")
    await expectFocus(page, "DisclosureTriangle", "Gift options are not available on this plan")
    await press(page, "Enter")
    await settle(page)
    expect(await expanded(page, "Gift options are not available on this plan")).toBe(false)
    await press(page, "Tab")
    await expectFocus(page, "button", "Reset to defaults")
    expect((await ax(page, "DisclosureTriangle", "Gift options are not available on this plan"))[0]!.props.disabled).toBe(true)
    await summary(page, "Gift options").click()
    await settle(page)
    expect(await expanded(page, "Gift options are not available on this plan")).toBe(false)
    expect(await page.getByText("Add a gift message and wrapping.").isVisible()).toBe(false)
    expect(errors).toEqual([])
    await close()
  })
})
