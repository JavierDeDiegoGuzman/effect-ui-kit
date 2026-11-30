import { describe, expect, it } from "vitest"
import { ax, expectFocus, focused, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Dialog")

describe("Dialog in a browser", () => {
  it("opens as a modal, focuses the first field, traps Tab, Escape closes and focus returns", async () => {
    const { page, errors, close } = await open()
    const trigger = page.getByRole("button", { name: "Rename Notes.md" })
    await trigger.focus()
    await press(page, "Enter")
    await settle(page)
    const dialog = (await ax(page, "dialog", "Rename file"))[0]!
    expect(dialog.props.modal).toBe(true)
    expect(dialog.props.describedby ?? "").toBeDefined()
    await expectFocus(page, "textbox", "Name")
    // The page behind is inert: the trigger is not in the tree.
    expect(await ax(page, "button", "Delete file")).toHaveLength(0)
    // Tab order: field → Cancel → Save → ×, and never the page behind.
    await press(page, "Tab")
    await expectFocus(page, "button", "Cancel")
    await press(page, "Tab", "Tab")
    await expectFocus(page, "button", "Close")
    // Past the last control the browser wraps back into the dialog (it may pass through its own UI first).
    await press(page, "Tab")
    const next = await focused(page)
    if (next.role !== "textbox") await press(page, "Tab")
    await expectFocus(page, "textbox", "Name")
    await press(page, "Escape")
    await settle(page)
    expect(await ax(page, "dialog")).toHaveLength(0)
    expect(await page.getByRole("status").textContent()).toBe("Rename cancelled.")
    await expectFocus(page, "button", "Rename Notes.md")
    expect(errors).toEqual([])
    await close()
  })

  it("typing and Save change the page; a backdrop click closes", async () => {
    const { page, close } = await open()
    await page.getByRole("button", { name: "Rename Notes.md" }).click()
    await settle(page)
    await page.getByRole("textbox", { name: "Name" }).fill("Plan.md")
    await page.getByRole("button", { name: "Save" }).click()
    await settle(page)
    expect(await page.getByRole("button", { name: "Rename Plan.md" }).count()).toBe(1)
    await page.getByRole("button", { name: "Rename Plan.md" }).click()
    await settle(page)
    await page.mouse.click(5, 5)
    await settle(page)
    expect(await ax(page, "dialog")).toHaveLength(0)
    await close()
  })

  it("the alert dialog is an alertdialog; a backdrop click does not close it, Escape does", async () => {
    const { page, close } = await open()
    await page.getByRole("button", { name: "Delete file" }).click()
    await settle(page)
    expect(await ax(page, "alertdialog", "Delete Notes.md?")).toHaveLength(1)
    await expectFocus(page, "button", "Cancel")
    await page.mouse.click(5, 5)
    await settle(page)
    expect(await ax(page, "alertdialog")).toHaveLength(1)
    await press(page, "Escape")
    await settle(page)
    expect(await ax(page, "alertdialog")).toHaveLength(0)
    await expectFocus(page, "button", "Delete file")
    await close()
  })
})
