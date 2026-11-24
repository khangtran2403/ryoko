import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { ForgotPasswordPage } from "./ForgotPasswordPage";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function LoginDestination() {
  const location = useLocation();
  const state = location.state as { passwordResetEmail?: string } | null;
  return <h1>Password reset for {state?.passwordResetEmail}</h1>;
}

afterEach(() => vi.unstubAllGlobals());

it("completes email, OTP, and new-password steps", async () => {
  const fetchMock = vi.fn<typeof fetch>(async (request) => {
    const url = String(request);
    if (url.endsWith("/request")) return jsonResponse({ message: "If an account exists, a code will be sent." }, 202);
    if (url.endsWith("/verify")) return jsonResponse({ reset_token: "reset-token", expires_at: "2099-01-01T00:00:00Z" });
    if (url.endsWith("/confirm")) return new Response(null, { status: 204 });
    return new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const actions = userEvent.setup();

  render(
    <MemoryRouter initialEntries={["/forgot-password"]}>
      <Routes>
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/login" element={<LoginDestination />} />
      </Routes>
    </MemoryRouter>,
  );

  await actions.type(screen.getByLabelText(/^Email address/), "Guest@Example.com");
  await actions.click(screen.getByRole("button", { name: "Send verification code" }));

  expect(await screen.findByRole("heading", { name: "Check your email." })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Send again in 60s" })).toBeDisabled();
  await actions.type(screen.getByLabelText(/^Six-digit code/), "012345");
  await actions.click(screen.getByRole("button", { name: "Verify code" }));

  expect(await screen.findByRole("heading", { name: "Choose a new password." })).toBeInTheDocument();
  await actions.type(screen.getByLabelText(/^New password/), "a long memorable password");
  await actions.type(screen.getByLabelText(/^Confirm new password/), "a long memorable password");
  await actions.click(screen.getByRole("button", { name: "Set new password" }));

  expect(await screen.findByRole("heading", { name: "Password reset for guest@example.com" })).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it("validates every recovery step and focuses newly active inputs", async () => {
  const fetchMock = vi.fn<typeof fetch>(async (request) => {
    const url = String(request);
    if (url.endsWith("/request")) return jsonResponse({ message: "Code sent" }, 202);
    if (url.endsWith("/verify")) return jsonResponse({ reset_token: "reset-token", expires_at: "2099-01-01T00:00:00Z" });
    return new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const actions = userEvent.setup();

  render(
    <MemoryRouter initialEntries={["/forgot-password"]}>
      <Routes><Route path="/forgot-password" element={<ForgotPasswordPage />} /></Routes>
    </MemoryRouter>,
  );

  const email = screen.getByLabelText(/^Email address/);
  expect(email).toHaveAttribute("autocomplete", "username");
  await actions.click(screen.getByRole("button", { name: "Send verification code" }));
  expect(email).toHaveFocus();
  expect(screen.getByText("Enter your email address.")).toBeVisible();
  await actions.type(email, "guest@example.com");
  await actions.click(screen.getByRole("button", { name: "Send verification code" }));

  const code = await screen.findByLabelText(/^Six-digit code/);
  expect(code).toHaveFocus();
  expect(code).toHaveAttribute("type", "text");
  expect(code).toHaveAttribute("inputmode", "numeric");
  expect(code).toHaveAttribute("autocomplete", "one-time-code");
  expect(screen.getByText("Verify").closest("li")).toHaveAttribute("aria-current", "step");
  await actions.type(code, "123");
  await actions.tab();
  expect(screen.getByText("Enter the complete six-digit code from your email.")).toBeVisible();
  await actions.type(code, "456");
  expect(code).not.toHaveAttribute("aria-invalid");
  await actions.click(screen.getByRole("button", { name: "Verify code" }));

  const password = await screen.findByLabelText(/^New password/);
  const confirmation = screen.getByLabelText(/^Confirm new password/);
  expect(password).toHaveFocus();
  expect(password).toHaveAttribute("autocomplete", "new-password");
  expect(password).toHaveAttribute("aria-describedby", "new-password-hint");
  expect(screen.getByText("Password").closest("li")).toHaveAttribute("aria-current", "step");
  await actions.type(password, "too short");
  await actions.tab();
  expect(screen.getByText("Use at least 15 characters for your new password.")).toBeVisible();
  await actions.type(password, " but now long enough");
  await actions.type(confirmation, "a different long password");
  await actions.tab();
  expect(screen.getByText("Enter the same password in both fields.")).toBeVisible();
  await actions.clear(confirmation);
  await actions.type(confirmation, "too short but now long enough");
  expect(confirmation).not.toHaveAttribute("aria-invalid");
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
