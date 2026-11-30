import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Calendar")

const status = (page: Page, id: string) => page.locator(`#${id}`).textContent()

describe("Calendar in a browser", () => {
  it("is a grid named by its month, and Tab lands on the selected day", async () => {
    const { page, errors, close } = await open()
    // The single and range calendars both show December 2026; the Spanish one, diciembre.
    expect(await ax(page, "grid", "December 2026")).toHaveLength(2)
    expect(await ax(page, "grid", /diciembre/)).toHaveLength(1)
    expect((await ax(page, "grid", "December 2026"))[1]!.props.multiselectable).toBe(true)

    const single = page.locator("#demo-calendar-single")
    await single.getByRole("button", { name: "Previous month" }).focus()
    await press(page, "Tab", "Tab")
    await expectFocus(page, "button", "Wednesday, December 2, 2026")
    expect(errors).toEqual([])
    await close()
  })

  it("moves focus with the arrows, turns the page, and selects with Enter", async () => {
    const { page, errors, close } = await open()
    const single = page.locator("#demo-calendar-single")
    await single.getByRole("button", { name: "Previous month" }).focus()
    await press(page, "Tab", "Tab")

    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Thursday, December 3, 2026")
    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "button", "Thursday, December 10, 2026")
    await press(page, "ArrowUp")
    await settle(page)
    await expectFocus(page, "button", "Thursday, December 3, 2026")
    await press(page, "Home")
    await settle(page)
    await expectFocus(page, "button", "Monday, November 30, 2026")

    // The grid turned to November with the focus.
    await expect(single.locator("h2").textContent()).resolves.toBe("November 2026")
    await press(page, "PageDown")
    await settle(page)
    await expect(single.locator("h2").textContent()).resolves.toBe("December 2026")
    await expectFocus(page, "button", "Wednesday, December 30, 2026")
    // 30 January is past max (10 January), so the key stops at the 10th.
    await press(page, "PageDown")
    await settle(page)
    await expect(single.locator("h2").textContent()).resolves.toBe("January 2027")
    await expectFocus(page, "button", "Sunday, January 10, 2027")
    expect(await ax(page, "grid", "January 2027")).toHaveLength(1)

    await press(page, "PageUp")
    await settle(page)
    await expect(single.locator("h2").textContent()).resolves.toBe("December 2026")
    await expectFocus(page, "button", "Thursday, December 10, 2026")
    await press(page, "Enter")
    await settle(page)
    await expect(status(page, "demo-calendar-single-status")).resolves.toBe("Selected: 2026-12-10")
    expect(errors).toEqual([])
    await close()
  })

  it("won't select a disabled day, and selects on a click", async () => {
    const { page, close } = await open()
    const single = page.locator("#demo-calendar-single")
    // 8 and 9 December are disabled: press them and the value stays.
    await single.getByRole("button", { name: "Tuesday, December 8, 2026" }).click({ force: true })
    await settle(page)
    await expect(status(page, "demo-calendar-single-status")).resolves.toBe("Selected: 2026-12-02")
    expect(await single.getByRole("button", { name: "Tuesday, December 8, 2026" }).getAttribute("aria-disabled")).toBe("true")

    await single.getByRole("button", { name: "Saturday, December 5, 2026" }).click()
    await settle(page)
    await expect(status(page, "demo-calendar-single-status")).resolves.toBe("Selected: 2026-12-05")
    const selected = single.locator("td[aria-selected='true']")
    expect(await selected.count()).toBe(1)
    await expect(selected.locator("button").getAttribute("aria-label")).resolves.toBe("Saturday, December 5, 2026")
    await close()
  })

  it("Previous and Next change the month, and stop at max", async () => {
    const { page, close } = await open()
    const single = page.locator("#demo-calendar-single")
    await single.getByRole("button", { name: "Next month" }).click()
    await settle(page)
    await expect(single.locator("h2").textContent()).resolves.toBe("January 2027")
    await expect(single.getByRole("button", { name: "Next month" }).isDisabled()).resolves.toBe(true)
    await single.getByRole("button", { name: "Previous month" }).click()
    await settle(page)
    await expect(single.locator("h2").textContent()).resolves.toBe("December 2026")
    await expect(single.getByRole("button", { name: "Next month" }).isDisabled()).resolves.toBe(false)
    await close()
  })

  it("two presses pick a range", async () => {
    const { page, errors, close } = await open()
    const range = page.locator("#demo-calendar-range")
    await expect(status(page, "demo-calendar-range-status")).resolves.toBe("Range: 2026-12-08 → 2026-12-12")

    await range.getByRole("button", { name: "Wednesday, December 16, 2026" }).click()
    await settle(page)
    await expect(status(page, "demo-calendar-range-status")).resolves.toBe("Range: 2026-12-16 → choose an end")
    await range.getByRole("button", { name: "Sunday, December 20, 2026" }).click()
    await settle(page)
    await expect(status(page, "demo-calendar-range-status")).resolves.toBe("Range: 2026-12-16 → 2026-12-20")
    // The days between the two ends are a band of three, and five cells are selected.
    expect(await range.locator("td.is-range-middle").count()).toBe(3)
    expect(await range.locator("td[aria-selected='true']").count()).toBe(5)
    expect(errors).toEqual([])
    await close()
  })

  it("the Spanish calendar starts on Monday, and Tab lands on today", async () => {
    const { page, close } = await open()
    const spanish = page.locator("#demo-calendar-spanish")
    await expect(spanish.locator("thead th abbr").first().textContent()).resolves.toMatch(/^lun/i)
    await expect(spanish.locator("h2").textContent()).resolves.toMatch(/^diciembre/)

    await spanish.getByRole("button", { name: "Previous month" }).focus()
    await press(page, "Tab", "Tab")
    expect(await ax(page, "button", /^miércoles, 2 de diciembre de 2026$/)).toHaveLength(1)
    await expectFocus(page, "button", /^miércoles, 2 de diciembre de 2026$/)
    await close()
  })
})
