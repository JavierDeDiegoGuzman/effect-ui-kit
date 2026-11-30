import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("DateInput")

type Page = Awaited<ReturnType<typeof open>>["page"]

const group = (page: Page, name: string) => page.getByRole("group", { name })
const segment = (page: Page, field: string, name: string) =>
  group(page, field).getByRole("spinbutton", { name })
const status = async (page: Page) => (await page.getByRole("status").textContent()) ?? ""
const activeId = (page: Page) => page.evaluate(() => document.activeElement?.id ?? "")

describe("DateInput in a browser", () => {
  it("is a named group with a spinbutton per part, in the locale's order", async () => {
    const { page, errors, close } = await open()
    const groups = await ax(page, "group", "Date of birth")
    expect(groups).toHaveLength(1)
    expect(groups[0]!.description).toBe(
      "Type 12252026 to fill it. Arrow keys step a part; Backspace clears."
    )
    const names = await group(page, "Date of birth").getByRole("spinbutton").evaluateAll((elements) =>
      elements.map((element) => element.getAttribute("aria-label"))
    )
    expect(names).toEqual(["Month", "Day", "Year"])
    const day = (await ax(page, "spinbutton", "Day"))[0]!
    expect(day.props.valuemin).toBe(1)
    expect(day.props.valuemax).toBe(31)
    expect(day.value).toBe(31)
    // The Spanish field writes the day first.
    const spanish = await group(page, "Spanish date").getByRole("spinbutton").evaluateAll((elements) =>
      elements.map((element) => element.getAttribute("aria-label"))
    )
    expect(spanish).toEqual(["Day", "Month", "Year"])
    expect(errors).toEqual([])
    await close()
  })

  it("fills the parts as you type, and reports the whole date", async () => {
    const { page, close } = await open()
    await segment(page, "Date of birth", "Month").focus()
    await page.keyboard.type("12252026")
    await settle(page)
    expect(await status(page)).toContain("Date of birth 2026-12-25")
    expect(await segment(page, "Date of birth", "Month").getAttribute("aria-valuenow")).toBe("12")
    expect(await segment(page, "Date of birth", "Day").getAttribute("aria-valuenow")).toBe("25")
    expect(await segment(page, "Date of birth", "Year").getAttribute("aria-valuenow")).toBe("2026")
    await close()
  })

  it("starts an empty part at today, and wraps a day at 31 back to 1", async () => {
    const { page, close } = await open()
    const day = segment(page, "Spanish date", "Day")
    await day.focus()
    await press(page, "ArrowUp")
    await settle(page)
    expect(await day.getAttribute("aria-valuenow")).toBe("30")

    const birthday = segment(page, "Date of birth", "Day")
    await birthday.focus()
    await press(page, "ArrowUp")
    await settle(page)
    expect(await birthday.getAttribute("aria-valuenow")).toBe("1")
    expect(await status(page)).toContain("Date of birth 2026-12-01")
    await close()
  })

  it("moves February 29 back to 28 when the year leaves the leap year", async () => {
    const { page, close } = await open()
    await segment(page, "Leap day", "Year").focus()
    await page.keyboard.type("2027")
    await settle(page)
    expect(await segment(page, "Leap day", "Day").getAttribute("aria-valuenow")).toBe("28")
    expect(await status(page)).toContain("Leap day 2027-02-28")
    await close()
  })

  it("moves between the parts with the left and right arrows", async () => {
    const { page, close } = await open()
    await segment(page, "Date of birth", "Month").focus()
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "spinbutton", "Day")
    expect(await activeId(page)).toBe("demo-dateinput-birthday/day")
    await press(page, "ArrowRight")
    await settle(page)
    expect(await activeId(page)).toBe("demo-dateinput-birthday/year")
    await press(page, "ArrowLeft")
    await settle(page)
    expect(await activeId(page)).toBe("demo-dateinput-birthday/day")
    await close()
  })

  it("clears a part with Backspace, then moves back a part", async () => {
    const { page, close } = await open()
    const day = segment(page, "Date of birth", "Day")
    await day.focus()
    await press(page, "Backspace")
    await settle(page)
    expect(await day.getAttribute("aria-valuenow")).toBeNull()
    expect(await status(page)).toContain("Date of birth empty")
    await press(page, "Backspace")
    await settle(page)
    expect(await activeId(page)).toBe("demo-dateinput-birthday/month")
    await close()
  })

  it("goes through the parts with Tab, then out of the field", async () => {
    const { page, close } = await open()
    await segment(page, "Date of birth", "Month").focus()
    await press(page, "Tab")
    await settle(page)
    expect(await activeId(page)).toBe("demo-dateinput-birthday/day")
    await press(page, "Tab")
    await settle(page)
    expect(await activeId(page)).toBe("demo-dateinput-birthday/year")
    await press(page, "Tab")
    await settle(page)
    // Out of the field: the Spanish field writes the day first.
    expect(await activeId(page)).toBe("demo-dateinput-spanish/day")
    await close()
  })

  it("shows an error and keeps a disabled field out of the Tab order", async () => {
    const { page, close } = await open()
    const deadline = await ax(page, "group", "Deadline")
    expect(deadline[0]!.description).toBe("Pick a date that has already happened.")
    const start = group(page, "Start date")
    const months = start.getByRole("spinbutton")
    expect(await months.first().getAttribute("tabindex")).toBeNull()
    expect((await ax(page, "spinbutton", "Month")).some((node) => node.props.disabled === true)).toBe(true)
    await close()
  })
})
