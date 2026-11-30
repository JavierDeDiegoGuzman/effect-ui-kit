import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("DatePicker")

const field = (page: Page) => page.getByRole("textbox", { name: "Appointment" })
const trigger = (page: Page) => page.getByRole("button", { name: "Choose date" }).first()
const status = (page: Page, id: string) => page.locator(`#${id}`).textContent()
const dialog = (page: Page) => ax(page, "dialog", "Choose date")

describe("DatePicker in a browser", () => {
  it("is a textbox named by its label, and typing commits the date", async () => {
    const { page, errors, close } = await open()
    const textbox = await ax(page, "textbox", "Appointment")
    expect(textbox).toHaveLength(1)
    expect(textbox[0]!.value).toBe("Dec 12, 2026")

    await field(page).fill("12/25/2026")
    await press(page, "Enter")
    await settle(page)
    await expect(status(page, "demo-datepicker-appointment-status")).resolves.toBe("Appointment: 2026-12-25")
    await expect(field(page).inputValue()).resolves.toBe("Dec 25, 2026")
    expect(errors).toEqual([])
    await close()
  })

  it("the button opens a dialog with a grid, and Tab enters it on the selected day", async () => {
    const { page, errors, close } = await open()
    await trigger(page).click()
    await settle(page)
    expect(await dialog(page)).toHaveLength(1)
    expect(await ax(page, "grid", /December 2026/)).toHaveLength(1)
    // The days belong to the Calendar child, so the parent can't move focus
    // onto one when the popup opens: focus stays on the button. Tab goes to
    // the calendar's month button (Previous is disabled at min), then to the
    // day with the tab stop.
    await expectFocus(page, "button", "Choose date")
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "button", "Next month")
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "button", "Saturday, December 12, 2026")
    expect(errors).toEqual([])
    await close()
  })

  it("Enter on a day picks it, closes the popup and focuses the field", async () => {
    const { page, close } = await open()
    await trigger(page).click()
    await settle(page)
    await press(page, "Tab", "Tab")
    await settle(page)
    await expectFocus(page, "button", "Saturday, December 12, 2026")
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Sunday, December 13, 2026")
    await press(page, "Enter")
    await settle(page)
    await expect(status(page, "demo-datepicker-appointment-status")).resolves.toBe("Appointment: 2026-12-13")
    expect(await dialog(page)).toHaveLength(0)
    await expectFocus(page, "textbox", "Appointment")
    await expect(field(page).inputValue()).resolves.toBe("Dec 13, 2026")
    await close()
  })

  it("Escape closes the popup", async () => {
    const { page, close } = await open()
    await trigger(page).click()
    await settle(page)
    expect(await dialog(page)).toHaveLength(1)
    await press(page, "Escape")
    await settle(page)
    expect(await dialog(page)).toHaveLength(0)
    await close()
  })

  it("Alt+ArrowDown opens the popup", async () => {
    const { page, close } = await open()
    await field(page).focus()
    await press(page, "Alt+ArrowDown")
    await settle(page)
    expect(await dialog(page)).toHaveLength(1)
    await close()
  })

  it("refuses a typed date past max and shows the value again", async () => {
    const { page, close } = await open()
    await field(page).fill("02/15/2027")
    await press(page, "Enter")
    await settle(page)
    await expect(status(page, "demo-datepicker-appointment-status")).resolves.toBe("Appointment: 2026-12-12")
    await expect(field(page).inputValue()).resolves.toBe("Dec 12, 2026")
    await close()
  })

  it("reads a Spanish date and shows it in Spanish", async () => {
    const { page, errors, close } = await open()
    const spanish = page.getByRole("textbox", { name: "Fecha de la cita" })
    await expect(spanish.inputValue()).resolves.toBe("24 dic 2026")
    await spanish.fill("25 dic 2026")
    await press(page, "Enter")
    await settle(page)
    await expect(status(page, "demo-datepicker-spanish-status")).resolves.toBe("Fecha: 2026-12-25")
    await expect(spanish.inputValue()).resolves.toBe("25 dic 2026")
    expect(errors).toEqual([])
    await close()
  })
})
