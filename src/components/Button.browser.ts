import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Button")

describe("Button in a browser", () => {
  it("Enter and Space press it; an icon-only button is named", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "button", "Add")).toHaveLength(1)
    await page.getByRole("button", { name: "Primary" }).focus()
    await expectFocus(page, "button", "Primary")
    await press(page, "Enter")
    await settle(page)
    expect(await page.getByRole("status").textContent()).toBe("Pressed Primary.")
    await press(page, "Tab")
    await expectFocus(page, "button", "Secondary")
    await press(page, "Space")
    await settle(page)
    expect(await page.getByRole("status").textContent()).toBe("Pressed Secondary.")
    await page.getByRole("button", { name: "Add" }).click()
    await settle(page)
    expect(await page.getByRole("status").textContent()).toBe("Pressed Add.")
    expect(errors).toEqual([])
    await close()
  })

  it("a pending button stays focusable, says it is busy and ignores presses", async () => {
    const { page, close } = await open()
    const saving = page.getByRole("button", { name: "Saving…" })
    expect(await saving.getAttribute("aria-busy")).toBe("true")
    await saving.focus()
    await expectFocus(page, "button", "Saving…")
    await press(page, "Enter")
    await settle(page)
    expect(await page.getByRole("status").textContent()).toBe("Press a button.")
    expect(await page.getByRole("button", { name: "Disabled" }).isDisabled()).toBe(true)
    await close()
  })
})
