import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Timeline")

describe("Timeline in a browser", () => {
  it("is a named list of list items, each named by its title and described by its time and description", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "list", "Order status")).toHaveLength(1)

    const shipped = await ax(page, "listitem", "Shipped")
    expect(shipped).toHaveLength(1)
    expect(shipped[0]!.name).toBe("Shipped")
    expect(shipped[0]!.description).toMatch(/3 Nov, 10:15/)
    expect(shipped[0]!.description).toMatch(/On its way with the carrier/)
    expect(await page.getByRole("listitem", { name: "Shipped" }).getAttribute("aria-current")).toBe("step")

    const placed = await ax(page, "listitem", "Order placed")
    expect(placed[0]!.name).toBe("Order placed")
    expect(placed[0]!.description).toMatch(/1 Nov, 09:10/)
    expect(await page.getByRole("listitem", { name: "Order placed" }).getAttribute("aria-current")).toBeNull()

    // Decorative markers and connectors are out of the accessibility tree.
    expect(await ax(page, "StaticText", "✓")).toHaveLength(0)
    expect(await ax(page, "StaticText", "!")).toHaveLength(0)

    expect(errors).toEqual([])
    await close()
  })

  it("Tab lands on the current event, then on its link, then leaves the timeline", async () => {
    const { page, errors, close } = await open()
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "listitem", "Shipped")
    expect(await page.getByRole("listitem", { name: "Shipped" }).getAttribute("tabindex")).toBe("0")
    expect(await page.getByRole("listitem", { name: "Delivered" }).getAttribute("tabindex")).toBe("-1")

    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "link", "Track package")

    // The next timeline's first event: the order timeline has no more tab stops.
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "listitem", "Payment failed")

    expect(errors).toEqual([])
    await close()
  })

  it("arrows move focus and stop at the ends; Home and End jump; horizontal arrows do nothing", async () => {
    const { page, errors, close } = await open()
    const order = page.getByRole("listitem", { name: "Shipped" })
    await order.focus()
    await expectFocus(page, "listitem", "Shipped")
    expect(await order.getAttribute("tabindex")).toBe("0")

    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "listitem", "Delivered")
    expect(await page.getByRole("listitem", { name: "Delivered" }).getAttribute("tabindex")).toBe("0")
    expect(await order.getAttribute("tabindex")).toBe("-1")

    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "listitem", "Delivered")

    await press(page, "ArrowUp")
    await settle(page)
    await expectFocus(page, "listitem", "Shipped")
    await press(page, "ArrowUp", "ArrowUp", "ArrowUp")
    await settle(page)
    await expectFocus(page, "listitem", "Order placed")

    await press(page, "End")
    await settle(page)
    await expectFocus(page, "listitem", "Delivered")
    await press(page, "Home")
    await settle(page)
    await expectFocus(page, "listitem", "Order placed")

    await press(page, "ArrowRight", "ArrowLeft")
    await settle(page)
    await expectFocus(page, "listitem", "Order placed")

    expect(errors).toEqual([])
    await close()
  })

  it("a horizontal timeline moves with ArrowRight and ArrowLeft and stops at the ends", async () => {
    const { page, errors, close } = await open()
    await page.getByRole("listitem", { name: "Beta" }).focus()
    await expectFocus(page, "listitem", "Beta")

    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "listitem", "Launch")
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "listitem", "Launch")

    await press(page, "ArrowLeft")
    await settle(page)
    await expectFocus(page, "listitem", "Beta")

    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "listitem", "Beta")

    expect(errors).toEqual([])
    await close()
  })
})
