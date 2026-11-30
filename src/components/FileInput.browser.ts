import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("FileInput")

const images = (page: Page) => page.locator("#demo-images")

const imagesZone = (page: Page) => page.locator(".ui-fileinput").filter({ has: page.locator("#demo-images") })

const status = (page: Page) => page.getByRole("status").textContent()

describe("FileInput in a browser", () => {
  it("reports the files chosen in the picker, and lists them", async () => {
    const { page, errors, close } = await open()
    await images(page).setInputFiles([
      { name: "one.png", mimeType: "image/png", buffer: Buffer.from("one") },
      { name: "two.png", mimeType: "image/png", buffer: Buffer.from("two") }
    ])
    await settle(page)
    await expect(status(page)).resolves.toBe("Chosen: one.png, two.png.")
    await expect(page.getByText("one.png", { exact: true }).isVisible()).resolves.toBe(true)

    await page.getByRole("button", { name: "Remove" }).first().click()
    await settle(page)
    await expect(status(page)).resolves.toBe("Chosen: two.png.")
    expect(errors).toEqual([])
    await close()
  })

  it("shows why a file was rejected", async () => {
    const { page, close } = await open()
    await images(page).setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("text") })
    await settle(page)
    await expect(page.getByRole("alert").textContent()).resolves.toContain("notes.txt: not an accepted type")
    await expect(status(page)).resolves.toBe("No images chosen.")

    await images(page).setInputFiles({
      name: "big.png",
      mimeType: "image/png",
      buffer: Buffer.alloc(2 * 1024 * 1024 + 1)
    })
    await settle(page)
    await expect(page.getByRole("alert").textContent()).resolves.toContain("big.png: larger than 2 MB")
    await close()
  })

  it("takes Tab to the input and shows the focus ring on the label", async () => {
    const { page, close } = await open()
    await page.locator("body").click()
    for (let attempt = 0; attempt < 12; attempt++) {
      if (await page.evaluate(() => document.activeElement?.id) === "demo-images") break
      await press(page, "Tab")
    }
    await expect(page.evaluate(() => document.activeElement?.id)).resolves.toBe("demo-images")
    await expectFocus(page, "button", "Images")
    const [input] = await ax(page, "button", "Images")
    expect(input?.description).toBe("PNG, JPG or GIF, up to 2 MB each.")
    const outline = await page.locator('label[for="demo-images"]').evaluate((element) => {
      const style = getComputedStyle(element)
      return `${style.outlineStyle} ${style.outlineWidth}`
    })
    expect(outline).toBe("solid 2px")
    await close()
  })

  // One picker per page: a second one can't open while the first is still pending.
  it.each(["Space", "Enter"])("opens the picker from the keyboard with %s", async (key) => {
    const { page, close } = await open()
    await images(page).focus()
    // Press only once focus is really on the file input, and listen from the same moment.
    await page.waitForFunction(() => document.activeElement instanceof HTMLInputElement && document.activeElement.type === "file")
    await Promise.all([page.waitForEvent("filechooser"), press(page, key)])
    await close()
  })

  it("reports a dropped file and shows the zone while dragging", async () => {
    const { page, errors, close } = await open()
    const zone = imagesZone(page)
    const dataTransfer = await page.evaluateHandle(() => {
      const transfer = new DataTransfer()
      transfer.items.add(new File(["x"], "drop.png", { type: "image/png" }))
      return transfer
    })
    await zone.dispatchEvent("dragenter", { dataTransfer })
    await settle(page)
    await expect(zone.evaluate((element) => element.classList.contains("is-dragging"))).resolves.toBe(true)

    await zone.dispatchEvent("dragover", { dataTransfer })
    await settle(page)
    await zone.dispatchEvent("drop", { dataTransfer })
    await settle(page)
    await expect(status(page)).resolves.toBe("Chosen: drop.png.")
    await expect(zone.evaluate((element) => element.classList.contains("is-dragging"))).resolves.toBe(false)
    expect(errors).toEqual([])
    await close()
  })
})
