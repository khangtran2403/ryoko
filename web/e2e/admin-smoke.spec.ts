import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

test("admin signs in and can open the operational dashboards", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill("admin@ryoko.e2e");
  await page.getByLabel("Password").fill("AdminPassword123!");
  const loginResponsePromise = page.waitForResponse((response) => response.url().endsWith("/auth/login"));
  await page.getByRole("button", { name: "Sign in" }).click();
  const loginResponse = await loginResponsePromise;
  expect(loginResponse.status(), await loginResponse.text()).toBe(200);
  await expect(page).toHaveURL(/\/account$/);

  await page.goto("/admin");
  await expect(page.getByText("Ryoko admin")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Reservations at a glance." })).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);

  await page.getByRole("link", { name: "Email outbox" }).click();
  await expect(page.getByRole("heading", { name: "Transactional email outbox." })).toBeVisible();

  await page.getByRole("link", { name: "Payments" }).click();
  await expect(page.getByRole("heading", { name: "Money movement, clearly separated." })).toBeVisible();
});

