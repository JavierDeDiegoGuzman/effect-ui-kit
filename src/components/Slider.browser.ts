import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Slider")

const valueOf = async (page: Awaited<ReturnType<typeof open>>["page"], name: string) =>
  await page.getByRole("slider", { name }).inputValue()

const shownValue = async (page: Awaited<ReturnType<typeof open>>["page"], name: string) =>
  await page.getByRole("slider", { name }).evaluate((element) =>
    element.closest(".ui-field")?.querySelector(".ui-slider-value")?.textContent ?? ""
  )

describe("Slider in a browser", () => {
  it("is a slider named by its label, with its value, min and max", async () => {
    const { page, errors, close } = await open()
    const sliders = await ax(page, "slider", "Volume")
    expect(sliders).toHaveLength(1)
    expect(sliders[0]!.description).toBe("How loud notifications play.")
    expect(sliders[0]!.props.valuemin).toBe(0)
    expect(sliders[0]!.props.valuemax).toBe(100)
    expect(sliders[0]!.props.valuetext).toBe("40")
    const volume = page.getByRole("slider", { name: "Volume" })
    expect(await volume.getAttribute("aria-valuetext")).toBe("40 %")
    expect(await shownValue(page, "Volume")).toBe("40 %")
    expect(errors).toEqual([])
    await close()
  })

  it("steps with the arrow keys, Page Up and Down, and jumps with Home and End", async () => {
    const { page, close } = await open()
    await page.getByRole("slider", { name: "Volume" }).focus()
    await expectFocus(page, "slider", "Volume")
    await press(page, "ArrowRight")
    await settle(page)
    expect(await valueOf(page, "Volume")).toBe("41")
    expect(await shownValue(page, "Volume")).toBe("41 %")
    await press(page, "PageUp")
    await settle(page)
    expect(await valueOf(page, "Volume")).toBe("51")
    await press(page, "PageDown")
    await settle(page)
    expect(await valueOf(page, "Volume")).toBe("41")
    await press(page, "Home")
    await settle(page)
    expect(await valueOf(page, "Volume")).toBe("0")
    await press(page, "End")
    await settle(page)
    expect(await valueOf(page, "Volume")).toBe("100")
    await close()
  })

  it("a click on the track moves the value there and focuses the thumb", async () => {
    const { page, close } = await open()
    const rating = page.getByRole("slider", { name: "Rating" })
    const box = (await rating.boundingBox())!
    await page.mouse.click(box.x + box.width * 0.75, box.y + box.height / 2)
    await settle(page)
    await expectFocus(page, "slider", "Rating")
    const value = Number(await valueOf(page, "Rating"))
    expect(value).toBeGreaterThanOrEqual(7)
    expect(value).toBeLessThanOrEqual(8)
    expect(await rating.getAttribute("aria-valuetext")).toBe(`${value} of 10`)
    await close()
  })

  it("names both range thumbs and keeps them from crossing", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "group", "Price")).toHaveLength(1)
    const min = page.getByRole("slider", { name: "Minimum price" })
    const max = page.getByRole("slider", { name: "Maximum price" })
    expect(await min.getAttribute("aria-valuetext")).toBe("40 €")
    expect(await max.getAttribute("aria-valuetext")).toBe("160 €")
    await max.focus()
    await expectFocus(page, "slider", "Maximum price")
    await press(page, "Home")
    await settle(page)
    expect(await valueOf(page, "Minimum price")).toBe("40")
    expect(await valueOf(page, "Maximum price")).toBe("40")
    await min.focus()
    await press(page, "End")
    await settle(page)
    expect(await valueOf(page, "Minimum price")).toBe("40")
    expect(await valueOf(page, "Maximum price")).toBe("40")
    expect(errors).toEqual([])
    await close()
  })

  it("drags the upper range thumb, and stops it at the lower one", async () => {
    const { page, close } = await open()
    const max = page.getByRole("slider", { name: "Maximum price" })
    const box = (await max.boundingBox())!
    const from = box.x + 8 + (box.width - 16) * 0.8
    await page.mouse.move(from, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.1, box.y + box.height / 2, { steps: 8 })
    await page.mouse.up()
    await settle(page)
    expect(await valueOf(page, "Minimum price")).toBe("40")
    expect(await valueOf(page, "Maximum price")).toBe("40")
    await close()
  })

  it("fills between the two range thumbs", async () => {
    const { page, close } = await open()
    const rail = (await page.locator(".ui-range-slider-rail").boundingBox())!
    const fill = (await page.locator(".ui-range-slider-fill").boundingBox())!
    expect(fill.x - rail.x).toBeCloseTo(rail.width * 0.2, 0)
    expect(fill.width).toBeCloseTo(rail.width * 0.6, 0)
    await close()
  })

  it("leaves a disabled slider out of the Tab order", async () => {
    const { page, close } = await open()
    await page.getByRole("slider", { name: "Maximum price" }).focus()
    await press(page, "Tab")
    await expectFocus(page, "slider", "Boost")
    expect((await ax(page, "slider", "Brightness"))[0]!.props.disabled).toBe(true)
    await close()
  })
})
