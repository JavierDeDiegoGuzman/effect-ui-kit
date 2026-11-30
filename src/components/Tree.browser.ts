import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Tree")

/** Chromium reports some ARIA states as booleans and some as strings. */
const isTrue = (value: unknown) => value === true || value === "true"

/** The one node of a role and name, with its accessibility properties. */
const one = async (page: Page, role: string, name: string) => {
  const nodes = await ax(page, role, name)
  expect(nodes).toHaveLength(1)
  return nodes[0]!
}

const status = (page: Page, index: number) => page.getByRole("status").nth(index)

describe("Tree in a browser", () => {
  it("is a named tree with levels, positions and one tab stop that starts on the selected row", async () => {
    const { page, errors, close } = await open()
    const tree = await one(page, "tree", "Project files")
    expect(tree.props.multiselectable).toBe(false)

    // Tab reaches the tree once, on the selected row.
    await press(page, "Tab")
    await expectFocus(page, "treeitem", "Button.ts")

    const button = await one(page, "treeitem", "Button.ts")
    expect(button.props.level).toBe(3)
    expect(isTrue(button.props.selected)).toBe(true)
    const components = await one(page, "treeitem", "components")
    expect(components.props.level).toBe(2)
    expect(isTrue(components.props.expanded)).toBe(true)
    expect(isTrue(components.props.selected)).toBe(false)
    const src = await one(page, "treeitem", "src")
    expect(src.props.level).toBe(1)
    expect(isTrue(src.props.expanded)).toBe(true)
    // A leaf has no expanded state.
    expect((await one(page, "treeitem", "package.json")).props.expanded).toBeUndefined()

    // Chromium reports the level, and the siblings' place stays on the element.
    const region = page.getByRole("tree", { name: "Project files" })
    expect(await region.getByRole("treeitem", { name: "src" }).getAttribute("aria-setsize")).toBe("3")
    expect(await region.getByRole("treeitem", { name: "src" }).getAttribute("aria-posinset")).toBe("1")
    expect(await region.getByRole("treeitem", { name: "Button.ts" }).getAttribute("aria-setsize")).toBe("3")
    expect(await region.getByRole("treeitem", { name: "Button.ts" }).getAttribute("aria-posinset")).toBe("1")
    expect(await region.locator('[role="treeitem"][tabindex="0"]').count()).toBe(1)

    // Tab leaves the tree for the other tree's selected row: one tab stop each.
    await press(page, "Tab")
    await expectFocus(page, "treeitem", "View project")

    expect(errors).toEqual([])
    await close()
  })

  it("Down and Up move through the visible rows; Right and Left go in and out of a branch", async () => {
    const { page, errors, close } = await open()
    await press(page, "Tab")
    await expectFocus(page, "treeitem", "Button.ts")

    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "treeitem", "Card.ts")
    await press(page, "ArrowDown")
    await settle(page)
    // A disabled row takes the focus like any other.
    await expectFocus(page, "treeitem", "Switch.ts")
    expect(isTrue((await one(page, "treeitem", "Switch.ts")).props.disabled)).toBe(true)
    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "treeitem", "lib")

    // Right opens the branch, and again enters it.
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "treeitem", "lib")
    expect(isTrue((await one(page, "treeitem", "lib")).props.expanded)).toBe(true)
    await expect(page.getByRole("treeitem", { name: "format.ts" }).isVisible()).resolves.toBe(true)
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "treeitem", "format.ts")

    // Left goes back to the parent, and again closes it.
    await press(page, "ArrowLeft")
    await settle(page)
    await expectFocus(page, "treeitem", "lib")
    await press(page, "ArrowLeft")
    await settle(page)
    await expectFocus(page, "treeitem", "lib")
    expect(isTrue((await one(page, "treeitem", "lib")).props.expanded)).toBe(false)
    await expect(page.getByRole("treeitem", { name: "format.ts" }).count()).resolves.toBe(0)

    await press(page, "Home")
    await settle(page)
    await expectFocus(page, "treeitem", "src")
    await press(page, "End")
    await settle(page)
    await expectFocus(page, "treeitem", "tsconfig.json")

    expect(errors).toEqual([])
    await close()
  })

  it("typing moves to the next row that starts with the letter, and Enter selects it", async () => {
    const { page, errors, close } = await open()
    await press(page, "Tab")
    await expectFocus(page, "treeitem", "Button.ts")

    await press(page, "c")
    await settle(page)
    await expectFocus(page, "treeitem", "Card.ts")
    await press(page, "s")
    await settle(page)
    await expectFocus(page, "treeitem", "Switch.ts")
    await press(page, "r")
    await settle(page)
    await expectFocus(page, "treeitem", "README.md")

    await press(page, "Enter")
    await settle(page)
    await expect(status(page, 0).textContent()).resolves.toBe("File: src/README.md")
    expect(isTrue((await one(page, "treeitem", "README.md")).props.selected)).toBe(true)

    // Enter on a disabled row changes nothing.
    await page.getByRole("treeitem", { name: "Switch.ts" }).focus()
    await press(page, "Enter")
    await settle(page)
    await expect(status(page, 0).textContent()).resolves.toBe("File: src/README.md")

    expect(errors).toEqual([])
    await close()
  })

  it("a click selects and focuses a row, and a click on a chevron opens and closes its branch", async () => {
    const { page, errors, close } = await open()

    await page.getByRole("treeitem", { name: "package.json" }).click()
    await settle(page)
    await expectFocus(page, "treeitem", "package.json")
    await expect(status(page, 0).textContent()).resolves.toBe("File: package.json")
    expect(isTrue((await one(page, "treeitem", "package.json")).props.selected)).toBe(true)

    // The chevron of lib opens it without choosing it.
    await page.locator('[data-tree-toggle="src/lib"]').click()
    await settle(page)
    await expect(page.getByRole("treeitem", { name: "format.ts" }).isVisible()).resolves.toBe(true)
    await expect(status(page, 0).textContent()).resolves.toBe("File: package.json")
    await page.locator('[data-tree-toggle="src/lib"]').click()
    await settle(page)
    await expect(page.getByRole("treeitem", { name: "format.ts" }).count()).resolves.toBe(0)

    expect(errors).toEqual([])
    await close()
  })

  it("multiple: Space toggles, Shift+Down extends, Enter selects only the focused row", async () => {
    const { page, errors, close } = await open()
    const tree = await one(page, "tree", "Permissions")
    expect(tree.props.multiselectable).toBe(true)
    await expect(status(page, 1).textContent()).resolves.toBe("Permissions: View project")

    await page.getByRole("treeitem", { name: "Button.ts" }).focus()
    await press(page, "Tab")
    await expectFocus(page, "treeitem", "View project")

    await press(page, " ")
    await settle(page)
    await expect(status(page, 1).textContent()).resolves.toBe("Permissions: nothing")
    await press(page, " ")
    await settle(page)
    await expect(status(page, 1).textContent()).resolves.toBe("Permissions: View project")

    await press(page, "Shift+ArrowDown")
    await settle(page)
    await expectFocus(page, "treeitem", "Edit project")
    await expect(status(page, 1).textContent()).resolves.toBe("Permissions: View project, Edit project")

    // Delete project is disabled: it takes the focus, stays out of the range and ignores keys.
    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "treeitem", "Delete project")
    expect(isTrue((await one(page, "treeitem", "Delete project")).props.disabled)).toBe(true)
    await press(page, " ")
    await settle(page)
    await expect(status(page, 1).textContent()).resolves.toBe("Permissions: View project, Edit project")

    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "treeitem", "Team")
    await press(page, "Enter")
    await settle(page)
    await expect(status(page, 1).textContent()).resolves.toBe("Permissions: Team")

    // A click toggles in a multiple tree too.
    await page.getByRole("treeitem", { name: "Manage plan" }).click()
    await settle(page)
    await expect(status(page, 1).textContent()).resolves.toBe("Permissions: Team, Manage plan")
    await page.getByRole("treeitem", { name: "Manage plan" }).click()
    await settle(page)
    await expect(status(page, 1).textContent()).resolves.toBe("Permissions: Team")

    expect(errors).toEqual([])
    await close()
  })
})
