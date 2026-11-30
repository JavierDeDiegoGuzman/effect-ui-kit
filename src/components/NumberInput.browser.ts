import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("NumberInput")

const quantity = (page: Awaited<ReturnType<typeof open>>["page"]) =>
  page.getByRole("spinbutton", { name: "Quantity" })

const button = (page: Awaited<ReturnType<typeof open>>["page"], controls: string, label: string) =>
  page.locator(`[aria-label="${label}"][aria-controls="${controls}"]`)

/** Replaces the field's text with `text`, leaving the value uncommitted. */
const replace = async (page: Awaited<ReturnType<typeof open>>["page"], name: string, text: string) => {
  await page.getByRole("spinbutton", { name }).focus()
  await press(page, "Control+a")
  await page.keyboard.type(text)
  await settle(page)
}

const status = async (page: Awaited<ReturnType<typeof open>>["page"]) =>
  (await page.getByRole("status").textContent()) ?? ""

describe("NumberInput in a browser", () => {
  it("is a spinbutton named by its label, with its value, bounds and formatted text", async () => {
    const { page, errors, close } = await open()
    const nodes = await ax(page, "spinbutton", "Quantity")
    expect(nodes).toHaveLength(1)
    expect(nodes[0]!.description).toBe("Between 1 and 10. The buttons stop at the bounds.")
    expect(nodes[0]!.props.valuemin).toBe(1)
    expect(nodes[0]!.props.valuemax).toBe(10)
    expect(nodes[0]!.value).toBe(2)
    expect(await quantity(page).inputValue()).toBe("2")
    expect(await ax(page, "spinbutton", "Price")).toHaveLength(1)
    const price = page.getByRole("spinbutton", { name: "Price" })
    // CDP mangles non-ASCII in the AX tree, so the formatted text is read from the element.
    expect(await price.getAttribute("aria-valuetext")).toBe("19.99 €")
    expect(await price.getAttribute("aria-valuenow")).toBe("19.99")
    expect(errors).toEqual([])
    await close()
  })

  it("steps with the arrow keys, Shift with an arrow, Page Up and Down, and jumps with Home and End", async () => {
    const { page, close } = await open()
    const field = quantity(page)
    await field.focus()
    await expectFocus(page, "spinbutton", "Quantity")
    await press(page, "ArrowUp")
    await settle(page)
    expect(await field.inputValue()).toBe("3")
    await press(page, "ArrowDown")
    await settle(page)
    expect(await field.inputValue()).toBe("2")
    await press(page, "Shift+ArrowUp")
    await settle(page)
    expect(await field.inputValue()).toBe("10")
    await press(page, "PageDown")
    await settle(page)
    expect(await field.inputValue()).toBe("1")
    await press(page, "Home")
    await settle(page)
    expect(await field.inputValue()).toBe("1")
    await press(page, "End")
    await settle(page)
    expect(await field.inputValue()).toBe("10")
    await close()
  })

  it("typing sends nothing until Tab commits it", async () => {
    const { page, close } = await open()
    await replace(page, "Quantity", "7")
    expect(await quantity(page).inputValue()).toBe("7")
    expect(await status(page)).toContain("Quantity 2 ·")
    await press(page, "Tab")
    await settle(page)
    expect(await quantity(page).inputValue()).toBe("7")
    expect(await status(page)).toContain("Quantity 7 ·")
    await close()
  })

  it("commits a typed value above the maximum as the maximum", async () => {
    const { page, close } = await open()
    await replace(page, "Quantity", "99")
    await press(page, "Tab")
    await settle(page)
    expect(await quantity(page).inputValue()).toBe("10")
    expect(await status(page)).toContain("Quantity 10 ·")
    await close()
  })

  it("rejects letters on commit and puts the value back", async () => {
    const { page, close } = await open()
    await replace(page, "Quantity", "abc")
    expect(await quantity(page).inputValue()).toBe("abc")
    await press(page, "Tab")
    await settle(page)
    expect(await quantity(page).inputValue()).toBe("2")
    expect(await status(page)).toContain("Quantity 2 ·")
    await close()
  })

  it("reads a typed amount in the format, with a comma, and shows it formatted", async () => {
    const { page, close } = await open()
    await replace(page, "Price", "12,5 €")
    await press(page, "Tab")
    await settle(page)
    expect(await page.getByRole("spinbutton", { name: "Price" }).inputValue()).toBe("12.50 €")
    expect(await status(page)).toContain("Price 12.50 €")
    await close()
  })

  it("steps 0.1 + 0.2 to 0.3 without a float error", async () => {
    const { page, close } = await open()
    const tenths = page.getByRole("spinbutton", { name: "Tenths" })
    await tenths.focus()
    await press(page, "ArrowUp")
    await settle(page)
    expect(await tenths.inputValue()).toBe("0.2")
    await press(page, "ArrowUp")
    await settle(page)
    expect(await tenths.inputValue()).toBe("0.3")
    expect(await status(page)).toContain("Tenths 0.3")
    await close()
  })

  it("the buttons step, and Tab skips them", async () => {
    const { page, close } = await open()
    await button(page, "demo-numberinput-quantity", "Increase").click()
    await settle(page)
    expect(await quantity(page).inputValue()).toBe("3")
    await button(page, "demo-numberinput-quantity", "Decrease").click()
    await settle(page)
    expect(await quantity(page).inputValue()).toBe("2")
    await quantity(page).focus()
    await press(page, "Tab")
    await expectFocus(page, "spinbutton", "Price")
    await press(page, "Shift+Tab")
    await expectFocus(page, "spinbutton", "Quantity")
    await close()
  })

  it("disables a button at its bound", async () => {
    const { page, close } = await open()
    await quantity(page).focus()
    await press(page, "End")
    await settle(page)
    expect(await quantity(page).inputValue()).toBe("10")
    expect(await button(page, "demo-numberinput-quantity", "Increase").isDisabled()).toBe(true)
    expect(await button(page, "demo-numberinput-quantity", "Decrease").isDisabled()).toBe(false)
    await press(page, "Home")
    await settle(page)
    expect(await button(page, "demo-numberinput-quantity", "Decrease").isDisabled()).toBe(true)
    await close()
  })

  it("keeps a disabled field out of the Tab order", async () => {
    const { page, close } = await open()
    expect((await ax(page, "spinbutton", "Seats"))[0]!.props.disabled).toBe(true)
    await page.getByRole("spinbutton", { name: "Guests" }).focus()
    await press(page, "Tab")
    await expectFocus(page, "spinbutton", "Extra units")
    await close()
  })
})
