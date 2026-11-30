import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Field")

/** The accessible description Chromium computes, which the harness does not map. */
const described = async (page: Page, role: string, name: string) => {
  const cdp = await page.context().newCDPSession(page)
  const { nodes } = await cdp.send("Accessibility.getFullAXTree") as {
    nodes: Array<{ ignored: boolean; role?: { value: string }; name?: { value: string }; description?: { value: string } }>
  }
  await cdp.detach()
  return nodes.find((n) => !n.ignored && n.role?.value === role && n.name?.value === name)?.description?.value
}

describe("Field in a browser", () => {
  it("clicking a label focuses its control; the description describes it", async () => {
    const { page, errors, close } = await open()
    await page.locator('label[for="demo-department"]').click()
    await settle(page)
    await expectFocus(page, "combobox", "Department")
    expect(await described(page, "combobox", "Department")).toBe("Where you work.")

    await page.locator('label[for="demo-volume"]').click()
    await settle(page)
    await expectFocus(page, "slider", "Volume")
    expect(await described(page, "slider", "Volume")).toBe("Applies to every device.")

    expect(errors).toEqual([])
    await close()
  })

  it("an error makes the control invalid, and choosing a value clears it", async () => {
    const { page, close } = await open()
    const before = (await ax(page, "combobox", "Workspace"))[0]!
    expect(before.props.invalid).toBe("true")
    expect(await described(page, "combobox", "Workspace")).toBe("A team space. Pick a workspace to continue.")

    await page.getByLabel("Workspace").selectOption("acme")
    await settle(page)
    const after = (await ax(page, "combobox", "Workspace"))[0]!
    expect(after.props.invalid).toBe("false")
    expect(await described(page, "combobox", "Workspace")).toBe("A team space.")
    expect(await page.getByText("Pick a workspace to continue.").count()).toBe(0)
    await close()
  })

  it("a required field shows a star that the accessible name leaves out", async () => {
    const { page, close } = await open()
    const plan = (await ax(page, "combobox", "Plan"))[0]!
    expect(plan.name).toBe("Plan")
    expect(await page.locator(".ui-field-required").textContent()).toBe("*")
    await close()
  })

  it("a bare Label names a checkbox and clicking it checks the box", async () => {
    const { page, close } = await open()
    const updates = page.locator(".ui-field-checkbox")
    expect(await updates.isChecked()).toBe(false)
    expect(await ax(page, "checkbox", "Send me product updates")).toHaveLength(1)
    await page.locator('label[for="demo-updates"]').click()
    await settle(page)
    expect(await updates.isChecked()).toBe(true)
    await close()
  })
})
