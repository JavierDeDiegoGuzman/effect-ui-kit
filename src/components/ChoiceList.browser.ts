import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("ChoiceList")

describe("ChoiceList in a browser", () => {
  it("single: a named radio group; arrows skip the disabled option; the description is read", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "group", "Choose a plan")).toHaveLength(1)
    const monthly = (await ax(page, "radio", "Monthly"))[0]!
    expect(monthly.props.checked).toBe("true")
    expect(await page.getByRole("radio", { name: "Monthly" }).getAttribute("aria-describedby")).toBe("demo-plan-monthly-description")
    await page.getByRole("radio", { name: "Monthly" }).focus()
    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "radio", "Yearly")
    // Lifetime is disabled: the arrow wraps to Monthly.
    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "radio", "Monthly")
    expect(errors).toEqual([])
    await close()
  })

  it("multiple: checkboxes toggle with Space and click on the card", async () => {
    const { page, close } = await open()
    await page.getByRole("checkbox", { name: "Study tips" }).focus()
    await press(page, "Space")
    await settle(page)
    expect((await ax(page, "checkbox", "Study tips"))[0]!.props.checked).toBe("true")
    await page.getByText("Product news").click()
    await settle(page)
    expect((await ax(page, "checkbox", "Product news"))[0]!.props.checked).toBe("false")
    await close()
  })
})
