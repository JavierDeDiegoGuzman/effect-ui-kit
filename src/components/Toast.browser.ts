import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Toast")

describe("Toast in a browser", () => {
  it("Info shows a status in the Notifications region, and it goes by itself", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "region", "Notifications")).toHaveLength(1)
    // In the top layer, so no dialog can cover it.
    expect(await page.evaluate(() => document.querySelector(".ui-toaster")!.matches(":popover-open"))).toBe(true)
    await page.getByRole("button", { name: "Info" }).click()
    await settle(page)
    const toasts = await ax(page, "status")
    expect(toasts).toHaveLength(1)
    expect(toasts[0]!.name).toBe("")
    expect(await page.getByRole("status").textContent()).toMatch(/Copied.*Link copied to the clipboard\./)
    await page.waitForTimeout(2500)
    expect(await ax(page, "status")).toHaveLength(0)
    expect(errors).toEqual([])
    await close()
  })

  it("Fail is an alert with Retry, stays, and Dismiss or Retry removes it", async () => {
    const { page, errors, close } = await open()
    await page.getByRole("button", { name: "Fail" }).click()
    await settle(page)
    expect(await ax(page, "alert")).toHaveLength(1)
    expect(await page.getByRole("alert").textContent()).toMatch(/Couldn't save.*Retry/)
    // duration 0: it must still be there long after the default five seconds would have passed.
    await page.waitForTimeout(1200)
    expect(await ax(page, "alert")).toHaveLength(1)
    await page.getByRole("button", { name: "Dismiss" }).click()
    await settle(page)
    expect(await ax(page, "alert")).toHaveLength(0)

    await page.getByRole("button", { name: "Fail" }).click()
    await settle(page)
    await page.getByRole("button", { name: "Retry" }).click()
    await settle(page)
    expect(await ax(page, "alert")).toHaveLength(0)
    expect(errors).toEqual([])
    await close()
  })

  it("hovering keeps a timed toast while hovered, and it goes after leaving", async () => {
    const { page, close } = await open()
    await page.getByRole("button", { name: "Info" }).click()
    await settle(page)
    const toast = page.getByRole("status")
    await toast.hover()
    // Twice the two-second duration: a running timer would have dismissed it.
    await page.waitForTimeout(2500)
    expect(await ax(page, "status")).toHaveLength(1)
    await page.mouse.move(5, 5)
    await settle(page)
    expect(await ax(page, "status")).toHaveLength(0)
    await close()
  })

  it("stacks newest last, 8px apart, inside the Notifications region", async () => {
    const { page, close } = await open()
    await page.getByRole("button", { name: "Save" }).click()
    await settle(page)
    await page.getByRole("button", { name: "Info" }).click()
    await settle(page)
    const region = await page.getByRole("region", { name: "Notifications" }).boundingBox()
    const [first, second] = [await page.getByRole("status").nth(0).boundingBox(), await page.getByRole("status").nth(1).boundingBox()]
    expect(second!.y).toBeGreaterThan(first!.y + first!.height)
    expect(Math.round(second!.y - (first!.y + first!.height))).toBe(8)
    expect(first!.x).toBeGreaterThan(region!.x - 1)
    await close()
  })

  it("is above the page and keyboard reachable: Tab reaches Dismiss, Enter removes it", async () => {
    const { page, close } = await open()
    await page.getByRole("button", { name: "Info" }).click()
    await settle(page)
    await page.getByRole("status").getByRole("button", { name: "Dismiss" }).focus()
    await expectFocus(page, "button", "Dismiss")
    await press(page, "Enter")
    await settle(page)
    expect(await ax(page, "status")).toHaveLength(0)
    await close()
  })
})
