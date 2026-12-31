import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: /.*\.spec\.ts/,
  use: {
    baseURL: process.env.BASE || "http://localhost:3000",
    permissions: ["clipboard-read", "clipboard-write"],
  },
  webServer: process.env.BASE
    ? undefined
    : {
        command: "npm run dev",
        url: "http://localhost:3000",
        reuseExistingServer: true,
      },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 990 } } },
    { name: "mobile", use: { viewport: { width: 375, height: 800 } } },
  ],
});
