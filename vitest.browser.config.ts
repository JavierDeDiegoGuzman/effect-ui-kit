import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    include: ["src/components/*.browser.ts"],
    globalSetup: ["browser/setup.ts"],
    testTimeout: 20000,
    hookTimeout: 30000
  }
})
