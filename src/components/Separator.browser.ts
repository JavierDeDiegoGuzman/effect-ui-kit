import { describe, expect, it } from "vitest"
import { ax, press, useDemo } from "../../browser/harness.ts"

const open = useDemo("Separator")

describe("Separator in a browser", () => {
  it("is a separator with its orientation in the accessibility tree", async () => {
    const { page, errors, close } = await open()
    const separators = await ax(page, "separator")
    // One horizontal, two vertical and the labelled one. Decorative lines are absent.
    expect(separators).toHaveLength(4)
    expect(separators.filter((s) => s.props.orientation === "vertical")).toHaveLength(2)
    expect(separators.filter((s) => s.props.orientation === "horizontal")).toHaveLength(2)
    expect(errors).toEqual([])
    await close()
  })

  it("is skipped by Tab", async () => {
    const { page, close } = await open()
    for (let i = 0; i < 12; i++) {
      await press(page, "Tab")
      const className = await page.evaluate(() => document.activeElement?.className ?? "")
      expect(className).not.toMatch(/ui-separator/)
    }
    await close()
  })

  it("leaves decorative lines out of the accessibility tree", async () => {
    const { page, close } = await open()
    expect(await page.locator(".ui-separator.is-decorative").count()).toBeGreaterThan(0)
    const names = (await ax(page, "separator")).map((s) => s.name)
    expect(names).not.toContain("A decorative line adds no information.")
    expect(await ax(page, "separator")).toHaveLength(4)
    await close()
  })

  it("shows the label text of a labelled line", async () => {
    const { page, close } = await open()
    expect(await page.getByText("or", { exact: true }).isVisible()).toBe(true)
    expect(await ax(page, "StaticText", "or")).toHaveLength(1)
    await close()
  })
})
