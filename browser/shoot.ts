/**
 * Screenshots of one demo, light and dark, at 800px and 390px:
 *   node browser/shoot.ts <Name> <out-dir> ["name of a button, menu item, tab or link to click first"]
 * Writes <Name>-light.png, <Name>-dark.png, <Name>-light-390.png, <Name>-dark-390.png.
 */
import { mkdirSync, readdirSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { chromium } from "playwright-core"
import { createServer } from "vite"

const [name, out, click] = process.argv.slice(2)
if (name === undefined || out === undefined) throw new Error("usage: node browser/shoot.ts <Name> <out-dir> [button]")
mkdirSync(out, { recursive: true })
const base = join(homedir(), ".cache/ms-playwright")
const shell = readdirSync(base).filter((d) => d.startsWith("chromium_headless_shell-")).sort().pop()!
const server = await createServer({ root: "demo", logLevel: "error", server: { host: "127.0.0.1", port: 0 } })
await server.listen()
const address = server.httpServer!.address() as { port: number }
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? join(base, shell, "chrome-headless-shell-linux64/chrome-headless-shell"), args: ["--no-sandbox"] })
for (const colorScheme of ["light", "dark"] as const) {
  for (const width of [800, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme, reducedMotion: "reduce" })
    const page = await context.newPage()
    await page.goto(`http://127.0.0.1:${address.port}/?only=${name}`)
    await page.locator(`[data-demo="${name}"]`).waitFor()
    if (click !== undefined) {
      const byRole = (role: "button" | "menuitem" | "tab" | "link") => page.getByRole(role, { name: click })
      await byRole("button").or(byRole("menuitem")).or(byRole("tab")).or(byRole("link")).first().click()
    }
    await page.waitForTimeout(250)
    const file = join(out, `${name}-${colorScheme}${width === 390 ? "-390" : ""}.png`)
    await page.screenshot({ path: file, fullPage: click === undefined })
    console.log(file)
    await context.close()
  }
}
await browser.close()
await server.close()
