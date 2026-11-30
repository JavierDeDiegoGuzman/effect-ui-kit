import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Waterfall")

describe("Waterfall in a browser", () => {
  it("is a named treegrid of rows that report their level, expanded and selected state", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "treegrid", "Page load")).toHaveLength(1)
    const document = (await ax(page, "row", "Document"))[0]!
    expect(document.props.level).toBe(1)
    expect(document.props.expanded).toBe(true)
    expect(document.props.selected).toBe(false)
    const styles = (await ax(page, "row", "styles.css"))[0]!
    expect(styles.props.level).toBe(2)
    expect(styles.props.expanded).toBeUndefined()
    expect(styles.props.selected).toBe(false)
    expect(errors).toEqual([])
    await close()
  })

  it("Tab lands on the first row; Down and Up walk the rows, Right opens and enters, Left goes back", async () => {
    const { page, errors, close } = await open()
    await press(page, "Tab")
    await expectFocus(page, "row", "Document")

    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "row", "styles.css")
    await press(page, "ArrowUp")
    await settle(page)
    await expectFocus(page, "row", "Document")

    await press(page, "ArrowDown", "ArrowDown")
    await settle(page)
    await expectFocus(page, "row", "app.js")

    // app.js is closed: Right opens it, and its child shows.
    expect(await page.getByRole("row", { name: "chunk.js" }).count()).toBe(0)
    await press(page, "ArrowRight")
    await settle(page)
    expect(await page.getByRole("row", { name: "chunk.js" }).count()).toBe(1)
    expect((await ax(page, "row", "app.js"))[0]!.props.expanded).toBe(true)
    await expectFocus(page, "row", "app.js")

    // Right again enters its first child.
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "row", "chunk.js")
    await press(page, "ArrowLeft")
    await settle(page)
    await expectFocus(page, "row", "app.js")

    // Left on an open span closes it.
    await press(page, "ArrowLeft")
    await settle(page)
    expect(await page.getByRole("row", { name: "chunk.js" }).count()).toBe(0)
    await expectFocus(page, "row", "app.js")

    await press(page, "Home")
    await settle(page)
    await expectFocus(page, "row", "Document")
    await press(page, "End")
    await settle(page)
    await expectFocus(page, "row", "hero.jpg")
    expect(errors).toEqual([])
    await close()
  })

  it("Enter selects the focused row and the status line follows", async () => {
    const { page, close } = await open()
    const status = page.getByRole("status").first()
    expect(await status.textContent()).toContain("No span selected")
    await press(page, "Tab")
    await press(page, "ArrowDown", "ArrowDown", "ArrowDown")
    await settle(page)
    await expectFocus(page, "row", "fonts.woff2")
    await press(page, "Enter")
    await settle(page)
    expect(await status.textContent()).toContain("Selected: fonts.woff2")
    expect((await ax(page, "row", "fonts.woff2"))[0]!.props.selected).toBe(true)
    await close()
  })

  it("a click selects a row, and the axis puts a span that starts at half the total at half the cell", async () => {
    const { page, close } = await open()
    const row = page.getByRole("row", { name: "db.orders" })
    const cell = row.getByRole("gridcell", { name: /starts at 200 ms, lasts 120 ms/ })
    expect(await cell.count()).toBe(1)
    const bar = row.locator(".ui-waterfall-bar")
    const barBox = await bar.boundingBox()
    const cellBox = await cell.boundingBox()
    expect(barBox).not.toBeNull()
    expect(cellBox).not.toBeNull()
    // The API trace runs to 400 ms, so db.orders starts at 50% of the axis.
    expect((barBox!.x - cellBox!.x) / cellBox!.width).toBeCloseTo(0.5, 1)
    expect(barBox!.width / cellBox!.width).toBeCloseTo(0.3, 1)

    await row.click()
    await settle(page)
    await expectFocus(page, "row", "db.orders")
    expect(await page.getByRole("status").nth(1).textContent()).toContain("Selected: db.orders")
    await close()
  })

  it("fits a narrow screen: the waterfall scrolls sideways instead of overflowing the page", async () => {
    const { page, close } = await open({ width: 390 })
    const wrapper = page.locator(".ui-waterfall").first()
    const box = await wrapper.boundingBox()
    expect(box!.width).toBeLessThanOrEqual(390)
    const overflows = await wrapper.evaluate((el) => el.scrollWidth > el.clientWidth)
    expect(overflows).toBe(true)
    await close()
  })
})
