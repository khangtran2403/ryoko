import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

test("successful admin mutations remain visible across navigation", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill("admin@ryoko.e2e");
  await page.getByLabel("Password").fill("AdminPassword123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account$/);

  await page.goto("/admin/hotels/1/edit");
  await expect(page.getByRole("heading", { name: "Edit hotel details." })).toBeVisible();

  const updateResponse = page.waitForResponse((response) => (
    response.request().method() === "PUT" && response.url().endsWith("/hotels/1")
  ));
  await page.getByRole("button", { name: "Save changes" }).click();
  expect((await updateResponse).status()).toBe(200);

  await expect(page).toHaveURL(/\/admin\/hotels$/);
  await expect(page.getByText("Hotel updated", { exact: true })).toBeVisible();
  const close = page.getByRole("button", { name: "Close Hotel updated notification" });
  await expect(close).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);

  await close.click();
  await expect(page.getByText("Hotel updated", { exact: true })).toBeHidden();
});
