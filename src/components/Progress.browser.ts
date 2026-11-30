import { describe, expect, it } from "vitest"
import { ax, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Progress")

describe("Progress in a browser", () => {
  it("is a progressbar named by its label, with its range, value and visible value", async () => {
    const { page, errors, close } = await open()
    const bars = await ax(page, "progressbar", "Uploading photos")
    expect(bars).toHaveLength(1)
    expect(bars[0]!.props.valuemin).toBe(0)
    expect(bars[0]!.props.valuemax).toBe(100)
    const bar = page.getByRole("progressbar", { name: "Uploading photos" })
    expect(await bar.getAttribute("aria-valuenow")).toBe("40")
    expect(await page.getByText("40%", { exact: true }).isVisible()).toBe(true)
    expect(errors).toEqual([])
    await close()
  })

  it("an indeterminate bar has no value and animates unless motion is reduced", async () => {
    const { page, close } = await open()
    expect(await ax(page, "progressbar", "Connecting to server")).toHaveLength(1)
    const bar = page.getByRole("progressbar", { name: "Connecting to server" })
    expect(await bar.getAttribute("aria-valuenow")).toBeNull()
    const fill = bar.locator(".ui-progress-fill")
    expect(await fill.getAttribute("style")).toBeNull()
    const motion = () =>
      fill.evaluate((node) => {
        const style = getComputedStyle(node)
        return { animation: style.animationName, opacity: style.opacity }
      })
    // The harness opens with reduced motion; the still, full-width bar is shown.
    expect(await motion()).toEqual({ animation: "none", opacity: "0.35" })
    await page.emulateMedia({ reducedMotion: "no-preference" })
    expect((await motion()).animation).toBe("ui-progress-sweep")
    await page.emulateMedia({ reducedMotion: "reduce" })
    expect((await motion()).animation).toBe("none")
    await close()
  })

  it("valueLabel is the value text for screen readers", async () => {
    const { page, close } = await open()
    const bar = page.getByRole("progressbar", { name: "Account setup" })
    expect(await bar.getAttribute("aria-valuenow")).toBe("3")
    expect(await bar.getAttribute("aria-valuemax")).toBe("12")
    expect(await bar.getAttribute("aria-valuetext")).toBe("Step 3 of 12")
    expect(await page.getByText("25%", { exact: true }).isVisible()).toBe(true)
    await close()
  })

  it("a hidden label still names the bar", async () => {
    const { page, close } = await open()
    expect(await ax(page, "progressbar", "Background sync")).toHaveLength(1)
    await close()
  })

  it("the Advance button moves the value by 20 and wraps to 0", async () => {
    const { page, errors, close } = await open()
    const bar = page.getByRole("progressbar", { name: "Uploading photos" })
    expect(await bar.getAttribute("aria-valuenow")).toBe("40")
    for (const next of ["60", "80", "100", "0"]) {
      await page.getByRole("button", { name: "Advance" }).click()
      await settle(page)
      expect(await bar.getAttribute("aria-valuenow")).toBe(next)
    }
    expect(errors).toEqual([])
    await close()
  })
})
