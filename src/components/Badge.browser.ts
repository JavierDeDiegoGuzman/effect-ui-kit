import { describe, expect, it } from "vitest"
import { ax, useDemo } from "../../browser/harness.ts"

const open = useDemo("Badge")

describe("Badge in a browser", () => {
  it("is plain text, and a count badge is an image named by its ariaLabel", async () => {
    const { page, errors, close } = await open()
    expect((await ax(page, "image", "3 unread")).length).toBeGreaterThanOrEqual(1)
    expect(await ax(page, "image", "Neutral")).toHaveLength(0)
    // Not focusable.
    await page.keyboard.press("Tab")
    expect(await page.evaluate(() => document.activeElement?.className ?? "")).not.toMatch(/ui-badge/)
    expect(errors).toEqual([])
    await close()
  })
})
