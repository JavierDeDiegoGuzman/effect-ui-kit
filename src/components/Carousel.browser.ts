import type { Locator, Page } from "playwright-core"
import { expect, it } from "vitest"
import { ax, press, settle, useDemo } from "../../browser/harness.ts"

const open = useDemo("Carousel")

const viewportOf = (page: Page, id: string) => page.locator(`#${id}-viewport`)
const statusOf = (page: Page, id: string) => page.locator(`[data-carousel-status="${id}"]`)

/** The viewport's scroll position, as a user sees the slides move. */
const scrollLeft = (locator: Locator) => locator.evaluate((element) => element.scrollLeft)

it("is a named carousel whose slides are groups described as slides", async () => {
  const { page, errors, close } = await open()
  expect(await ax(page, "region", "Featured")).toHaveLength(1)
  const groups = await ax(page, "group", "1 of 5")
  expect(groups).toHaveLength(1)
  expect(groups[0]!.props.roledescription).toBe("slide")
  expect(await page.getByRole("region", { name: "Featured" }).getByRole("group").count()).toBe(5)
  expect(errors).toEqual([])
  await close()
})

it("Next scrolls to the second slide and the status follows", async () => {
  const { page, close } = await open()
  const region = page.getByRole("region", { name: "Featured" })
  const viewport = viewportOf(page, "carousel-featured")
  expect(await scrollLeft(viewport)).toBe(0)
  await region.getByRole("button", { name: "Next slide" }).click()
  await page.waitForFunction(() => document.querySelector<HTMLElement>("#carousel-featured-viewport")!.scrollLeft > 0)
  await settle(page)
  await expect(statusOf(page, "carousel-featured").textContent()).resolves.toBe("Slide 2 of 5")
  await expect(region.getByRole("button", { name: "Go to slide 2" }).getAttribute("aria-current")).resolves.toBe("true")
  await close()
})

it("the arrow keys page the focused viewport", async () => {
  const { page, close } = await open()
  const viewport = viewportOf(page, "carousel-featured")
  await viewport.focus()
  await press(page, "ArrowRight")
  await page.waitForFunction(() => document.querySelector<HTMLElement>("#carousel-featured-viewport")!.scrollLeft > 0)
  await settle(page)
  await expect(statusOf(page, "carousel-featured").textContent()).resolves.toBe("Slide 2 of 5")
  await press(page, "ArrowLeft")
  await settle(page)
  await expect(statusOf(page, "carousel-featured").textContent()).resolves.toBe("Slide 1 of 5")
  await close()
})

it("an indicator jumps to its slide", async () => {
  const { page, close } = await open()
  const region = page.getByRole("region", { name: "Featured" })
  await region.getByRole("button", { name: "Go to slide 4" }).click()
  await page.waitForFunction(() => document.querySelector<HTMLElement>("#carousel-featured-viewport")!.scrollLeft > 0)
  await settle(page)
  await expect(statusOf(page, "carousel-featured").textContent()).resolves.toBe("Slide 4 of 5")
  await close()
})

it("Previous is disabled on the first slide", async () => {
  const { page, close } = await open()
  const region = page.getByRole("region", { name: "Featured" })
  await expect(region.getByRole("button", { name: "Previous slide" }).isDisabled()).resolves.toBe(true)
  await expect(region.getByRole("button", { name: "Next slide" }).isDisabled()).resolves.toBe(false)
  await close()
})

it("a horizontal wheel pages the viewport", async () => {
  const { page, close } = await open()
  const viewport = viewportOf(page, "carousel-featured")
  const box = await viewport.boundingBox()
  if (box === null) throw new Error("The carousel viewport has no box")
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.wheel(600, 0)
  await page.waitForFunction(() => document.querySelector<HTMLElement>("#carousel-featured-viewport")!.scrollLeft > 0)
  await settle(page)
  await expect(statusOf(page, "carousel-featured").textContent()).resolves.not.toBe("Slide 1 of 5")
  await close()
})

it("loops: Previous on the first slide goes to the last, and neither button is disabled", async () => {
  const { page, close } = await open()
  const region = page.getByRole("region", { name: "Looping" })
  const previous = region.getByRole("button", { name: "Previous slide" })
  await expect(previous.isDisabled()).resolves.toBe(false)
  await previous.click()
  await settle(page)
  await expect(statusOf(page, "carousel-looping").textContent()).resolves.toBe("Slide 3 of 3")
  await region.getByRole("button", { name: "Next slide" }).click()
  await settle(page)
  await expect(statusOf(page, "carousel-looping").textContent()).resolves.toBe("Slide 1 of 3")
  await close()
})
