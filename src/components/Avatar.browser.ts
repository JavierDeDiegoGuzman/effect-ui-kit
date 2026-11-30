import { describe, expect, it } from "vitest"
import { ax, useDemo } from "../../browser/harness.ts"

const open = useDemo("Avatar")

describe("Avatar in a browser", () => {
  it("is an image named by the person and their status, and nothing is focusable", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "image", "Ada Lovelace, online")).toHaveLength(1)
    await page.keyboard.press("Tab")
    expect(await page.evaluate(() => document.activeElement?.className ?? "")).not.toMatch(/ui-avatar/)
    expect(errors).toEqual([])
    await close()
  })

  it("a broken picture ends showing the initials", async () => {
    const { page, close } = await open()
    const avatar = page.getByRole("img", { name: "Katherine Johnson" }).first()
    // The app got `onError` and set `failed`, so the picture is gone.
    await expect.poll(() => avatar.locator("img").count()).toBe(0)
    expect(await avatar.textContent()).toBe("KJ")
    await close()
  })

  it("the group is named by its label and says how many more there are", async () => {
    const { page, close } = await open()
    expect(await ax(page, "group", "Core team")).toHaveLength(1)
    expect(await ax(page, "image", "3 more")).toHaveLength(1)
    await close()
  })
})
