import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

test.use({ viewport: { width: 390, height: 844 } });

test("anonymous mobile navigation is keyboard accessible", async ({ page }) => {
  await page.goto("/");
  const menuButton = page.getByRole("button", { name: "Menu" });
  await expect(menuButton).toBeVisible();

  await menuButton.click();
  const menu = page.getByRole("dialog", { name: "Mobile menu" });
  await expect(menu).toBeVisible();
  await expect(page.getByRole("link", { name: "Discover" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Join Ryoko" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Close menu" })).toBeFocused();
  expect(await menu.evaluate((element) => element.matches(":modal"))).toBe(true);
  await expectNoSeriousAccessibilityViolations(page);

  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(menuButton).toBeFocused();

  await menuButton.click();
  await page.getByRole("link", { name: "Discover" }).click();
  await expect(page).toHaveURL(/\/search$/);
  await expect(menu).toBeHidden();
});

test("admin mobile navigation exposes protected destinations and signs out", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill("admin@ryoko.e2e");
  await page.getByLabel("Password").fill("AdminPassword123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account$/);

  const menuButton = page.getByRole("button", { name: "Menu" });
  await menuButton.click();
  const menu = page.getByRole("dialog", { name: "Mobile menu" });
  await expect(page.getByRole("link", { name: "My journey" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Admin" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);

  await page.getByRole("link", { name: "Admin" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(menu).toBeHidden();

  await menuButton.click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await menuButton.click();
  await expect(page.getByRole("link", { name: "Join Ryoko" })).toBeVisible();
});
