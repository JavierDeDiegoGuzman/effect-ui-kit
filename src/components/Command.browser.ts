import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Command")
const status = (page: Page) => page.getByRole("status").filter({ hasText: "Ran:" }).textContent()
const search = (page: Page) => page.getByRole("combobox", { name: "Search commands" })
const paletteSearch = (page: Page) => page.getByRole("combobox", { name: "Search the palette" })
const activeId = (page: Page, id: string) =>
  page.evaluate((id) => document.getElementById(id)!.getAttribute("aria-activedescendant"), id)
const optionNames = async (page: Page) => (await ax(page, "option")).map((option) => option.name)

describe("Command in a browser", () => {
  it("is a combobox with list autocomplete over an always-visible listbox of named groups", async () => {
    const { page, errors, close } = await open()
    const node = (await ax(page, "combobox", "Search commands"))[0]!
    expect(node.props.autocomplete).toBe("list")
    expect(node.props.expanded).toBe(true)
    expect(node.props.controls).toBe("demo-command-list")
    expect(await ax(page, "listbox", "Search commands")).toHaveLength(1)
    expect((await ax(page, "group")).map((group) => group.name)).toEqual(["Suggestions", "Settings", "Help"])
    expect(await optionNames(page)).toEqual([
      "New note",
      "Search notes",
      "Open dashboard",
      "Archive note",
      "Open settings",
      "Change theme",
      "Manage billing",
      "Keyboard shortcuts",
      "Contact support",
      "Check for updates"
    ])
    expect(await activeId(page, "demo-command")).toBe("demo-command-option-new-note")
    expect((await ax(page, "option", "New note"))[0]!.props.selected).toBe(true)
    expect(errors).toEqual([])
    await close()
  })

  it("typing filters ignoring accents and keywords, hides empty groups and highlights the best match", async () => {
    const { page, errors, close } = await open()
    await search(page).focus()
    await page.keyboard.type("preferen")
    await settle(page)
    expect(await optionNames(page)).toEqual(["Open settings"])
    expect((await ax(page, "group")).map((group) => group.name)).toEqual(["Settings"])
    expect(await activeId(page, "demo-command")).toBe("demo-command-option-settings")
    await page.keyboard.press("Control+A")
    await page.keyboard.type("them")
    await settle(page)
    expect(await optionNames(page)).toEqual(["Change theme"])
    await page.keyboard.press("Control+A")
    await page.keyboard.type("zzz")
    await settle(page)
    expect(await optionNames(page)).toEqual([])
    expect(await page.getByText("No commands match.").isVisible()).toBe(true)
    expect(await activeId(page, "demo-command")).toBe(null)
    expect(errors).toEqual([])
    await close()
  })

  it("arrows move across groups, wrap, skip disabled commands and stay in the field; Enter runs", async () => {
    const { page, errors, close } = await open()
    await search(page).focus()
    await press(page, "ArrowDown")
    await settle(page)
    expect(await activeId(page, "demo-command")).toBe("demo-command-option-search-notes")
    await press(page, "ArrowDown", "ArrowDown")
    await settle(page)
    expect(await activeId(page, "demo-command")).toBe("demo-command-option-settings")
    await press(page, "ArrowUp")
    await settle(page)
    expect(await activeId(page, "demo-command")).toBe("demo-command-option-dashboard")
    await press(page, "End")
    await settle(page)
    expect(await activeId(page, "demo-command")).toBe("demo-command-option-updates")
    await press(page, "Home")
    await settle(page)
    expect(await activeId(page, "demo-command")).toBe("demo-command-option-new-note")
    await expectFocus(page, "combobox", "Search commands")
    await press(page, "Enter")
    await settle(page)
    expect(await status(page)).toMatch(/Ran: new-note/)
    expect(await activeId(page, "demo-command")).toBe("demo-command-option-new-note")
    expect(errors).toEqual([])
    await close()
  })

  it("a click runs a command and keeps focus in the search field", async () => {
    const { page, errors, close } = await open()
    await search(page).focus()
    await page.keyboard.type("billing")
    await settle(page)
    await page.getByRole("option", { name: "Manage billing" }).click()
    await settle(page)
    expect(await status(page)).toMatch(/Ran: billing/)
    await expectFocus(page, "combobox", "Search commands")
    expect(errors).toEqual([])
    await close()
  })

  it("Ctrl+K opens the palette with focus in its search; Enter runs and closes it", async () => {
    const { page, errors, close } = await open()
    await page.getByRole("button", { name: "Open palette" }).focus()
    await page.keyboard.press("Control+k")
    await settle(page)
    expect(await ax(page, "dialog")).toHaveLength(1)
    await expectFocus(page, "combobox", "Search the palette")
    await page.keyboard.type("theme")
    await settle(page)
    expect(await activeId(page, "demo-palette-command")).toBe("demo-palette-command-option-theme")
    await press(page, "Enter")
    await settle(page)
    expect(await ax(page, "dialog")).toHaveLength(0)
    expect(await status(page)).toMatch(/Ran: theme/)
    await expectFocus(page, "button", "Open palette")
    expect(errors).toEqual([])
    await close()
  })

  it("the button opens the palette; Escape clears the search, then closes the dialog", async () => {
    const { page, errors, close } = await open()
    await page.getByRole("button", { name: "Open palette" }).click()
    await settle(page)
    await expectFocus(page, "combobox", "Search the palette")
    await page.keyboard.type("set")
    await settle(page)
    expect(await paletteSearch(page).inputValue()).toBe("set")
    await press(page, "Escape")
    await settle(page)
    expect(await ax(page, "dialog")).toHaveLength(1)
    expect(await paletteSearch(page).inputValue()).toBe("")
    await press(page, "Escape")
    await settle(page)
    expect(await ax(page, "dialog")).toHaveLength(0)
    await expectFocus(page, "button", "Open palette")
    expect(errors).toEqual([])
    await close()
  })
})
