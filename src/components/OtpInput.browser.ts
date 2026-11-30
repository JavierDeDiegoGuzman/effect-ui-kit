import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("OtpInput")

/** The visible slots of the field whose input has this id. */
const slots = (page: Page, id: string) =>
  page.locator(`#${id}`).locator("..").locator(".ui-otp-slot")

describe("OtpInput in a browser", () => {
  it("is one textbox named by its label, with its description and the autofill hints", async () => {
    const { page, errors, close } = await open()
    const code = (await ax(page, "textbox", "Verification code"))[0]!
    expect(code.name).toBe("Verification code")
    expect(code.description).toBe("Enter the six-digit code we sent to ada@example.com.")
    expect(code.value).toBe("123")
    expect(
      await page.locator("#demo-code").locator("..").locator(".ui-otp-slots").getAttribute("aria-hidden")
    ).toBe("true")
    expect(await page.locator("#demo-code").getAttribute("autocomplete")).toBe("one-time-code")
    expect(await page.locator("#demo-code").getAttribute("inputmode")).toBe("numeric")

    // One tab stop per field: the visual slots are hidden from the browser.
    await page.getByRole("textbox", { name: "Verification code" }).focus()
    await expectFocus(page, "textbox", "Verification code")
    await press(page, "Tab")
    await expectFocus(page, "textbox", "Recovery code")
    await press(page, "Tab")
    await expectFocus(page, "textbox", "Expired code")
    expect(errors).toEqual([])
    await close()
  })

  it("typing fills the slots, completes the code, ignores letters and deletes with Backspace", async () => {
    const { page, close } = await open()
    const code = page.getByRole("textbox", { name: "Verification code" })
    expect(await slots(page, "demo-code").allTextContents()).toEqual(["1", "2", "3", "", "", ""])
    expect(await page.locator("#demo-code").locator("..").locator(".ui-otp-separator").count()).toBe(1)

    await code.click()
    await expectFocus(page, "textbox", "Verification code")
    await code.fill("")
    await page.keyboard.type("123456")
    await settle(page)
    expect(await slots(page, "demo-code").allTextContents()).toEqual(["1", "2", "3", "4", "5", "6"])
    expect(await page.getByRole("status").textContent()).toBe("Verified")
    expect((await ax(page, "textbox", "Verification code"))[0]!.value).toBe("123456")

    // A letter is not part of a digits code.
    await code.fill("")
    await page.keyboard.type("12a34")
    await settle(page)
    expect(await code.inputValue()).toBe("1234")
    expect(await slots(page, "demo-code").allTextContents()).toEqual(["1", "2", "3", "4", "", ""])

    await press(page, "Backspace")
    await settle(page)
    expect(await code.inputValue()).toBe("123")
    expect(await page.getByRole("status").textContent()).toBe("3 of 6 digits")
    await close()
  })

  it("a pasted code with a dash fills every slot", async () => {
    const { page, close } = await open()
    await page.getByRole("textbox", { name: "Verification code" }).click()
    await page.getByRole("textbox", { name: "Verification code" }).fill("")
    await page.keyboard.insertText("123-456")
    await settle(page)
    expect(await page.locator("#demo-code").inputValue()).toBe("123456")
    expect(await slots(page, "demo-code").allTextContents()).toEqual(["1", "2", "3", "4", "5", "6"])
    expect(await page.getByRole("status").textContent()).toBe("Verified")
    await close()
  })

  it("an alphanumeric code takes letters and digits, in capitals", async () => {
    const { page, close } = await open()
    await page.getByRole("textbox", { name: "Recovery code" }).focus()
    await page.keyboard.type("ab12")
    await settle(page)
    expect(await page.locator("#demo-recovery").inputValue()).toBe("AB12")
    expect(await slots(page, "demo-recovery").allTextContents()).toEqual(["A", "B", "1", "2"])
    expect(await page.locator("#demo-recovery").getAttribute("inputmode")).toBe("text")
    expect(await page.locator("#demo-recovery").getAttribute("autocapitalize")).toBe("characters")
    await close()
  })

  it("a disabled code can't be focused or typed into", async () => {
    const { page, close } = await open()
    expect((await ax(page, "textbox", "Disabled code"))[0]!.props.disabled).toBe(true)
    await page.locator("#demo-disabled").focus()
    await settle(page)
    expect(await page.evaluate(() => document.activeElement?.id)).not.toBe("demo-disabled")
    await page.keyboard.type("0")
    await settle(page)
    expect(await page.locator("#demo-disabled").inputValue()).toBe("482913")
    await close()
  })

  it("an expired code is invalid and is read with its error", async () => {
    const { page, errors, close } = await open()
    const expired = (await ax(page, "textbox", "Expired code"))[0]!
    expect(expired.props.invalid).toBe("true")
    expect(expired.description).toContain("That code has expired. Request a new one.")
    expect(errors).toEqual([])
    await close()
  })
})
