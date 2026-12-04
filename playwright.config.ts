import { defineConfig, devices } from "@playwright/test";

const chromium = { launchOptions: { args: ["--disable-font-subpixel-positioning"] } };

export default defineConfig({
  testDir: "tests",
  testMatch: "*.visual.ts",
  snapshotPathTemplate: "{testDir}/screenshots/{arg}-{projectName}{ext}",
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:4173",
    locale: "en-US",
    timezoneId: "UTC",
  },
  webServer: {
    command: "node scripts/serve.ts 4173",
    url: "http://localhost:4173/",
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"], ...chromium } },
    { name: "chromium-phone", use: { ...devices["Pixel 7"], ...chromium } },
    { name: "webkit-desktop", use: { ...devices["Desktop Safari"] } },
    { name: "webkit-phone", use: { ...devices["iPhone 15"] } },
  ],
});
