import type { PasswordResetVerification } from "../types/auth";
import { api } from "./api";

export function requestPasswordReset(email: string): Promise<{ message: string }> {
  return api.request<{ message: string }>(
    "/auth/password-reset/request",
    { method: "POST", body: JSON.stringify({ email }) },
    false,
  );
}

export function verifyPasswordReset(email: string, otp: string): Promise<PasswordResetVerification> {
  return api.request<PasswordResetVerification>(
    "/auth/password-reset/verify",
    { method: "POST", body: JSON.stringify({ email, otp }) },
    false,
  );
}

export function confirmPasswordReset(resetToken: string, newPassword: string): Promise<void> {
  return api.request<void>(
    "/auth/password-reset/confirm",
    { method: "POST", body: JSON.stringify({ reset_token: resetToken, new_password: newPassword }) },
    false,
  );
}
