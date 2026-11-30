import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("TimeInput")

type Page = Awaited<ReturnType<typeof open>>["page"]

const group = (page: Page, name: string) => page.getByRole("group", { name })
const segment = (page: Page, field: string, name: string) =>
  group(page, field).getByRole("spinbutton", { name })
const status = async (page: Page) => (await page.getByRole("status").textContent()) ?? ""
const activeId = (page: Page) => page.evaluate(() => document.activeElement?.id ?? "")

describe("TimeInput in a browser", () => {
  it("is a named group with hour, minute and AM/PM parts on a 12-hour clock", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "group", "Meeting time")).toHaveLength(1)
    const names = await group(page, "Meeting time").getByRole("spinbutton").evaluateAll((elements) =>
      elements.map((element) => element.getAttribute("aria-label"))
    )
    expect(names).toEqual(["Hour", "Minute", "AM/PM"])
    const hour = (await ax(page, "spinbutton", "Hour"))[0]!
    expect(hour.props.valuemin).toBe(1)
    expect(hour.props.valuemax).toBe(12)
    const period = (await ax(page, "spinbutton", "AM/PM"))[0]!
    expect(period.props.valuemin).toBe(0)
    expect(period.props.valuemax).toBe(1)
    expect(period.value).toBe(0)
    expect(errors).toEqual([])
    await close()
  })

  it("takes hour, minute and AM/PM, and reports a 24-hour time", async () => {
    const { page, close } = await open()
    await segment(page, "Meeting time", "Hour").focus()
    await page.keyboard.type("0930P")
    await settle(page)
    expect(await status(page)).toContain("Meeting 21:30")
    expect(await segment(page, "Meeting time", "AM/PM").getAttribute("aria-valuetext")).toBe("PM")
    expect(await segment(page, "Meeting time", "Hour").getAttribute("aria-valuenow")).toBe("9")
    await close()
  })

  it("has no AM/PM part on a 24-hour clock, and takes a 24-hour time", async () => {
    const { page, close } = await open()
    expect(await group(page, "Closing time").getByRole("spinbutton", { name: "AM/PM" }).count()).toBe(0)
    await segment(page, "Closing time", "Hour").focus()
    await page.keyboard.type("2145")
    await settle(page)
    expect(await status(page)).toContain("Closing 21:45")
    expect(await segment(page, "Closing time", "Hour").getAttribute("aria-valuenow")).toBe("21")
    await close()
  })

  it("steps a part and switches AM and PM with A and P", async () => {
    const { page, close } = await open()
    const minute = segment(page, "Meeting time", "Minute")
    await minute.focus()
    await press(page, "ArrowUp")
    await settle(page)
    expect(await status(page)).toContain("Meeting 09:31")
    await press(page, "PageUp")
    await settle(page)
    expect(await status(page)).toContain("Meeting 09:46")
    const period = segment(page, "Meeting time", "AM/PM")
    await period.focus()
    await press(page, "P")
    await settle(page)
    expect(await status(page)).toContain("Meeting 21:46")
    await press(page, "a")
    await settle(page)
    expect(await status(page)).toContain("Meeting 09:46")
    await close()
  })

  it("goes through the parts with Tab, then out of the field", async () => {
    const { page, close } = await open()
    await segment(page, "Meeting time", "Hour").focus()
    await press(page, "Tab")
    await settle(page)
    expect(await activeId(page)).toBe("demo-timeinput-meeting/minute")
    await press(page, "Tab")
    await settle(page)
    expect(await activeId(page)).toBe("demo-timeinput-meeting/period")
    await press(page, "Tab")
    await settle(page)
    expect(await activeId(page)).toBe("demo-timeinput-closing/hour")
    await expectFocus(page, "spinbutton", "Hour")
    await close()
  })
})
