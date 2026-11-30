import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Rating")

describe("Rating in a browser", () => {
  it("is a group named by its legend with radios named by their score, and one tab stop", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "group", "Rate your stay")).toHaveLength(1)
    const stay = page.getByRole("group", { name: "Rate your stay" })
    expect(await stay.getByRole("radio").count()).toBe(5)
    for (const name of ["1 star", "2 stars", "3 stars", "4 stars", "5 stars"]) {
      expect(await stay.getByRole("radio", { name }).count()).toBe(1)
    }
    // Tab lands on the checked star.
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "radio", "3 stars")
    // The next Tab leaves the group instead of reaching the other stars.
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "radio", "3.5 stars")
    expect(errors).toEqual([])
    await close()
  })

  it("arrow keys move and check by a step and wrap at the ends", async () => {
    const { page, errors, close } = await open()
    const stay = page.getByRole("group", { name: "Rate your stay" })
    await stay.getByRole("radio", { name: "3 stars" }).focus()
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "radio", "4 stars")
    expect(await stay.getByRole("radio", { name: "4 stars" }).isChecked()).toBe(true)
    expect(await stay.getByRole("radio", { name: "3 stars" }).isChecked()).toBe(false)
    await press(page, "ArrowRight", "ArrowRight")
    await settle(page)
    // Chromium wraps the group from the last radio to the first.
    await expectFocus(page, "radio", "1 star")
    expect(await stay.getByRole("radio", { name: "1 star" }).isChecked()).toBe(true)
    await press(page, "ArrowLeft")
    await settle(page)
    await expectFocus(page, "radio", "5 stars")
    expect(await stay.getByRole("radio", { name: "5 stars" }).isChecked()).toBe(true)
    // Half stars step by 0.5.
    const app = page.getByRole("group", { name: "Rate the app" })
    await app.getByRole("radio", { name: "3.5 stars" }).focus()
    await press(page, "ArrowRight")
    await settle(page)
    await expectFocus(page, "radio", "4 stars")
    expect(await app.getByRole("radio", { name: "4 stars" }).isChecked()).toBe(true)
    expect(await app.getByRole("radio", { name: "3.5 stars" }).isChecked()).toBe(false)
    expect(errors).toEqual([])
    await close()
  })

  it("clicking the fourth star sets the score to 4", async () => {
    const { page, errors, close } = await open()
    const stay = page.getByRole("group", { name: "Rate your stay" })
    await stay.locator(".ui-rating-star").nth(3).click()
    await settle(page)
    expect(await stay.getByRole("radio", { name: "4 stars" }).isChecked()).toBe(true)
    expect(await stay.getByRole("radio", { name: "3 stars" }).isChecked()).toBe(false)
    expect(await page.getByRole("status").textContent()).toBe("You rated your stay 4 out of 5")
    expect(errors).toEqual([])
    await close()
  })

  it("a click or Space on the checked star clears a deselectable rating", async () => {
    const { page, errors, close } = await open()
    const checkout = page.getByRole("group", { name: "How was the checkout?" })
    expect(await checkout.getByRole("radio", { name: "4 stars" }).isChecked()).toBe(true)
    await checkout.locator(".ui-rating-star").nth(3).click()
    await settle(page)
    expect(await checkout.getByRole("radio", { name: "4 stars" }).isChecked()).toBe(false)
    // Space checks an unchecked radio, then clears the checked one.
    await checkout.getByRole("radio", { name: "4 stars" }).focus()
    await press(page, "Space")
    await settle(page)
    expect(await checkout.getByRole("radio", { name: "4 stars" }).isChecked()).toBe(true)
    await press(page, "Space")
    await settle(page)
    expect(await checkout.getByRole("radio", { name: "4 stars" }).isChecked()).toBe(false)
    expect(errors).toEqual([])
    await close()
  })

  it("a read-only rating is one image named by its score and holds nothing focusable", async () => {
    const { page, errors, close } = await open()
    const image = await ax(page, "image", "4.5 out of 5 stars")
    expect(image).toHaveLength(1)
    const average = page.getByRole("group", { name: "Average rating" })
    expect(await average.locator("input").count()).toBe(0)
    const element = page.getByRole("img", { name: "4.5 out of 5 stars" })
    expect(await element.evaluate((node) => node.tabIndex)).toBe(-1)
    expect(errors).toEqual([])
    await close()
  })

  it("hovering the third star of an empty rating fills the first three", async () => {
    const { page, errors, close } = await open()
    const large = page.getByRole("group", { name: "Large rating" })
    const widths = () =>
      large.locator(".ui-rating-fill").evaluateAll((nodes) =>
        nodes.map((node) => Math.round(node.getBoundingClientRect().width))
      )
    expect(await widths()).toEqual([0, 0, 0, 0, 0])
    await large.locator(".ui-rating-star").nth(2).hover()
    await settle(page)
    const preview = await widths()
    expect(preview.slice(0, 3).every((width) => width > 0)).toBe(true)
    expect(preview.slice(3)).toEqual([0, 0])
    await page.mouse.move(0, 0)
    await settle(page)
    expect(await widths()).toEqual([0, 0, 0, 0, 0])
    expect(errors).toEqual([])
    await close()
  })
})
