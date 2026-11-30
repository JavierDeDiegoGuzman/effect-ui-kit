import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    include: ["src/components/*.browser.ts"],
    globalSetup: ["browser/setup.ts"],
    testTimeout: 20000,
    // One Chromium per file: cap how many run at once so timing-sensitive tests stay reliable.
    maxWorkers: 4,
    hookTimeout: 30000
  }
})
