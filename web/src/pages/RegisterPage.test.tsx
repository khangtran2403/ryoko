import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AuthProvider } from "../auth/AuthContext";
import { RegisterPage } from "./RegisterPage";

const registeredUser = {
  id: 8,
  email: "khang@example.com",
  full_name: "Khang Tran",
  phone: "+84901234567",
  role: "customer",
  created_at: "2026-11-15T00:00:00Z",
  updated_at: "2026-11-15T00:00:00Z",
};

function LoginDestination() {
  const location = useLocation();
  const state = location.state as { registeredEmail?: string } | null;
  return <h1>Registered {state?.registeredEmail}</h1>;
}

afterEach(() => vi.unstubAllGlobals());

it("validates registration fields and submits normalized profile data", async () => {
  const fetchMock = vi.fn<typeof fetch>(async (request, init) => {
    const url = String(request);
    if (url.endsWith("/auth/refresh")) return new Response("Invalid refresh token", { status: 401 });
    if (url.endsWith("/auth/register")) return new Response(JSON.stringify(registeredUser), { status: 201, headers: { "Content-Type": "application/json" } });
    return new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const actions = userEvent.setup();

  render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/register"]}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginDestination />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );

  const name = await screen.findByLabelText(/^Full name/);
  const email = screen.getByLabelText(/^Email address/);
  const phone = screen.getByLabelText(/Phone/);
  const password = screen.getByLabelText(/^Password/);
  expect(email).toHaveAttribute("autocomplete", "username");
  expect(password).toHaveAttribute("autocomplete", "new-password");
  expect(password).toHaveAttribute("aria-describedby", "register-password-hint");

  await actions.click(screen.getByRole("button", { name: "Create account" }));
  expect(name).toHaveFocus();
  expect(screen.getByText("Enter your full name.")).toBeVisible();
  expect(screen.getByText("Enter your email address.")).toBeVisible();
  expect(screen.getByText("Create a password.")).toBeVisible();
  expect(fetchMock.mock.calls.some(([request]) => String(request).endsWith("/auth/register"))).toBe(false);

  await actions.type(name, "  Khang Tran  ");
  await actions.type(email, "Khang@Example.com");
  await actions.type(phone, "  +84901234567  ");
  await actions.type(password, "a long memorable password");
  await actions.click(screen.getByRole("button", { name: "Create account" }));

  expect(await screen.findByRole("heading", { name: "Registered khang@example.com" })).toBeInTheDocument();
  const registerCall = fetchMock.mock.calls.find(([request]) => String(request).endsWith("/auth/register"));
  expect(JSON.parse(String(registerCall?.[1]?.body))).toEqual({
    full_name: "Khang Tran",
    email: "khang@example.com",
    phone: "+84901234567",
    password: "a long memorable password",
  });
});
