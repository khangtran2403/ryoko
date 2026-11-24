import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

test("admin can keep editing or discard unsaved hotel changes", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill("admin@ryoko.e2e");
  await page.getByLabel("Password").fill("AdminPassword123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account$/);

  await page.goto("/admin/hotels/1/edit");
  await expect(page.getByRole("heading", { name: "Edit hotel details." })).toBeVisible();
  expect(await page.evaluate(() => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  })).toBe(false);

  const name = page.getByLabel("Hotel name");
  await name.fill("Unsaved Ryoko Hotel");
  expect(await page.evaluate(() => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  })).toBe(true);

  await page.getByRole("link", { name: "All hotels" }).click();
  const dialog = page.getByRole("dialog", { name: "Leave without saving?" });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole("button", { name: "Keep editing" })).toBeFocused();
  await expectNoSeriousAccessibilityViolations(page);

  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(page).toHaveURL(/\/admin\/hotels\/1\/edit$/);
  await expect(name).toHaveValue("Unsaved Ryoko Hotel");

  await page.getByRole("link", { name: "All hotels" }).click();
  await page.getByRole("button", { name: "Discard changes" }).click();
  await expect(page).toHaveURL(/\/admin\/hotels$/);
  await expect(page.getByRole("heading", { name: "Hotels, thoughtfully managed." })).toBeVisible();
});
