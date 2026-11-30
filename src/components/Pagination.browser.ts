import type { Page } from "playwright-core"
import { describe, expect, it } from "vitest"
import { ax, expectFocus, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Pagination")

const nav = (page: Page, name: string) => page.getByRole("navigation", { name })
const basic = (page: Page) => nav(page, "Pagination")
const status = (page: Page, name: string) => page.locator(`[data-case="${name}"]`)

describe("Pagination in a browser", () => {
  it("is a named navigation with a list, the current page marked and ellipses out of the tree", async () => {
    const { page, errors, close } = await open()
    expect(await ax(page, "navigation", "Pagination")).toHaveLength(1)
    expect((await ax(page, "navigation", "Pagination"))[0]!.name).toBe("Pagination")
    expect(await basic(page).getByRole("list").count()).toBe(1)
    // Chromium's AX tree carries neither `aria-current` nor our page-label
    // text, so the attribute is the check for the current page.
    expect(await basic(page).getByRole("button", { name: "Page 1", exact: true }).getAttribute("aria-current")).toBe("page")
    expect(await basic(page).getByRole("button", { name: "Page 2", exact: true }).getAttribute("aria-current")).toBeNull()
    // The 50-page example starts on page 25, where its name is unique.
    expect(await page.getByRole("button", { name: "Page 25", exact: true }).getAttribute("aria-current")).toBe("page")
    // The ellipsis is visible on screen and hidden from the accessibility tree.
    expect(await page.getByText("…").first().isVisible()).toBe(true)
    expect(await ax(page, "StaticText", "…")).toHaveLength(0)
    expect(errors).toEqual([])
    await close()
  })

  it("tabs through the controls, including the disabled step at the start", async () => {
    const { page, close } = await open()
    const pagination = basic(page)
    // At the first page Previous is disabled, and still in the tab order.
    await pagination.getByRole("button", { name: "Previous", exact: true }).focus()
    await expectFocus(page, "button", "Previous")
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "button", "Page 1")
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "button", "Page 2")
    // The ellipsis is not a control: Tab skips straight to the last boundary page.
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "button", "Page 10")
    await press(page, "Tab")
    await settle(page)
    await expectFocus(page, "button", "Next")
    await press(page, "Shift+Tab")
    await settle(page)
    await expectFocus(page, "button", "Page 10")
    await close()
  })

  it("goes to a page with Enter and with Space", async () => {
    const { page, close } = await open()
    const pagination = basic(page)
    await pagination.getByRole("button", { name: "Page 2", exact: true }).focus()
    await press(page, "Enter")
    await settle(page)
    expect(await status(page, "main").textContent()).toBe("Page 2 of 10")
    await pagination.getByRole("button", { name: "Page 3", exact: true }).focus()
    await press(page, "Space")
    await settle(page)
    expect(await status(page, "main").textContent()).toBe("Page 3 of 10")
    await expectFocus(page, "button", "Page 3")
    await close()
  })

  it("keeps focus on Next, which says it is disabled at the last page and does nothing", async () => {
    const { page, close } = await open()
    const next = basic(page).getByRole("button", { name: "Next", exact: true })
    await next.click()
    await settle(page)
    expect(await status(page, "main").textContent()).toBe("Page 2 of 10")
    await expectFocus(page, "button", "Next")
    for (let step = 0; step < 8; step++) {
      await next.click()
      await settle(page)
    }
    expect(await status(page, "main").textContent()).toBe("Page 10 of 10")
    expect(await next.getAttribute("aria-disabled")).toBe("true")
    // The basic example is the first pagination in the demo, so it is the
    // first Next in the tree; the single-page example's is the other one.
    expect((await ax(page, "button", "Next"))[0]!.props.disabled).toBe(true)
    // Aria-disabled keeps the button clickable, so force the press a browser would send.
    await next.click({ force: true })
    await settle(page)
    expect(await status(page, "main").textContent()).toBe("Page 10 of 10")
    await expectFocus(page, "button", "Next")
    await close()
  })

  it("follows a page link, sets the hash and drops the href at the first step", async () => {
    const { page, close } = await open()
    const links = nav(page, "Links")
    expect(await links.getByRole("link", { name: "Page 1", exact: true }).getAttribute("aria-current")).toBe("page")
    const atStart = links.locator("[aria-disabled=true]")
    expect(await atStart.count()).toBe(2)
    expect(await atStart.nth(0).getAttribute("href")).toBeNull()
    expect(await atStart.nth(0).textContent()).toContain("First")
    expect(await atStart.nth(1).getAttribute("href")).toBeNull()
    expect(await atStart.nth(1).textContent()).toContain("Previous")
    await links.getByRole("link", { name: "Page 2", exact: true }).click()
    await settle(page)
    expect(new URL(page.url()).hash).toBe("#page-2")
    expect(await status(page, "links").textContent()).toBe("Page 2 of 10 (links)")
    expect(await links.getByRole("link", { name: "Page 2", exact: true }).getAttribute("aria-current")).toBe("page")
    // Back at a page with somewhere to go, Previous is a link again.
    expect(await links.getByRole("link", { name: "Previous", exact: true }).getAttribute("href")).toBe("#page-1")
    await close()
  })

  it("fits 50 pages at 390px, hiding the step text while keeping its name", async () => {
    const { page, errors, close } = await open({ width: 390 })
    const long = nav(page, "Search results")
    const box = await long.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.width).toBeLessThanOrEqual(390 - 40)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
    expect(await long.locator(".ui-pagination-label").first().isVisible()).toBe(false)
    expect(await long.getByRole("button", { name: "Next", exact: true }).isVisible()).toBe(true)
    expect(errors).toEqual([])
    await close()
  })
})
