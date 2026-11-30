import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("TextField")

describe("TextField in a browser", () => {
  it("labels name the fields; the error makes the field invalid and is read", async () => {
    const { page, errors, close } = await open()
    const email = (await ax(page, "textbox", "Email"))[0]!
    expect(email.props.invalid).toBe("true")
    expect(await ax(page, "searchbox", "Search")).toHaveLength(1)
    await page.getByLabel("Email").fill("ada@example.com")
    await settle(page)
    expect((await ax(page, "textbox", "Email"))[0]!.props.invalid).toBe("false")
    expect(await page.getByText("Enter a valid email.").count()).toBe(0)
    expect(errors).toEqual([])
    await close()
  })

  it("Tab moves through the fields, Enter sends from a field, Ctrl+Enter from the text area", async () => {
    const { page, close } = await open()
    await page.getByLabel("Name").focus()
    await press(page, "Tab")
    await expectFocus(page, "textbox", "Email")
    await press(page, "Enter")
    await settle(page)
    expect(await page.getByRole("status").textContent()).toBe("Sent 1 times.")
    await page.getByLabel("Note").focus()
    await page.keyboard.type("a")
    await press(page, "Enter")
    await page.keyboard.type("b")
    await settle(page)
    expect(await page.getByLabel("Note").inputValue()).toBe("a\nb")
    await press(page, "Control+Enter")
    await settle(page)
    expect(await page.getByRole("status").textContent()).toBe("Sent 2 times.")
    await close()
  })
})
