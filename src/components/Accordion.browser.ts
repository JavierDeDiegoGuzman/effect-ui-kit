import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Accordion")

const summary = (page: Page, name: string) => page.locator("summary", { hasText: name })

const expanded = async (page: Page, role: string, name: string) =>
  (await ax(page, role, name))[0]!.props.expanded

describe("Accordion in a browser", () => {
  it("single: one open at a time, Enter and Space toggle, and Tab walks summary, content, summary", async () => {
    const { page, errors, close } = await open()
    expect(await expanded(page, "DisclosureTriangleGrouped", "How long does shipping take?")).toBe(true)
    expect(await expanded(page, "DisclosureTriangleGrouped", "What is your return policy?")).toBe(false)
    await summary(page, "How long does shipping take?").focus()
    await expectFocus(page, "DisclosureTriangleGrouped", "How long does shipping take?")
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "link", "Contact support")
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "DisclosureTriangleGrouped", "What is your return policy?")
    await press(page, "Enter")
    await settle(page)
    expect(await expanded(page, "DisclosureTriangleGrouped", "What is your return policy?")).toBe(true)
    expect(await expanded(page, "DisclosureTriangleGrouped", "How long does shipping take?")).toBe(false)
    await press(page, "Space")
    await settle(page)
    expect(await expanded(page, "DisclosureTriangleGrouped", "What is your return policy?")).toBe(false)
    expect(await page.locator("[role=status]").textContent()).toBe("FAQ: none. Sections: notifications.")
    await summary(page, "How long does shipping take?").click()
    await settle(page)
    expect(await expanded(page, "DisclosureTriangleGrouped", "How long does shipping take?")).toBe(true)
    expect(errors).toEqual([])
    await close()
  })

  it("multiple: items open independently, and a disabled one stays closed", async () => {
    const { page, errors, close } = await open()
    expect(await expanded(page, "DisclosureTriangle", "Notification settings")).toBe(true)
    await summary(page, "Privacy and security").click()
    await settle(page)
    expect(await expanded(page, "DisclosureTriangle", "Privacy and security")).toBe(true)
    expect(await expanded(page, "DisclosureTriangle", "Notification settings")).toBe(true)
    await summary(page, "Notification settings").click()
    await settle(page)
    expect(await expanded(page, "DisclosureTriangle", "Notification settings")).toBe(false)
    expect(await expanded(page, "DisclosureTriangle", "Privacy and security")).toBe(true)
    const billing = (await ax(page, "DisclosureTriangle", "Billing is not available on this plan"))[0]!
    expect(billing.props.disabled).toBe(true)
    expect(billing.props.focusable).toBe(true)
    await summary(page, "Billing is not available on this plan").click()
    await settle(page)
    expect(await expanded(page, "DisclosureTriangle", "Billing is not available on this plan")).toBe(false)
    expect(await page.getByText("Update your payment method and download past invoices.").isVisible()).toBe(false)
    expect(errors).toEqual([])
    await close()
  })
})
