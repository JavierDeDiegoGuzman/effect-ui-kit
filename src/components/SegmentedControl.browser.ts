import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("SegmentedControl")

describe("SegmentedControl in a browser", () => {
  it("is a radio group named by its legend; arrows move and pick, one tab stop", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "group", "Period")).toHaveLength(1)
    expect((await ax(page, "radio", "Week"))[0]!.props.checked).toBe("true")

    await page.getByRole("radio", { name: "Week" }).focus()
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "radio", "Month")
    expect((await ax(page, "radio", "Month"))[0]!.props.checked).toBe("true")
    expect((await ax(page, "radio", "Week"))[0]!.props.checked).toBe("false")
    // Tab leaves the group for the next one.
    await press(page, "Tab")
    await expectFocus(page, "radio", "Comfortable")
    expect(errors).toEqual([])
    await close()
  })

  it("clicking a segment picks it and the panel follows", async () => {
    const { page, close } = await open()
    await page.getByText("Board", { exact: true }).click()
    await settle(page)
    expect(await page.getByRole("radio", { name: "Board" }).isChecked()).toBe(true)
    expect(await page.getByText("Showing the board view.").isVisible()).toBe(true)
    await close()
  })

  it("a disabled segment can't be picked", async () => {
    const { page, close } = await open()
    await page.getByText("Lifetime", { exact: true }).click({ force: true })
    await settle(page)
    expect(await page.getByRole("radio", { name: "Monthly" }).isChecked()).toBe(true)
    await close()
  })
})
