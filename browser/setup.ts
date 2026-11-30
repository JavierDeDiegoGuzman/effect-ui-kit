/** Vitest global setup for the browser suite: serves the demo with Vite on a free port. */
import { createServer, type ViteDevServer } from "vite"

let server: ViteDevServer | undefined

export async function setup({ provide }: { provide: (key: "demoUrl", value: string) => void }) {
  server = await createServer({ root: "demo", logLevel: "error", server: { host: "127.0.0.1", port: 0 } })
  await server.listen()
  const address = server.httpServer!.address()
  if (address === null || typeof address === "string") throw new Error("no address")
  provide("demoUrl", `http://127.0.0.1:${address.port}/`)
}

export async function teardown() {
  await server?.close()
}

declare module "vitest" {
  export interface ProvidedContext {
    demoUrl: string
  }
}
