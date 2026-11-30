import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Autocomplete")
const search = (page: Page) => page.getByRole("combobox", { name: "Search" })
const email = (page: Page) => page.getByRole("combobox", { name: "Email" })
const status = (page: Page) => page.getByRole("status").filter({ hasText: "Searched:" }).textContent()
const expanded = async (page: Page, name: string) =>
  (await ax(page, "combobox", name))[0]!.props.expanded
/** The text of the suggestion `aria-activedescendant` names, or null. */
const activeSuggestion = (page: Page, id = "demo-search") =>
  page.evaluate((id) => {
    const value = document.getElementById(id)!.getAttribute("aria-activedescendant")
    return value === null ? null : document.getElementById(value)?.textContent ?? null
  }, id)

describe("Autocomplete in a browser", () => {
  it("is a combobox with list autocomplete: typing filters without a highlight, ArrowDown highlights, Enter fills in", async () => {
    const { page, errors, close } = await open()
    const node = (await ax(page, "combobox", "Search"))[0]!
    expect(node.props.autocomplete).toBe("list")
    expect(node.props.expanded).toBe(false)
    await search(page).focus()
    await page.keyboard.type("e")
    await settle(page)
    expect(await expanded(page, "Search")).toBe(true)
    expect((await ax(page, "option")).map((option) => option.name)).toEqual(["react hooks", "web components", "vue v-model"])
    expect(await activeSuggestion(page)).toBeNull()
    await press(page, "ArrowDown")
    await settle(page)
    expect(await activeSuggestion(page)).toBe("react hooks")
    await press(page, "Enter")
    await settle(page)
    expect(await search(page).inputValue()).toBe("react hooks")
    expect(await ax(page, "listbox")).toHaveLength(0)
    // Picking fills the field in; it does not submit.
    expect(await status(page)).toBe("Searched: —")
    await expectFocus(page, "combobox", "Search")
    expect(errors).toEqual([])
    await close()
  })

  it("Enter with no highlight submits the typed text, even when nothing matches", async () => {
    const { page, close } = await open()
    await search(page).focus()
    await page.keyboard.type("kotlin")
    await settle(page)
    expect(await expanded(page, "Search")).toBe(false)
    expect(await ax(page, "listbox")).toHaveLength(0)
    expect(await page.getByText("No results").count()).toBe(0)
    await press(page, "Enter")
    await settle(page)
    expect(await status(page)).toBe("Searched: kotlin")
    expect(await search(page).inputValue()).toBe("kotlin")
    await expectFocus(page, "combobox", "Search")
    await close()
  })

  it("Escape closes the list and keeps the text; a second Escape clears it", async () => {
    const { page, close } = await open()
    await search(page).focus()
    await page.keyboard.type("react")
    await settle(page)
    expect(await expanded(page, "Search")).toBe(true)
    await press(page, "Escape")
    await settle(page)
    expect(await expanded(page, "Search")).toBe(false)
    expect(await ax(page, "listbox")).toHaveLength(0)
    expect(await search(page).inputValue()).toBe("react")
    await press(page, "Escape")
    await settle(page)
    expect(await search(page).inputValue()).toBe("")
    await expectFocus(page, "combobox", "Search")
    await close()
  })

  it("a click on a suggestion fills it in and keeps focus; Tab closes the list and keeps the text", async () => {
    const { page, close } = await open()
    await search(page).focus()
    await page.keyboard.type("vue")
    await settle(page)
    await page.getByRole("option", { name: "vue v-model" }).click()
    await settle(page)
    expect(await search(page).inputValue()).toBe("vue v-model")
    expect(await ax(page, "listbox")).toHaveLength(0)
    await expectFocus(page, "combobox", "Search")
    await page.keyboard.press("Control+A")
    await page.keyboard.type("re")
    await settle(page)
    expect(await expanded(page, "Search")).toBe(true)
    await press(page, "Tab")
    await settle(page)
    expect(await expanded(page, "Search")).toBe(false)
    expect(await search(page).inputValue()).toBe("re")
    await expectFocus(page, "combobox", "Email")
    await close()
  })

  it("filter: none shows the app's suggestions as given and they narrow as the app rebuilds them", async () => {
    const { page, close } = await open()
    expect((await ax(page, "combobox", "Email"))[0]!.description).toBe("The app builds these from what you type.")
    await email(page).focus()
    await page.keyboard.type("ana@")
    await settle(page)
    expect(await expanded(page, "Email")).toBe(true)
    expect((await ax(page, "option")).map((option) => option.name)).toEqual([
      "ana@gmail.com",
      "ana@proton.me",
      "ana@outlook.com"
    ])
    await page.keyboard.type("p")
    await settle(page)
    expect((await ax(page, "option")).map((option) => option.name)).toEqual(["ana@proton.me"])
    await page.getByRole("option", { name: "ana@proton.me" }).click()
    await settle(page)
    expect(await email(page).inputValue()).toBe("ana@proton.me")
    await expectFocus(page, "combobox", "Email")
    await close()
  })

  it("typing in the middle of the text keeps the caret where it was", async () => {
    const { page, close } = await open()
    await search(page).focus()
    await page.keyboard.type("react")
    await settle(page)
    await press(page, "ArrowLeft", "ArrowLeft")
    await page.keyboard.type("X")
    await settle(page)
    expect(await search(page).inputValue()).toBe("reaXct")
    await close()
  })

  it("a disabled field can't be focused or changed", async () => {
    const { page, close } = await open()
    const disabled = page.getByRole("combobox", { name: "Disabled" })
    expect(await disabled.isDisabled()).toBe(true)
    expect(await disabled.inputValue()).toBe("Banana")
    await close()
  })

  it("fits at 390px wide", async () => {
    const { page, close } = await open({ width: 390 })
    await search(page).focus()
    await page.keyboard.type("e")
    await settle(page)
    const box = await page.getByRole("listbox").boundingBox()
    expect(box).not.toBeNull()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(390)
    await close()
  })
})
