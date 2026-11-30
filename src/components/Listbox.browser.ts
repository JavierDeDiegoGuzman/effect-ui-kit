import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Listbox")

/** The `selected` state of the one option with this name, as the accessibility tree reports it. */
const isSelected = async (page: Page, name: string) => {
  const nodes = await ax(page, "option", name)
  expect(nodes).toHaveLength(1)
  return nodes[0]!.props.selected === true || nodes[0]!.props.selected === "true"
}

describe("Listbox in a browser", () => {
  it("is a named listbox; Tab lands on the selected option; arrows move and select, skip disabled and wrap", async () => {
    const { page, errors, close } = await open()
    const list = await ax(page, "listbox", "Fruit")
    expect(list).toHaveLength(1)
    expect(await isSelected(page, "Apple")).toBe(true)

    await press(page, "Tab")
    await expectFocus(page, "option", "Apple")

    // ArrowDown moves the selection with the focus, skipping the disabled Date.
    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "option", "Banana")
    expect(await isSelected(page, "Banana")).toBe(true)
    expect(await isSelected(page, "Apple")).toBe(false)
    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "option", "Cherry")
    expect(await page.getByRole("option", { name: "Cherry" }).getAttribute("aria-disabled")).toBeNull()
    expect(await page.getByRole("option", { name: "Date" }).getAttribute("aria-disabled")).toBe("true")
    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "option", "Elderberry")

    // ArrowUp wraps from the first option to the last.
    await page.getByRole("option", { name: "Apple" }).focus()
    await press(page, "ArrowUp")
    await settle(page)
    await expectFocus(page, "option", "Kiwi")
    expect(await isSelected(page, "Kiwi")).toBe(true)

    await press(page, "Home")
    await settle(page)
    await expectFocus(page, "option", "Apple")
    await press(page, "End")
    await settle(page)
    await expectFocus(page, "option", "Kiwi")

    // Typing finds the next option starting with the letter, and selects it.
    await page.getByRole("option", { name: "Apple" }).focus()
    await press(page, "b")
    await settle(page)
    await expectFocus(page, "option", "Banana")
    expect(await isSelected(page, "Banana")).toBe(true)
    expect(await page.getByRole("status").first().textContent()).toBe("Fruit: Banana")

    // The list is one tab stop: Tab leaves it for the next list's selected option.
    await press(page, "Tab")
    await expectFocus(page, "option", "Extra cheese")

    // A click selects, and Escape leaves the selection alone.
    await page.getByRole("option", { name: "Fig" }).click()
    await settle(page)
    expect(await page.getByRole("status").first().textContent()).toBe("Fruit: Fig")
    expect(await isSelected(page, "Fig")).toBe(true)
    await press(page, "Escape")
    await settle(page)
    expect(await page.getByRole("status").first().textContent()).toBe("Fruit: Fig")

    expect(errors).toEqual([])
    await close()
  })

  it("multiple: Space toggles, Shift+ArrowDown extends from the anchor, Ctrl+A selects all and clears", async () => {
    const { page, errors, close } = await open()
    expect((await ax(page, "listbox", "Pizza toppings"))[0]!.props.multiselectable).toBe(true)
    const toppings = await ax(page, "listbox", "Pizza toppings")
    expect(toppings).toHaveLength(1)
    const basil = await ax(page, "option", "Basil")
    expect(basil).toHaveLength(1)
    expect(basil[0]!.description).toBe("Fresh leaves, added after baking")
    const status = page.getByRole("status").nth(1)
    expect(await status.textContent()).toBe("Toppings: Extra cheese, Olive")

    // Arrows only move the focus in a multiple list.
    await page.getByRole("option", { name: "Basil" }).focus()
    await press(page, "ArrowDown")
    await settle(page)
    await expectFocus(page, "option", "Extra cheese")
    expect(await status.textContent()).toBe("Toppings: Extra cheese, Olive")

    // Space toggles the focused option.
    await press(page, " ")
    await settle(page)
    expect(await status.textContent()).toBe("Toppings: Olive")
    await page.getByRole("option", { name: "Basil" }).focus()
    await press(page, " ")
    await settle(page)
    expect(await status.textContent()).toBe("Toppings: Basil, Olive")
    expect(await isSelected(page, "Basil")).toBe(true)

    // Shift+ArrowDown moves and extends the range from the last option chosen.
    await press(page, "Shift+ArrowDown")
    await settle(page)
    await expectFocus(page, "option", "Extra cheese")
    await press(page, "Shift+ArrowDown")
    await settle(page)
    await expectFocus(page, "option", "Olive")
    expect(await status.textContent()).toBe("Toppings: Basil, Extra cheese, Olive")

    // Ctrl+A selects every enabled option, skipping the disabled Mushroom, and again clears them.
    await press(page, "Control+a")
    await settle(page)
    expect(await status.textContent()).toBe("Toppings: Basil, Extra cheese, Olive, Onion, Pepper")
    expect(await isSelected(page, "Mushroom")).toBe(false)
    await press(page, "Control+a")
    await settle(page)
    expect(await status.textContent()).toBe("Toppings: nothing")
    expect(await isSelected(page, "Basil")).toBe(false)

    expect(errors).toEqual([])
    await close()
  })

  it("multiple: a click toggles, and Shift+click selects the range from the anchor", async () => {
    const { page, errors, close } = await open()
    const status = page.getByRole("status").nth(1)

    await page.getByRole("option", { name: "Basil" }).click()
    await settle(page)
    expect(await status.textContent()).toBe("Toppings: Basil, Extra cheese, Olive")

    await page.getByRole("option", { name: "Onion" }).click({ modifiers: ["Shift"] })
    await settle(page)
    expect(await status.textContent()).toBe("Toppings: Basil, Extra cheese, Olive, Onion")
    expect(await isSelected(page, "Onion")).toBe(true)

    // A plain click on a selected option toggles it off.
    await page.getByRole("option", { name: "Onion" }).click()
    await settle(page)
    expect(await status.textContent()).toBe("Toppings: Basil, Extra cheese, Olive")

    // A disabled option can't be chosen.
    await page.getByRole("option", { name: "Mushroom" }).click({ force: true })
    await settle(page)
    expect(await status.textContent()).toBe("Toppings: Basil, Extra cheese, Olive")

    expect(errors).toEqual([])
    await close()
  })

  it("End in the long list scrolls the last option into view", async () => {
    const { page, errors, close } = await open()
    const city = page.getByRole("listbox", { name: "City" })
    expect(await city.getByRole("option").count()).toBe(40)
    expect(await city.evaluate((node) => node.scrollTop)).toBe(0)

    await city.getByRole("option", { name: "Madrid" }).focus()
    await press(page, "End")
    await settle(page)
    await expectFocus(page, "option", "Tokyo")
    expect(await page.getByRole("status").nth(2).textContent()).toBe("City: Tokyo")
    expect(await city.evaluate((node) => node.scrollTop)).toBeGreaterThan(0)
    expect(await city.evaluate((node) => node.scrollTop + node.clientHeight)).toBeGreaterThanOrEqual(
      await city.evaluate((node) => node.scrollHeight - 1)
    )

    expect(errors).toEqual([])
    await close()
  })
})
