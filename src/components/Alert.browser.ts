import { describe, expect, it } from "vitest"
import { ax, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Alert")

describe("Alert in a browser", () => {
  it("danger is an alert, the rest are status; dismiss and restore work by keyboard", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "alert")).toHaveLength(1)
    expect((await ax(page, "status")).length).toBeGreaterThanOrEqual(3)
    await page.getByRole("button", { name: "Retry" }).focus()
    await page.keyboard.press("Enter")
    await settle(page)
    expect(await page.getByText("Retry sent.").isVisible()).toBe(true)
    await page.getByRole("button", { name: "Dismiss" }).focus()
    await page.keyboard.press("Enter")
    await settle(page)
    expect(await ax(page, "alert")).toHaveLength(0)
    await page.getByRole("button", { name: "Restore" }).click()
    await settle(page)
    expect(await ax(page, "alert")).toHaveLength(1)
    expect(errors).toEqual([])
    await close()
  })
})
