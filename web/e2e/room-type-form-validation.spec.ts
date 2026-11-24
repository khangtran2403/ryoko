import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

test("room-type validation explains numeric constraints and clears corrected fields", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill("admin@ryoko.e2e");
  await page.getByLabel("Password").fill("AdminPassword123!");
  const loginResponsePromise = page.waitForResponse((response) => response.url().endsWith("/auth/login"));
  await page.getByRole("button", { name: "Sign in" }).click();
  const loginResponse = await loginResponsePromise;
  expect(loginResponse.status(), await loginResponse.text()).toBe(200);

  await page.goto("/admin/hotels/1/room-types/new");
  await expect(page.getByText(/New room type · E2E Riverside Hotel/)).toBeVisible();

  const name = page.getByLabel(/^Room type name/);
  const price = page.getByLabel(/^Price per night/);
  const capacity = page.getByLabel(/^Guest capacity/);
  const totalRooms = page.getByLabel(/^Total rooms/);

  await expect(name).not.toHaveAttribute("aria-invalid");
  await expect(price).toHaveAttribute("aria-describedby", "room-type-price-hint");
  await capacity.fill("");
  await totalRooms.fill("");
  await page.getByRole("button", { name: "Create room type" }).click();

  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(price).toHaveAttribute("aria-describedby", "room-type-price-hint room-type-price-error");
  await expect(page.getByText("Enter a room type name.")).toBeVisible();
  await expect(page.getByText("Enter the price per night.")).toBeVisible();
  await expect(page.getByText("Enter the guest capacity.")).toBeVisible();
  await expect(page.getByText("Enter the total room count.")).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);

  await name.pressSequentially("River Suite");
  await expect(name).toHaveValue("River Suite");
  await price.pressSequentially("123.456");
  await price.blur();
  await expect(page.getByText("Use up to 8 digits and no more than 2 decimal places.")).toBeVisible();

  await price.fill("");
  await price.pressSequentially("1750000.00");
  await capacity.pressSequentially("2");
  await totalRooms.pressSequentially("8");

  await expect(name).not.toHaveAttribute("aria-invalid");
  await expect(price).not.toHaveAttribute("aria-invalid");
  await expect(price).toHaveAttribute("aria-describedby", "room-type-price-hint");
  await expect(capacity).not.toHaveAttribute("aria-invalid");
  await expect(totalRooms).not.toHaveAttribute("aria-invalid");
});
