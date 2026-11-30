import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Select")

const first = async <T>(values: ReadonlyArray<T>): Promise<T> => {
  const [value] = values
  if (value === undefined) throw new Error("expected one match")
  return value
}

describe("Select in a browser", () => {
  it("is a combobox named by its label that shows its value, and choosing changes it", async () => {
    const { page, errors, close } = await open()
    const plan = page.getByRole("combobox", { name: "Plan" })
    const initial = await first(await ax(page, "combobox", "Plan"))
    expect(initial.description).toBe("Change or cancel at any time.")
    expect(initial.props.expanded).toBe(false)
    expect(await plan.inputValue()).toBe("")
    await plan.selectOption("pro")
    await settle(page)
    expect(await plan.inputValue()).toBe("pro")
    expect(await page.getByRole("status").textContent()).toBe("pro · geist · none · newest")
    expect(errors).toEqual([])
    await close()
  })

  it("ArrowDown opens the picker; arrows move and Enter picks; Escape closes with focus on the select", async () => {
    const { page, errors, close } = await open()
    const plan = page.getByRole("combobox", { name: "Plan" })
    const opened = () => page.evaluate(() => document.querySelector("#demo-plan")!.matches(":open"))
    await plan.focus()
    await expectFocus(page, "combobox", "Plan")
    await press(page, "ArrowDown")
    await settle(page)
    // Headless Chromium opens the native picker rather than changing the value.
    expect(await opened()).toBe(true)
    expect((await first(await ax(page, "combobox", "Plan"))).props.expanded).toBe(true)
    expect(await plan.inputValue()).toBe("")
    await press(page, "ArrowDown", "Enter")
    await settle(page)
    expect(await opened()).toBe(false)
    expect(await plan.inputValue()).toBe("starter")
    expect(await page.getByRole("status").textContent()).toBe("starter · geist · none · newest")
    // Escape closes without choosing and leaves focus on the select.
    await press(page, "ArrowDown")
    await settle(page)
    expect(await opened()).toBe(true)
    await press(page, "Escape")
    await settle(page)
    expect(await opened()).toBe(false)
    await expectFocus(page, "combobox", "Plan")
    expect(await plan.inputValue()).toBe("starter")
    expect(errors).toEqual([])
    await close()
  })

  it("a disabled option can't be chosen", async () => {
    const { page, close } = await open()
    const plan = page.getByRole("combobox", { name: "Plan" })
    expect((await first(await ax(page, "option", "Enterprise"))).props.disabled).toBe(true)
    await plan.focus()
    // Typeahead skips it: nothing else starts with "e", so the value stays.
    await page.keyboard.type("e")
    await settle(page)
    expect(await plan.inputValue()).toBe("")
    // The browser forgets the typed letters after a pause.
    await page.waitForTimeout(1200)
    // It also skips the disabled placeholder: the next option starting with "s".
    await page.keyboard.type("s")
    await settle(page)
    expect(await plan.inputValue()).toBe("starter")
    await close()
  })

  it("an error makes the select invalid, the description is read, and fixing it clears both", async () => {
    const { page, errors, close } = await open()
    const workspace = (await first(await ax(page, "combobox", "Workspace")))
    expect(workspace.props.invalid).toBe("true")
    expect(workspace.description).toBe("A team space. Pick a workspace.")
    expect((await first(await ax(page, "combobox", "Region"))).props.disabled).toBe(true)
    await page.getByRole("combobox", { name: "Workspace" }).selectOption("acme")
    await settle(page)
    const fixed = await first(await ax(page, "combobox", "Workspace"))
    expect(fixed.props.invalid).toBe("false")
    expect(fixed.description).toBe("A team space.")
    expect(await page.getByRole("status").textContent()).toBe("none · geist · acme · newest")
    expect(errors).toEqual([])
    await close()
  })
})
