import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

test("hotel validation waits for interaction, focuses the first error, and clears corrected fields", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill("admin@ryoko.e2e");
  await page.getByLabel("Password").fill("AdminPassword123!");
  const loginResponsePromise = page.waitForResponse((response) => response.url().endsWith("/auth/login"));
  await page.getByRole("button", { name: "Sign in" }).click();
  const loginResponse = await loginResponsePromise;
  expect(loginResponse.status(), await loginResponse.text()).toBe(200);

  await page.goto("/admin/hotels/new");
  const name = page.getByLabel(/^Hotel name/);

  await expect(name).not.toHaveAttribute("aria-invalid");
  await expect(page.getByText("Enter a hotel name.")).toHaveCount(0);

  await page.getByRole("button", { name: "Create hotel" }).click();

  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(name).toHaveAttribute("aria-describedby", "hotel-name-error");
  await expect(page.getByText("Enter a hotel name.")).toBeVisible();
  await expect(page.getByText("Enter the city where this hotel is located.")).toBeVisible();
  await expect(page.getByText("Enter the hotel's street address.")).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);

  await name.fill("Riverside Hotel");

  await expect(name).not.toHaveAttribute("aria-invalid");
  await expect(name).not.toHaveAttribute("aria-describedby");
  await expect(page.getByText("Enter a hotel name.")).toHaveCount(0);
});
