import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("PasswordInput")

describe("PasswordInput in a browser", () => {
  it("is a textbox named by its label and described; the toggle is a button that isn't pressed", async () => {
    const { page, errors, close } = await open()
    const field = (await ax(page, "textbox", "New password"))[0]!
    expect(field.description).toBe("At least 12 characters")
    expect(field.props.invalid).toBe("false")
    expect((await ax(page, "button", "Show password"))[0]!.props.pressed).toBe("false")
    expect(await page.getByRole("textbox", { name: "Password", exact: true }).getAttribute("type")).toBe("password")
    expect(await page.getByRole("button", { name: "Show password", exact: true }).getAttribute("aria-controls")).toBe("demo-sign-in")
    expect(errors).toEqual([])
    await close()
  })

  it("clicking the toggle shows the password and keeps its name; pressing again hides it", async () => {
    const { page, close } = await open()
    await page.getByRole("button", { name: "Show password", exact: true }).click()
    await settle(page)
    expect((await ax(page, "button", "Show password"))[0]!.props.pressed).toBe("true")
    expect(await page.getByRole("textbox", { name: "Password", exact: true }).getAttribute("type")).toBe("text")
    await page.getByRole("button", { name: "Show password", exact: true }).click()
    await settle(page)
    expect((await ax(page, "button", "Show password"))[0]!.props.pressed).toBe("false")
    expect(await page.getByRole("textbox", { name: "Password", exact: true }).getAttribute("type")).toBe("password")
    await close()
  })

  it("Space and Enter on the focused toggle toggle it and keep focus on the toggle", async () => {
    const { page, close } = await open()
    await page.getByRole("button", { name: "Show password", exact: true }).focus()
    await expectFocus(page, "button", "Show password")
    await press(page, "Space")
    await settle(page)
    expect((await ax(page, "button", "Show password"))[0]!.props.pressed).toBe("true")
    await expectFocus(page, "button", "Show password")
    await press(page, "Enter")
    await settle(page)
    expect((await ax(page, "button", "Show password"))[0]!.props.pressed).toBe("false")
    await expectFocus(page, "button", "Show password")
    await press(page, "Tab")
    await expectFocus(page, "textbox", "New password")
    await close()
  })

  it("a mouse click on the toggle keeps focus in the input", async () => {
    const { page, close } = await open()
    await page.getByRole("textbox", { name: "Password", exact: true }).click()
    await expectFocus(page, "textbox", "Password")
    await page.getByRole("button", { name: "Show password", exact: true }).click()
    await settle(page)
    await expectFocus(page, "textbox", "Password")
    expect(await page.getByRole("textbox", { name: "Password", exact: true }).getAttribute("type")).toBe("text")
    await close()
  })

  it("Enter in the input sends onEnter and never toggles", async () => {
    const { page, close } = await open()
    await page.getByRole("textbox", { name: "Password", exact: true }).focus()
    await press(page, "Enter")
    await settle(page)
    expect(await page.getByRole("status").textContent()).toContain("Signed in 1 times.")
    expect((await ax(page, "button", "Show password"))[0]!.props.pressed).toBe("false")
    await close()
  })

  it("a disabled field disables the input and the toggle", async () => {
    const { page, close } = await open()
    expect(await page.getByRole("textbox", { name: "Disabled" }).isDisabled()).toBe(true)
    expect(await page.getByRole("button", { name: "Show disabled password" }).isDisabled()).toBe(true)
    expect((await ax(page, "textbox", "Disabled"))[0]!.props.disabled).toBe(true)
    await close()
  })

  it("a read-only field can still be shown, and its value stays", async () => {
    const { page, close } = await open()
    expect(await page.getByRole("textbox", { name: "Recovery key" }).getAttribute("readonly")).not.toBeNull()
    await page.getByRole("button", { name: "Show recovery key" }).click()
    await settle(page)
    expect(await page.getByRole("textbox", { name: "Recovery key" }).getAttribute("type")).toBe("text")
    expect((await ax(page, "button", "Show recovery key"))[0]!.props.pressed).toBe("true")
    expect(await page.getByRole("textbox", { name: "Recovery key" }).inputValue()).toBe("7Hq2-vX9p-Lm4c")
    await close()
  })

  it("a new password starts shown and the error follows what is typed", async () => {
    const { page, close } = await open()
    expect(await page.getByRole("textbox", { name: "Wi-Fi password" }).getAttribute("type")).toBe("text")
    expect((await ax(page, "button", "Show Wi-Fi password"))[0]!.props.pressed).toBe("true")
    await page.getByRole("textbox", { name: "New password" }).fill("short")
    await settle(page)
    expect((await ax(page, "textbox", "New password"))[0]!.props.invalid).toBe("true")
    expect((await ax(page, "textbox", "New password"))[0]!.description).toBe(
      "At least 12 characters Use at least 12 characters."
    )
    await page.getByRole("textbox", { name: "New password" }).fill("long-enough-12")
    await settle(page)
    expect((await ax(page, "textbox", "New password"))[0]!.props.invalid).toBe("false")
    expect(await page.getByText("Use at least 12 characters.").count()).toBe(0)
    await close()
  })
})
