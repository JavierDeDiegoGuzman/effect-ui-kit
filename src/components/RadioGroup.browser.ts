import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("RadioGroup")

describe("RadioGroup in a browser", () => {
  it("is a group named by its legend, with one tab stop on the checked radio", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "group", "Shipping speed")).toHaveLength(1)
    expect((await ax(page, "radio", "Standard"))[0]!.props.checked).toBe("true")
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "radio", "Standard")
    // Tab leaves after one stop: the next group's checked radio, not Express.
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "radio", "Comfortable")
    expect(errors).toEqual([])
    await close()
  })

  it("arrows move and check, skipping disabled options and wrapping at the ends", async () => {
    const { page, errors, close } = await open()
    await page.getByRole("radio", { name: "Standard" }).focus()
    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "radio", "Express")
    expect((await ax(page, "radio", "Express"))[0]!.props.checked).toBe("true")
    expect((await ax(page, "radio", "Standard"))[0]!.props.checked).toBe("false")
    // No disabled option in this group: the arrow wraps from the last radio.
    await press(page, "ArrowDown", "ArrowDown")
    await settle(page)
    await expectFocus(page, "radio", "Standard")
    expect((await ax(page, "radio", "Standard"))[0]!.props.checked).toBe("true")
    // Payment method has a disabled option between Card and Cash.
    await page.getByRole("radio", { name: "Card" }).focus()
    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "radio", "Cash")
    expect((await ax(page, "radio", "Cash"))[0]!.props.checked).toBe("true")
    await press(page, "ArrowUp")
    await settle(page)
    await expectFocus(page, "radio", "Card")
    expect(errors).toEqual([])
    await close()
  })

  it("Space checks the focused radio when nothing is checked yet", async () => {
    const { page, errors, close } = await open()
    await page.getByRole("radio", { name: "Email" }).focus()
    await press(page, "Space")
    await settle(page)
    await expectFocus(page, "radio", "Email")
    expect((await ax(page, "radio", "Email"))[0]!.props.checked).toBe("true")
    expect(errors).toEqual([])
    await close()
  })

  it("a click on the label text checks the option; the description is read", async () => {
    const { page, errors, close } = await open()
    await page.getByText("Overnight", { exact: true }).click()
    await settle(page)
    expect((await ax(page, "radio", "Overnight"))[0]!.props.checked).toBe("true")
    expect((await ax(page, "radio", "Standard"))[0]!.props.checked).toBe("false")
    expect(await page.getByRole("radio", { name: "Overnight" }).getAttribute("aria-describedby"))
      .toBe("demo-shipping-overnight-description")
    // Horizontal lays the options in a row.
    const compact = await page.getByRole("radio", { name: "Compact" }).boundingBox()
    const spacious = await page.getByRole("radio", { name: "Spacious" }).boundingBox()
    expect(compact!.y).toBe(spacious!.y)
    expect(errors).toEqual([])
    await close()
  })

  it("the error is linked to the group, and a disabled group disables every radio", async () => {
    const { page, errors, close } = await open()
    const window = page.getByRole("group", { name: "Delivery window" })
    expect(await window.getAttribute("aria-describedby")).toBe("demo-window-error")
    expect(await page.getByRole("radio", { name: "Morning" }).getAttribute("required")).toBe("")
    expect((await ax(page, "radio", "Europe"))[0]!.props.disabled).toBe(true)
    expect((await ax(page, "radio", "Americas"))[0]!.props.disabled).toBe(true)
    await page.getByText("Morning", { exact: true }).click()
    await settle(page)
    expect((await ax(page, "radio", "Morning"))[0]!.props.checked).toBe("true")
    expect(errors).toEqual([])
    await close()
  })
})
