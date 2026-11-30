/** Mounts every `src/components/*.demo.ts` in its own section. A new component only adds its demo file. */
import { BrowserHost } from "@effect/ui/html"
import { Effect, Layer } from "effect"
import "../src/styles.css"
import "./demo.css"

const demos = import.meta.glob<{ title: string; Demo: any }>("../src/components/*.demo.ts", { eager: true })
const root = document.getElementById("demos")!

const mounts = Object.values(demos)
  .sort((a, b) => a.title.localeCompare(b.title))
  .map(({ title, Demo }) => {
    const section = document.createElement("section")
    const heading = document.createElement("h2")
    heading.textContent = title
    const host = document.createElement("div")
    section.append(heading, host)
    root.append(section)
    return BrowserHost.mount(Demo, {}, host)
  })

for (const mount of mounts) Effect.runFork(Layer.launch(mount as Layer.Layer<never>))
