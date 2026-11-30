import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("TriggerMenu")
const input = (page: Page) => page.getByRole("combobox", { name: "Comment" })
const status = (page: Page) => page.getByRole("status").textContent()
const expanded = async (page: Page) => (await ax(page, "combobox", "Comment"))[0]!.props.expanded
const activeOption = (page: Page) =>
  page.evaluate(() => {
    const field = document.getElementById("demo-trigger-menu")!
    const id = field.getAttribute("aria-activedescendant")
    return id === null ? null : document.getElementById(id)?.textContent ?? null
  })
const caret = (page: Page) =>
  page.evaluate(() => document.querySelector<HTMLTextAreaElement>("#demo-trigger-menu")?.selectionStart ?? null)

describe("TriggerMenu in a browser", () => {
  it("typing a trigger opens the list with the first match highlighted; Enter inserts it and closes", async () => {
    const { page, errors, close } = await open()
    expect(await expanded(page)).toBe(false)
    await input(page).focus()
    await page.keyboard.type("Hi @gr")
    await settle(page)
    expect(await expanded(page)).toBe(true)
    expect((await ax(page, "listbox"))[0]!.name).toBe("People")
    expect((await ax(page, "option")).map((o) => o.name)).toEqual(["Grace Hopper"])
    expect(await activeOption(page)).toBe("Grace Hopper")
    await press(page, "Enter")
    await settle(page)
    expect(await ax(page, "listbox")).toHaveLength(0)
    expect(await input(page).inputValue()).toBe("Hi @Grace Hopper ")
    // The caret sits right after the insertion.
    expect(await caret(page)).toBe("Hi @Grace Hopper ".length)
    expect(await status(page)).toContain("Hi @Grace Hopper")
    await expectFocus(page, "combobox", "Comment")
    expect(errors).toEqual([])
    await close()
  })

  it("Escape closes the list and keeps the text", async () => {
    const { page, close } = await open()
    await input(page).focus()
    await page.keyboard.type("Hi @gr")
    await settle(page)
    expect(await ax(page, "option")).toHaveLength(1)
    await press(page, "Escape")
    await settle(page)
    expect(await expanded(page)).toBe(false)
    expect(await ax(page, "option")).toHaveLength(0)
    expect(await input(page).inputValue()).toBe("Hi @gr")
    await expectFocus(page, "combobox", "Comment")
    await close()
  })

  it("/ at the start opens its commands; Enter inserts the highlighted one", async () => {
    const { page, close } = await open()
    await input(page).focus()
    await page.keyboard.type("/sh")
    await settle(page)
    expect((await ax(page, "listbox"))[0]!.name).toBe("Commands")
    expect(await activeOption(page)).toBe("/shrug")
    await press(page, "Enter")
    await settle(page)
    expect(await input(page).inputValue()).toBe("/shrug ¯\\_(ツ)_/¯ ")
    expect(await status(page)).toContain("/shrug ¯\\_(ツ)_/¯")
    await close()
  })

  it("a trigger inside a word doesn't open", async () => {
    const { page, close } = await open()
    await input(page).focus()
    await page.keyboard.type("a@b")
    await settle(page)
    expect(await expanded(page)).toBe(false)
    expect(await ax(page, "option")).toHaveLength(0)
    await close()
  })

  it("a click on an option inserts it and keeps focus in the field", async () => {
    const { page, close } = await open()
    await input(page).focus()
    await page.keyboard.type("Hi @al")
    await settle(page)
    await page.getByRole("option", { name: "Alan Turing" }).click()
    await settle(page)
    expect(await input(page).inputValue()).toBe("Hi @Alan Turing ")
    expect(await status(page)).toContain("Hi @Alan Turing")
    await expectFocus(page, "combobox", "Comment")
    await close()
  })

  it("Enter with the list closed adds a new line", async () => {
    const { page, close } = await open()
    await input(page).focus()
    await page.keyboard.type("Line one")
    await press(page, "Enter")
    await settle(page)
    expect(await input(page).inputValue()).toBe("Line one\n")
    expect(await status(page)).toContain("Line one\n")
    await close()
  })
})
