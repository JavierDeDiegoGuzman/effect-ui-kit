import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, useDemo } from "../../browser/harness.ts"

const open = useDemo("Meter")

const fillClass = async (page: Page, name: string) =>
  await page.getByRole("meter", { name }).locator(".ui-meter-fill").getAttribute("class") ?? ""

describe("Meter in a browser", () => {
  it("is a meter named by its label, with its range, value and visible value", async () => {
    const { page, errors, close } = await open()
    const meters = await ax(page, "meter", "Storage: plenty free")
    expect(meters).toHaveLength(1)
    expect(meters[0]!.props.valuemin).toBe(0)
    expect(meters[0]!.props.valuemax).toBe(100)
    const meter = page.getByRole("meter", { name: "Storage: plenty free" })
    expect(await meter.getAttribute("aria-valuenow")).toBe("30")
    expect(await page.getByText("30%", { exact: true }).isVisible()).toBe(true)
    expect(errors).toEqual([])
    await close()
  })

  it("min and max move the range and the percentage", async () => {
    const { page, close } = await open()
    const meter = page.getByRole("meter", { name: "Seats used" })
    expect(await meter.getAttribute("aria-valuemin")).toBe("0")
    expect(await meter.getAttribute("aria-valuemax")).toBe("25")
    expect(await meter.getAttribute("aria-valuenow")).toBe("18")
    expect(await page.getByText("72%", { exact: true }).isVisible()).toBe(true)
    await close()
  })

  it("colours the fill by the low, high and optimum zones", async () => {
    const { page, close } = await open()
    expect(await fillClass(page, "Storage: plenty free")).toContain("is-optimum")
    expect(await fillClass(page, "Storage: filling up")).toContain("is-warn")
    expect(await fillClass(page, "Storage: almost full")).toContain("is-danger")
    // With a high optimum, a high reading is the best one.
    expect(await fillClass(page, "Battery level")).toContain("is-optimum")
    await close()
  })
})
