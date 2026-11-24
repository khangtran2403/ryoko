import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

test("public and authentication pages are accessible by scanner and keyboard", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Find a stay that feels like part of the journey." })).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);

  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: "Skip to main content" });
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Begin your journey" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Our approach" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Where")).toBeFocused();

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);

  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "Begin here." })).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);
});
