import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Tabs")

describe("Tabs in a browser", () => {
  it("is a named tablist with one tab stop; arrows pick and move focus, skipping disabled", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "tablist", "Settings")).toHaveLength(1)
    expect((await ax(page, "tab", "Account"))[0]!.props.selected).toBe(true)

    await page.getByRole("tab", { name: "Account" }).focus()
    await expectFocus(page, "tab", "Account")
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "tab", "Password")
    expect((await ax(page, "tab", "Password"))[0]!.props.selected).toBe(true)
    await expect(page.getByRole("tabpanel", { name: "Password" }).textContent()).resolves.toMatch(/Change your password/)

    // Billing is disabled: the next arrow skips it.
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "tab", "Team")
    await press(page, "Home")
    await settle(page)
    await expectFocus(page, "tab", "Account")
    await press(page, "ArrowLeft")
    await settle(page)
    await expectFocus(page, "tab", "Team")

    // Tab leaves the list for the panel: one tab stop.
    await press(page, "Tab")
    await expectFocus(page, "tabpanel", "Team")
    expect(errors).toEqual([])
    await close()
  })

  it("clicking a tab shows its panel", async () => {
    const { page, close } = await open()
    await page.getByRole("tab", { name: "Source" }).click()
    await settle(page)
    expect(await page.getByRole("tabpanel", { name: "Source" }).isVisible()).toBe(true)
    expect(await page.getByRole("tabpanel", { name: "Preview" }).count()).toBe(0)
    await close()
  })
})
