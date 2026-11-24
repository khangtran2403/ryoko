import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

test("a stale lazy-route chunk explains the problem and recovers after refresh", async ({ page }) => {
  let failedOnce = false;

  await page.route("**/src/pages/HotelDetailsPage.tsx*", async (route) => {
    if (!failedOnce) {
      failedOnce = true;
      await route.abort("failed");
      return;
    }
    await route.continue();
  });

  await page.goto("/hotels/1");
  await expect(page.getByRole("heading", { name: "Ryoko has been updated." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Refresh page" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Return home" })).toHaveAttribute("href", "/");
  await expectNoSeriousAccessibilityViolations(page);

  await page.getByRole("button", { name: "Refresh page" }).click();
  await expect(page.getByRole("heading", { name: "E2E Riverside Hotel" })).toBeVisible();
});
