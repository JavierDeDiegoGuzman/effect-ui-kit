import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("ToggleGroup")

/** The `pressed` state of the one button with this name, as the accessibility tree reports it. */
const isPressed = async (page: Page, name: string) => {
  const nodes = await ax(page, "button", name)
  expect(nodes).toHaveLength(1)
  return nodes[0]!.props.pressed === true || nodes[0]!.props.pressed === "true"
}

describe("ToggleGroup in a browser", () => {
  it("is one tab stop; arrows move focus without pressing, wrap, and Home and End jump", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "group", "Text alignment")).toHaveLength(1)
    expect(await page.getByRole("button", { name: "Left" }).getAttribute("tabindex")).toBe("0")
    expect(await page.getByRole("button", { name: "Center" }).getAttribute("tabindex")).toBe("-1")

    // Tab enters the group once, on the pressed item.
    await press(page, "Tab")
    await expectFocus(page, "button", "Left")

    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Center")
    expect(await isPressed(page, "Center")).toBe(false)
    expect(await isPressed(page, "Left")).toBe(true)

    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Right")
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Left")
    await press(page, "ArrowLeft")
    await settle(page)
    await expectFocus(page, "button", "Right")
    await press(page, "Home")
    await settle(page)
    await expectFocus(page, "button", "Left")
    await press(page, "End")
    await settle(page)
    await expectFocus(page, "button", "Right")

    // Tab leaves the group for the next group's tab stop.
    await press(page, "Tab")
    await expectFocus(page, "button", "Bold")

    expect(errors).toEqual([])
    await close()
  })

  it("Space and Enter press the focused toggle, and single mode unpresses the other", async () => {
    const { page, errors, close } = await open()
    await page.getByRole("button", { name: "Left" }).focus()
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Center")

    await press(page, "Space")
    await settle(page)
    expect(await isPressed(page, "Center")).toBe(true)
    expect(await isPressed(page, "Left")).toBe(false)

    // Pressing the pressed one again clears the selection.
    await press(page, "Space")
    await settle(page)
    expect(await isPressed(page, "Center")).toBe(false)
    expect(await isPressed(page, "Left")).toBe(false)

    await press(page, "ArrowRight")
    await settle(page)
    await press(page, "Enter")
    await settle(page)
    expect(await isPressed(page, "Right")).toBe(true)

    expect(errors).toEqual([])
    await close()
  })

  it("a vertical group moves with ArrowDown and ArrowUp and ignores the horizontal arrows", async () => {
    const { page, errors, close } = await open()
    await page.getByRole("button", { name: "Cozy" }).focus()
    await expectFocus(page, "button", "Cozy")

    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "button", "Roomy")
    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "button", "Compact")
    await press(page, "ArrowUp")
    await settle(page)
    await expectFocus(page, "button", "Roomy")

    await press(page, "ArrowLeft")
    await settle(page)
    await expectFocus(page, "button", "Roomy")
    expect(await isPressed(page, "Cozy")).toBe(true)
    expect(await isPressed(page, "Roomy")).toBe(false)

    expect(errors).toEqual([])
    await close()
  })

  it("skips disabled items with the arrows and leaves them disabled", async () => {
    const { page, errors, close } = await open()
    const medium = page.getByRole("button", { name: "Medium" })
    expect(await medium.isDisabled()).toBe(true)

    await page.getByRole("button", { name: "Small" }).focus()
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Large")
    expect(await isPressed(page, "Large")).toBe(false)
    expect(await isPressed(page, "Small")).toBe(true)

    await press(page, "ArrowLeft")
    await settle(page)
    await expectFocus(page, "button", "Small")

    expect(errors).toEqual([])
    await close()
  })
})
