import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Resizable")

const value = async (page: Awaited<ReturnType<typeof open>>["page"], name: string) =>
  Number(await page.getByRole("separator", { name }).getAttribute("aria-valuenow"))

const width = async (page: Awaited<ReturnType<typeof open>>["page"], id: string) =>
  (await page.locator(`#${id}`).boundingBox())!.width

describe("Resizable in a browser", () => {
  it("is a valued separator named by the panel before it", async () => {
    const { page, errors, close } = await open()
    const separators = await ax(page, "separator", "Resize Files")
    expect(separators).toHaveLength(1)
    expect(separators[0]!.props.valuemin).toBe(15)
    expect(separators[0]!.props.valuemax).toBe(50)
    expect(separators[0]!.value).toBe(30)
    expect(separators[0]!.props.orientation).toBe("vertical")
    expect(separators[0]!.props.controls).toBe("demo-files")
    const handle = page.getByRole("separator", { name: "Resize Files" })
    expect(await handle.getAttribute("aria-controls")).toBe("demo-files")
    // Panels side by side: the separator runs across the group.
    expect((await ax(page, "separator", "Resize Editor"))[0]!.props.orientation).toBe("horizontal")
    expect(await page.getByRole("separator", { name: /^Resize / }).count()).toBe(4)
    expect(errors).toEqual([])
    await close()
  })

  it("ArrowRight grows the panel by a step; Shift by two; Home and End go to the bounds", async () => {
    const { page, close } = await open()
    const handle = page.getByRole("separator", { name: "Resize Files" })
    await handle.focus()
    await expectFocus(page, "separator", "Resize Files")

    const group = (await page.locator("#demo-sidebar").boundingBox())!
    const before = await width(page, "demo-files")
    await press(page, "ArrowRight")
    await settle(page)
    expect(await value(page, "Resize Files")).toBe(35)
    const after = await width(page, "demo-files")
    expect(after - before).toBeCloseTo((group.width - 2) * 0.05, 0)

    await press(page, "Shift+ArrowRight")
    await settle(page)
    expect(await value(page, "Resize Files")).toBe(45)

    await press(page, "Home")
    await settle(page)
    expect(await value(page, "Resize Files")).toBe(15)
    await press(page, "End")
    await settle(page)
    expect(await value(page, "Resize Files")).toBe(50)

    // A key across the axis is left to the page, not the handle.
    await press(page, "ArrowUp")
    await settle(page)
    expect(await value(page, "Resize Files")).toBe(50)
    await close()
  })

  it("Enter collapses the collapsible panel and restores its previous size", async () => {
    const { page, close } = await open()
    await page.getByRole("separator", { name: "Resize Files" }).focus()
    await press(page, "ArrowRight")
    await settle(page)
    expect(await value(page, "Resize Files")).toBe(35)

    await press(page, "Enter")
    await settle(page)
    expect(await value(page, "Resize Files")).toBe(0)
    expect(await width(page, "demo-files")).toBe(0)
    expect(await page.locator("#demo-files").getAttribute("aria-hidden")).toBe("true")

    await press(page, "Enter")
    await settle(page)
    expect(await value(page, "Resize Files")).toBe(35)
    expect(await page.locator("#demo-files").getAttribute("aria-hidden")).toBeNull()
    await close()
  })

  it("Tab moves from handle to handle", async () => {
    const { page, close } = await open()
    await page.getByRole("separator", { name: "Resize Folders" }).focus()
    await press(page, "Tab")
    await expectFocus(page, "separator", "Resize Inbox")
    await press(page, "Shift+Tab")
    await expectFocus(page, "separator", "Resize Folders")
    await close()
  })

  it("dragging a handle moves the boundary with the pointer", async () => {
    const { page, close } = await open()
    const handle = page.getByRole("separator", { name: "Resize Files" })
    const box = (await handle.boundingBox())!
    const group = (await page.locator("#demo-sidebar").boundingBox())!
    const from = box.x + box.width / 2
    const middle = box.y + box.height / 2
    await page.mouse.move(from, middle)
    await page.mouse.down()
    await page.mouse.move(from + 40, middle, { steps: 8 })
    await page.mouse.up()
    await settle(page)
    expect(await value(page, "Resize Files")).toBeCloseTo(30 + 40 / (group.width - 2) * 100, 0)
    await close()
  })

  it("a vertical handle drags up and down", async () => {
    const { page, close } = await open()
    const handle = page.getByRole("separator", { name: "Resize Editor" })
    const box = (await handle.boundingBox())!
    const group = (await page.locator("#demo-split").boundingBox())!
    const x = box.x + box.width / 2
    const from = box.y + box.height / 2
    await page.mouse.move(x, from)
    await page.mouse.down()
    await page.mouse.move(x, from - 30, { steps: 6 })
    await page.mouse.up()
    await settle(page)
    expect(await value(page, "Resize Editor")).toBeCloseTo(60 - 30 / (group.height - 2) * 100, 0)
    await close()
  })
})
