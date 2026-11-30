import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Switch")

describe("Switch in a browser", () => {
  it("is a switch named by its label; Space and click toggle it", async () => {
    const { page, errors, close } = await open()
    expect((await ax(page, "switch", "Debug"))[0]!.props.checked).toBe("false")
    await page.getByRole("switch", { name: "Debug" }).focus()
    await expectFocus(page, "switch", "Debug")
    await press(page, "Space")
    await settle(page)
    expect((await ax(page, "switch", "Debug"))[0]!.props.checked).toBe("true")
    await page.getByText("Debug", { exact: true }).click()
    await settle(page)
    expect((await ax(page, "switch", "Debug"))[0]!.props.checked).toBe("false")
    expect(errors).toEqual([])
    await close()
  })

  it("a disabled switch is skipped by Tab", async () => {
    const { page, close } = await open()
    await page.getByRole("switch", { name: "Sync" }).focus()
    await press(page, "Tab")
    expect((await ax(page, "switch", "Disabled"))[0]!.props.disabled).toBe(true)
    const f = await page.evaluate(() => document.activeElement?.getAttribute("role"))
    expect(f).not.toBe("switch")
    await close()
  })
})
