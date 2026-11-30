/**
 * Helpers for the real-browser tests (`pnpm test:browser`). Each `*.browser.ts` opens one demo in
 * headless Chromium and drives it like a user: keys, clicks, and what the accessibility tree says.
 */
import { readdirSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { type Browser, chromium, type Locator, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, inject } from "vitest"

const chromePath = (): string => {
  const env = process.env.CHROME_PATH
  if (env !== undefined) return env
  const base = join(homedir(), ".cache/ms-playwright")
  const shell = readdirSync(base).filter((d) => d.startsWith("chromium_headless_shell-")).sort().pop()
  if (shell === undefined) throw new Error("No Chromium in ~/.cache/ms-playwright; set CHROME_PATH")
  return join(base, shell, "chrome-headless-shell-linux64/chrome-headless-shell")
}

/** Opens `demo/?only=<name>` in a fresh page for each file. `colorScheme` and width are per call. */
export const useDemo = (name: string) => {
  let browser: Browser
  const state: { page: Page } = {} as never
  beforeAll(async () => {
    browser = await chromium.launch({ executablePath: chromePath(), args: ["--no-sandbox"] })
  })
  afterAll(async () => {
    await browser?.close()
  })
  const open = async (options: { width?: number; colorScheme?: "light" | "dark"; reducedMotion?: "reduce" | "no-preference" } = {}) => {
    const context = await browser.newContext({
      viewport: { width: options.width ?? 800, height: 900 },
      colorScheme: options.colorScheme ?? "light",
      reducedMotion: options.reducedMotion ?? "reduce"
    })
    const page = await context.newPage()
    const errors: Array<string> = []
    page.on("pageerror", (e) => errors.push(String(e)))
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
    await page.goto(`${inject("demoUrl")}?only=${name}`)
    await page.locator(`[data-demo="${name}"]`).waitFor()
    await page.waitForFunction(() => document.documentElement.dataset.ready === "true")
    // Let the first render settle.
    await page.waitForTimeout(50)
    state.page = page
    return { page, errors, close: () => context.close() }
  }
  return open
}

/** Presses keys on the focused element, one after another. */
export const press = async (page: Page, ...keys: Array<string>) => {
  for (const key of keys) await page.keyboard.press(key)
}

/** Role and accessible name of the focused element, as Chromium's accessibility tree computes them. */
export const focused = async (page: Page): Promise<{ role: string; name: string }> => {
  const cdp = await page.context().newCDPSession(page)
  const { nodes } = await cdp.send("Accessibility.getFullAXTree") as {
    nodes: Array<{ role?: { value: string }; name?: { value: string }; properties?: Array<{ name: string; value: { value: unknown } }> }>
  }
  await cdp.detach()
  // The page root reports focus too; the focused control is the last focused node.
  const node = nodes.filter((n) => n.role?.value !== "RootWebArea" && n.properties?.some((p) => p.name === "focused" && p.value.value === true)).pop()
  return { role: node?.role?.value ?? "none", name: node?.name?.value ?? "" }
}

/** Every node of Chromium's accessibility tree with this role (and name, when given). */
export const ax = async (page: Page, role: string, name?: string | RegExp) => {
  const cdp = await page.context().newCDPSession(page)
  const { nodes } = await cdp.send("Accessibility.getFullAXTree") as {
    nodes: Array<{ ignored: boolean; role?: { value: string }; name?: { value: string }; description?: { value: string }; value?: { value: unknown }; properties?: Array<{ name: string; value: { value: unknown } }> }>
  }
  await cdp.detach()
  return nodes
    .filter((n) => !n.ignored && n.role?.value === role)
    .filter((n) => name === undefined || (typeof name === "string" ? n.name?.value === name : name.test(n.name?.value ?? "")))
    .map((n) => ({
      name: n.name?.value ?? "",
      /** The accessible description (from `aria-describedby`). */
      description: n.description?.value ?? "",
      /** The value Chromium reports (a combobox's selected text, a textbox's text). */
      value: n.value?.value,
      props: Object.fromEntries((n.properties ?? []).map((p) => [p.name, p.value.value]))
    }))
}

/** Asserts the focused element's role and name. */
export const expectFocus = async (page: Page, role: string, name: string | RegExp) => {
  const f = await focused(page)
  expect(f.role).toBe(role)
  if (typeof name === "string") expect(f.name).toBe(name)
  else expect(f.name).toMatch(name)
}

/** Waits a frame or two for Effect UI to render after an event. */
export const settle = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

export const isChecked = (locator: Locator) => locator.isChecked()
