/**
 * Mounts every `src/components/*.demo.ts` in its own section. A new component only adds its demo file.
 * `?only=Tabs` mounts one demo (the browser tests use it). Each section has `data-demo="<File name>"`.
 */
import { BrowserHost } from "@effect/ui/html"
import { Effect, Layer } from "effect"
import "../src/styles.css"
import "./demo.css"

// Every component's CSS, so a new component shows styled before it is added to src/styles.css.
import.meta.glob("../src/components/*.css", { eager: true })

const demos = import.meta.glob<{ title: string; Demo: any }>("../src/components/*.demo.ts", { eager: true })
const root = document.getElementById("demos")!
const only = new URLSearchParams(location.search).get("only")

const mounts = Object.entries(demos)
  .map(([path, mod]) => ({ name: path.split("/").pop()!.replace(".demo.ts", ""), ...mod }))
  .filter(({ name }) => only === null || name === only)
  .sort((a, b) => a.title.localeCompare(b.title))
  .map(({ name, title, Demo }) => {
    const section = document.createElement("section")
    section.dataset.demo = name
    const heading = document.createElement("h2")
    heading.textContent = title
    const host = document.createElement("div")
    section.append(heading, host)
    root.append(section)
    return BrowserHost.mount(Demo, {}, host)
  })

for (const mount of mounts) Effect.runFork(Layer.launch(mount as Layer.Layer<never>))
document.documentElement.dataset.ready = "true"
