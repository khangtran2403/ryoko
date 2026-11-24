import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

test("authentication and password-recovery forms provide accessible field validation", async ({ page }) => {
  await page.goto("/register");
  const registerName = page.getByLabel(/^Full name/);
  const registerEmail = page.getByLabel(/^Email address/);
  const registerPassword = page.getByLabel(/^Password/);
  await expect(registerEmail).toHaveAttribute("autocomplete", "username");
  await expect(registerPassword).toHaveAttribute("autocomplete", "new-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(registerName).toBeFocused();
  await expect(registerName).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Enter your full name.")).toBeVisible();
  await expect(page.getByText("Enter your email address.")).toBeVisible();
  await expect(page.getByText("Create a password.")).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);
  await registerName.pressSequentially("Khang Tran");
  await registerEmail.pressSequentially("khang@example.com");
  await registerPassword.pressSequentially("a long memorable password");
  await expect(registerName).toHaveValue("Khang Tran");
  await expect(registerName).not.toHaveAttribute("aria-invalid");

  await page.goto("/login");
  const loginEmail = page.getByLabel(/^Email address/);
  const loginPassword = page.getByLabel(/^Password/);
  await expect(loginEmail).toHaveAttribute("autocomplete", "username");
  await expect(loginPassword).toHaveAttribute("autocomplete", "current-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(loginEmail).toBeFocused();
  await expect(page.getByText("Enter your email address.")).toBeVisible();
  await expect(page.getByText("Enter your password.")).toBeVisible();

  await page.route("**/auth/password-reset/request", async (route) => {
    await route.fulfill({ status: 202, contentType: "application/json", body: JSON.stringify({ message: "Code sent" }) });
  });
  await page.route("**/auth/password-reset/verify", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ reset_token: "reset-token", expires_at: "2099-01-01T00:00:00Z" }) });
  });
  await page.goto("/forgot-password");
  const resetEmail = page.getByLabel(/^Email address/);
  await page.getByRole("button", { name: "Send verification code" }).click();
  await expect(resetEmail).toBeFocused();
  await expect(page.getByText("Enter your email address.")).toBeVisible();
  await resetEmail.fill("guest@example.com");
  await page.getByRole("button", { name: "Send verification code" }).click();

  const code = page.getByLabel(/^Six-digit code/);
  await expect(code).toBeFocused();
  await expect(code).toHaveAttribute("type", "text");
  await expect(code).toHaveAttribute("inputmode", "numeric");
  await expect(code).toHaveAttribute("autocomplete", "one-time-code");
  await expect(page.locator('ol[aria-label="Password reset progress"] li[aria-current="step"]')).toContainText("Verify");
  await code.pressSequentially("123");
  await code.blur();
  await expect(page.getByText("Enter the complete six-digit code from your email.")).toBeVisible();
  await code.pressSequentially("456");
  await page.getByRole("button", { name: "Verify code" }).click();

  const newPassword = page.getByLabel(/^New password/);
  const confirmation = page.getByLabel(/^Confirm new password/);
  await expect(newPassword).toBeFocused();
  await expect(newPassword).toHaveAttribute("autocomplete", "new-password");
  await expect(newPassword).toHaveAttribute("aria-describedby", "new-password-hint");
  await newPassword.pressSequentially("too short");
  await newPassword.blur();
  await expect(page.getByText("Use at least 15 characters for your new password.")).toBeVisible();
  await newPassword.pressSequentially(" but now long enough");
  await confirmation.pressSequentially("a different long password");
  await confirmation.blur();
  await expect(page.getByText("Enter the same password in both fields.")).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);
});
