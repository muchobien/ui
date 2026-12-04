import { expect, test } from "@playwright/test";

for (const colorScheme of ["light", "dark"] as const) {
  test(`kitchen sink, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.clock.setFixedTime(new Date("2026-12-04T12:00:00Z"));
    await page.goto("/kitchen-sink.html");
    await page.waitForFunction(() => customElements.get("ui-theme"));
    await expect(page).toHaveScreenshot(`kitchen-sink-${colorScheme}.png`, {
      fullPage: true,
      animations: "disabled",
    });
  });
}
