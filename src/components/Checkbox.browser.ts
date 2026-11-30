import { describe, expect, it } from "vitest"
import type { Page } from "playwright-core"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Checkbox")

/**
 * Chromium's accessible description for a checkbox, which comes from
 * `aria-describedby`. The harness's `ax` keeps only the properties, and the
 * description is a field of the node, so it's read here.
 */
const accessibleDescription = async (page: Page, name: string): Promise<string | undefined> => {
  const cdp = await page.context().newCDPSession(page)
  const { nodes } = await cdp.send("Accessibility.getFullAXTree") as {
    nodes: Array<
      { role?: { value: string }; name?: { value: string }; description?: { value: string } }
    >
  }
  await cdp.detach()
  return nodes.find((node) => node.role?.value === "checkbox" && node.name?.value === name)?.description?.value
}

describe("Checkbox in a browser", () => {
  it("is a checkbox named by its label; Space and a click on the text toggle it", async () => {
    const { page, errors, close } = await open()
    expect((await ax(page, "checkbox", "Email me about product updates"))[0]!.props.checked).toBe("false")
    await page.getByRole("checkbox", { name: "Email me about product updates" }).focus()
    await expectFocus(page, "checkbox", "Email me about product updates")
    await press(page, "Space")
    await settle(page)
    expect((await ax(page, "checkbox", "Email me about product updates"))[0]!.props.checked).toBe("true")
    await page.getByText("Monthly summary", { exact: true }).click()
    await settle(page)
    expect((await ax(page, "checkbox", "Monthly summary"))[0]!.props.checked).toBe("false")
    expect(errors).toEqual([])
    await close()
  })

  it("a description and an error are read with the checkbox", async () => {
    const { page, close } = await open()
    expect(await accessibleDescription(page, "Usage analytics"))
      .toBe("Shares anonymous crash reports to help us fix bugs.")
    expect(await accessibleDescription(page, "Accept the terms"))
      .toBe("You agree to the terms of service and the privacy policy. You must accept the terms to continue.")
    expect((await ax(page, "checkbox", "Accept the terms"))[0]!.props.invalid).toBe("true")
    await page.getByText("Accept the terms", { exact: true }).click()
    await settle(page)
    expect((await ax(page, "checkbox", "Accept the terms"))[0]!.props.checked).toBe("true")
    expect((await ax(page, "checkbox", "Accept the terms"))[0]!.props.invalid).toBe("false")
    expect(await accessibleDescription(page, "Accept the terms"))
      .toBe("You agree to the terms of service and the privacy policy.")
    await close()
  })

  it("Tab moves through the boxes in order", async () => {
    const { page, close } = await open()
    await page.getByRole("checkbox", { name: "Email me about product updates" }).focus()
    await press(page, "Tab")
    await expectFocus(page, "checkbox", "Monthly summary")
    await press(page, "Tab")
    await expectFocus(page, "checkbox", "Select all")
    await press(page, "Tab")
    await expectFocus(page, "checkbox", "Photos")
    await close()
  })

  it("a mixed Select all is checked mixed, and a press checks every child", async () => {
    const { page, close } = await open()
    const selectAll = page.getByRole("checkbox", { name: "Select all" })
    expect((await ax(page, "checkbox", "Select all"))[0]!.props.checked).toBe("mixed")
    expect(await selectAll.evaluate((input: HTMLInputElement) => input.indeterminate)).toBe(true)
    await page.getByText("Select all", { exact: true }).click()
    await settle(page)
    expect((await ax(page, "checkbox", "Select all"))[0]!.props.checked).toBe("true")
    expect(await selectAll.evaluate((input: HTMLInputElement) => input.indeterminate)).toBe(false)
    for (const name of ["Photos", "Documents", "Messages"]) {
      expect((await ax(page, "checkbox", name))[0]!.props.checked).toBe("true")
    }
    await page.getByText("Photos", { exact: true }).click()
    await settle(page)
    expect((await ax(page, "checkbox", "Select all"))[0]!.props.checked).toBe("mixed")
    await page.getByText("Select all", { exact: true }).click()
    await settle(page)
    await page.getByText("Select all", { exact: true }).click()
    await settle(page)
    expect((await ax(page, "checkbox", "Select all"))[0]!.props.checked).toBe("false")
    for (const name of ["Photos", "Documents", "Messages"]) {
      expect((await ax(page, "checkbox", name))[0]!.props.checked).toBe("false")
    }
    await close()
  })

  it("a disabled checkbox is skipped by Tab and does not change on a click", async () => {
    const { page, close } = await open()
    expect((await ax(page, "checkbox", "Audit log"))[0]!.props.disabled).toBe(true)
    expect((await ax(page, "checkbox", "Early access"))[0]!.props.disabled).toBe(true)
    await page.getByRole("checkbox", { name: "Accept the terms" }).focus()
    await press(page, "Tab")
    expect((await ax(page, "checkbox", "Audit log"))[0]!.props.checked).toBe("true")
    const f = await page.evaluate(() => document.activeElement?.getAttribute("type"))
    expect(f).not.toBe("checkbox")
    // Playwright won't click the text of a disabled control, but a person can: it does nothing.
    await page.getByText("Audit log", { exact: true }).click({ force: true })
    await settle(page)
    expect((await ax(page, "checkbox", "Audit log"))[0]!.props.checked).toBe("true")
    await close()
  })
})
