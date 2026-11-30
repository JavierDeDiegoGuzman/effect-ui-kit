/** Every component is exported from src/index.ts and its CSS imported in src/styles.css. */
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const dir = join(import.meta.dirname, "components")
const files = readdirSync(dir)
const components = files
  .filter((f) => f.endsWith(".ts") && !/\.(test|browser|demo)\.ts$/.test(f))
  .map((f) => f.replace(/\.ts$/, ""))
const index = readFileSync(join(import.meta.dirname, "index.ts"), "utf8")
const styles = readFileSync(join(import.meta.dirname, "styles.css"), "utf8")

describe("registry", () => {
  it.each(components)("%s is exported from index.ts", (name) => {
    expect(index).toContain(`"./components/${name}.ts"`)
  })
  it.each(files.filter((f) => f.endsWith(".css")))("%s is imported in styles.css", (file) => {
    expect(styles).toContain(`"./components/${file}"`)
  })
  it.each(components)("%s's demo is titled with the component's name", (name) => {
    expect(readFileSync(join(dir, `${name}.demo.ts`), "utf8")).toContain(`export const title = "${name}"`)
  })
  it.each(components)("%s has a test, a browser test and a demo", (name) => {
    expect(files).toContain(`${name}.test.ts`)
    expect(files).toContain(`${name}.browser.ts`)
    expect(files).toContain(`${name}.demo.ts`)
  })
})
