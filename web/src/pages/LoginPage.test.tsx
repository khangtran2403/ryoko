import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AuthProvider } from "../auth/AuthContext";
import { AnonymousOnlyRoute } from "../auth/routeGuards";
import { LoginPage } from "./LoginPage";

const session = {
  access_token: "access-token",
  token_type: "Bearer",
  expires_in: 900,
  refresh_expires_at: "2030-01-01T00:00:00Z",
};

const user = {
  id: 7,
  email: "khang@example.com",
  full_name: "Khang Tran",
  phone: null,
  role: "customer",
  created_at: "2026-10-29T10:00:00Z",
  updated_at: "2026-10-29T10:00:00Z",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => vi.unstubAllGlobals());

it("returns the traveler to the full checkout URL after login", async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response("Invalid refresh token", { status: 401 }))
    .mockResolvedValueOnce(jsonResponse(session))
    .mockResolvedValueOnce(jsonResponse(user));
  vi.stubGlobal("fetch", fetchMock);
  const userActions = userEvent.setup();

  render(
    <AuthProvider>
      <MemoryRouter
        initialEntries={[{
          pathname: "/login",
          state: {
            from: {
              pathname: "/checkout",
              search: "?hotel_id=3&room_type_id=7&city=Da+Nang",
            },
          },
        }]}
      >
        <Routes>
          <Route element={<AnonymousOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
          </Route>
          <Route path="/checkout" element={<h1>Checkout restored</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );

  await screen.findByRole("heading", { name: "Welcome back." });
  expect(screen.getByRole("link", { name: "Continue with Google" })).toHaveAttribute("href", expect.stringMatching(/\/auth\/google$/));
  await userActions.type(screen.getByLabelText(/^Email address/), "khang@example.com");
  await userActions.type(screen.getByLabelText(/^Password/), "password123");
  await userActions.click(screen.getByRole("button", { name: "Sign in" }));

  expect(await screen.findByRole("heading", { name: "Checkout restored" })).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it("associates login errors and clears them after correction", async () => {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response("Invalid refresh token", { status: 401 }));
  vi.stubGlobal("fetch", fetchMock);
  const actions = userEvent.setup();

  render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/login"]}>
        <Routes><Route path="/login" element={<LoginPage />} /></Routes>
      </MemoryRouter>
    </AuthProvider>,
  );

  const email = await screen.findByLabelText(/^Email address/);
  const password = screen.getByLabelText(/^Password/);
  expect(email).toHaveAttribute("autocomplete", "username");
  expect(password).toHaveAttribute("autocomplete", "current-password");

  await actions.click(screen.getByRole("button", { name: "Sign in" }));
  expect(email).toHaveFocus();
  expect(email).toHaveAttribute("aria-invalid", "true");
  expect(password).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByText("Enter your email address.")).toBeVisible();
  expect(screen.getByText("Enter your password.")).toBeVisible();

  await actions.type(email, "khang@example.com");
  await actions.type(password, "correct horse battery staple");
  expect(email).not.toHaveAttribute("aria-invalid");
  expect(password).not.toHaveAttribute("aria-invalid");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
