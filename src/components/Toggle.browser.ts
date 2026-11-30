import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Toggle")

/** The `pressed` state of the one button with this name, as the accessibility tree reports it. */
const isPressed = async (page: Page, name: string) => {
  const nodes = await ax(page, "button", name)
  expect(nodes).toHaveLength(1)
  return nodes[0]!.props.pressed === true || nodes[0]!.props.pressed === "true"
}

describe("Toggle in a browser", () => {
  it("is a named unpressed button; Space, Enter and clicks press it, and it keeps its name", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "button", "Pin")).toHaveLength(1)
    expect(await isPressed(page, "Pin")).toBe(false)

    await page.getByRole("button", { name: "Pin" }).focus()
    await expectFocus(page, "button", "Pin")
    await press(page, "Space")
    await settle(page)
    expect(await isPressed(page, "Pin")).toBe(true)
    expect((await ax(page, "button", "Pin"))[0]!.name).toBe("Pin")

    await press(page, "Enter")
    await settle(page)
    expect(await isPressed(page, "Pin")).toBe(false)

    await page.getByRole("button", { name: "Pin" }).click()
    await settle(page)
    expect(await isPressed(page, "Pin")).toBe(true)
    await page.getByRole("button", { name: "Pin" }).click()
    await settle(page)
    expect(await isPressed(page, "Pin")).toBe(false)

    expect(errors).toEqual([])
    await close()
  })

  it("an icon-only toggle is named by its aria-label and keeps it while pressed", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "button", "Bold")).toHaveLength(1)
    expect(await isPressed(page, "Bold")).toBe(true)

    await page.getByRole("button", { name: "Bold" }).click()
    await settle(page)
    expect(await isPressed(page, "Bold")).toBe(false)
    expect((await ax(page, "button", "Bold"))[0]!.name).toBe("Bold")

    await page.getByRole("button", { name: "Bold" }).click()
    await settle(page)
    expect(await isPressed(page, "Bold")).toBe(true)
    expect((await ax(page, "button", "Bold"))[0]!.name).toBe("Bold")

    expect(errors).toEqual([])
    await close()
  })

  it("a disabled toggle can start pressed and stays disabled", async () => {
    const { page, errors, close } = await open()
    expect(await page.getByRole("button", { name: "Archive" }).isDisabled()).toBe(true)
    expect(await isPressed(page, "Archive")).toBe(true)
    expect(errors).toEqual([])
    await close()
  })
})
