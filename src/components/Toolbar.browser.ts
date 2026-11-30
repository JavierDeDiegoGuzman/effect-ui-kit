import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Toolbar")

/** The `pressed` state of the one button with this name, as the accessibility tree reports it. */
const isPressed = async (page: Page, name: string) => {
  const nodes = await ax(page, "button", name)
  expect(nodes).toHaveLength(1)
  return nodes[0]!.props.pressed === true || nodes[0]!.props.pressed === "true"
}

/** The text of the editor toolbar's status line. */
const editorStatus = (page: Page) => page.getByRole("status").first().textContent()

describe("Toolbar in a browser", () => {
  it("is a named toolbar with one tab stop; Tab lands on the first item and Tab again leaves", async () => {
    const { page, errors, close } = await open()
    const toolbars = await ax(page, "toolbar", "Text editor")
    expect(toolbars).toHaveLength(1)
    expect(toolbars[0]!.props.orientation).toBe("horizontal")

    const tabindexes = await page.locator('[aria-label="Text editor"] button').evaluateAll((els) =>
      els.map((el) => el.getAttribute("tabindex"))
    )
    expect(tabindexes.filter((index) => index === "0")).toHaveLength(1)
    expect(tabindexes[0]).toBe("0")

    await press(page, "Tab")
    await expectFocus(page, "button", "Undo")

    // One tab stop: the next Tab leaves the toolbar for the next one on the page.
    await press(page, "Tab")
    await expectFocus(page, "button", "Save")

    expect(errors).toEqual([])
    await close()
  })

  it("separators are separators, running across the toolbar", async () => {
    const { page, errors, close } = await open()
    const horizontal = page.locator('[aria-label="Text editor"] [role="separator"]')
    expect(await horizontal.count()).toBe(3)
    expect(await horizontal.first().getAttribute("aria-orientation")).toBe("vertical")

    const vertical = page.locator('[aria-label="Layout"] [role="separator"]')
    expect(await vertical.count()).toBe(1)
    expect(await vertical.first().getAttribute("aria-orientation")).toBe("horizontal")

    expect(errors).toEqual([])
    await close()
  })

  it("arrows move through every item over separators, wrap, and never press", async () => {
    const { page, errors, close } = await open()
    await page.getByRole("button", { name: "Undo" }).focus()
    const before = await editorStatus(page)

    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Redo")
    // The separator between Redo and Bold is skipped.
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Bold")
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Italic")
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Underline")
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Align left")
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Align center")
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Align right")
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Link")
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Undo")
    await press(page, "ArrowLeft")
    await settle(page)
    await expectFocus(page, "button", "Link")

    // Moving through the toggles pressed none of them.
    expect(await isPressed(page, "Italic")).toBe(false)
    expect(await isPressed(page, "Underline")).toBe(false)
    expect(await isPressed(page, "Align center")).toBe(false)
    expect(await editorStatus(page)).toBe(before)

    expect(errors).toEqual([])
    await close()
  })

  it("Space and Enter press the focused item, and a click does too", async () => {
    const { page, errors, close } = await open()
    await page.getByRole("button", { name: "Italic" }).focus()
    await press(page, "Space")
    await settle(page)
    expect(await isPressed(page, "Italic")).toBe(true)
    expect(await editorStatus(page)).toContain("Italic on")

    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Underline")
    await press(page, "Enter")
    await settle(page)
    expect(await isPressed(page, "Underline")).toBe(true)
    expect(await editorStatus(page)).toContain("Formatting: Bold, Italic, Underline")

    // A button runs its action.
    await page.getByRole("button", { name: "Undo" }).focus()
    await press(page, "Space")
    await settle(page)
    expect(await editorStatus(page)).toContain("Last: Pressed Undo")

    // The alignments are one choice in the demo: picking one unpicks the other.
    await page.getByRole("button", { name: "Align center" }).click()
    await settle(page)
    expect(await isPressed(page, "Align center")).toBe(true)
    expect(await isPressed(page, "Align left")).toBe(false)
    expect(await editorStatus(page)).toContain("Alignment: Align center")

    expect(errors).toEqual([])
    await close()
  })

  it("a disabled item stays reachable, says it is disabled and does nothing", async () => {
    const { page, errors, close } = await open()
    await page.getByRole("button", { name: "Undo" }).focus()
    await press(page, "ArrowLeft")
    await settle(page)
    await expectFocus(page, "button", "Link")

    const link = await ax(page, "button", "Link")
    expect(link).toHaveLength(1)
    expect(link[0]!.props.disabled).toBe(true)
    expect(await page.getByRole("button", { name: "Link" }).getAttribute("aria-disabled")).toBe("true")

    const before = await editorStatus(page)
    await press(page, "Space")
    await settle(page)
    await press(page, "Enter")
    await settle(page)
    expect(await editorStatus(page)).toBe(before)
    await expectFocus(page, "button", "Link")

    expect(errors).toEqual([])
    await close()
  })

  it("Shift+Tab from after the toolbar comes back to the item focused last", async () => {
    const { page, errors, close } = await open()
    await press(page, "Tab")
    await expectFocus(page, "button", "Undo")
    await press(page, "ArrowRight")
    await settle(page)
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "button", "Bold")

    await press(page, "Tab")
    await expectFocus(page, "button", "Save")
    await press(page, "Shift+Tab")
    await expectFocus(page, "button", "Bold")

    expect(errors).toEqual([])
    await close()
  })

  it("a vertical toolbar moves with ArrowDown and ArrowUp and ignores the horizontal arrows", async () => {
    const { page, errors, close } = await open()
    const toolbars = await ax(page, "toolbar", "Layout")
    expect(toolbars).toHaveLength(1)
    expect(toolbars[0]!.props.orientation).toBe("vertical")

    await page.getByRole("button", { name: "Snap" }).focus()
    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "button", "Grid")
    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "button", "Save")
    await press(page, "ArrowUp")
    await settle(page)
    await expectFocus(page, "button", "Grid")
    await press(page, "ArrowLeft")
    await settle(page)
    await expectFocus(page, "button", "Grid")

    expect(await isPressed(page, "Snap")).toBe(true)
    expect(await isPressed(page, "Grid")).toBe(false)

    expect(errors).toEqual([])
    await close()
  })

  it("a disabled toolbar keeps one tab stop, and every item says it is disabled", async () => {
    const { page, errors, close } = await open()
    const toolbars = await ax(page, "toolbar", "History")
    expect(toolbars).toHaveLength(1)

    const tabindexes = await page.locator('[aria-label="History"] button').evaluateAll((els) =>
      els.map((el) => el.getAttribute("tabindex"))
    )
    expect(tabindexes).toEqual(["0", "-1", "-1"])

    for (const name of ["Step back", "Step forward", "Track changes"]) {
      const nodes = await ax(page, "button", name)
      expect(nodes).toHaveLength(1)
      expect(nodes[0]!.props.disabled).toBe(true)
    }

    // It stays reachable, but pressing it does nothing.
    const before = await editorStatus(page)
    await page.getByRole("button", { name: "Step back" }).focus()
    await expectFocus(page, "button", "Step back")
    await press(page, "Space")
    await settle(page)
    expect(await editorStatus(page)).toBe(before)

    expect(errors).toEqual([])
    await close()
  })
})