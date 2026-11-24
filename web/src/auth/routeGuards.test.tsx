import { MemoryRouter, Route, Routes } from "react-router-dom";
import { StrictMode } from "react";
import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AuthProvider } from "./AuthContext";
import { AdminOnlyRoute, ProtectedRoute } from "./routeGuards";

const session = {
  access_token: "access-token",
  token_type: "Bearer",
  expires_in: 900,
  refresh_expires_at: "2026-11-28T12:00:00Z",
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

function renderProtectedRoute() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/account"]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/account" element={<h1>Private journey</h1>} />
          </Route>
          <Route path="/login" element={<h1>Sign in</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it("restores a cookie session before showing a protected route", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(session))
      .mockResolvedValueOnce(jsonResponse(user)),
  );

  renderProtectedRoute();
  expect(screen.getByText("Restoring your journey…")).toBeInTheDocument();
  expect(await screen.findByRole("heading", { name: "Private journey" })).toBeInTheDocument();
});

it("rotates the refresh token only once under Strict Mode", async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(jsonResponse(session))
    .mockResolvedValueOnce(jsonResponse(user));
  vi.stubGlobal("fetch", fetchMock);

  render(<StrictMode><AuthProvider><MemoryRouter initialEntries={["/account"]}><Routes>
    <Route element={<ProtectedRoute />}><Route path="/account" element={<h1>Private journey</h1>} /></Route>
    <Route path="/login" element={<h1>Sign in</h1>} />
  </Routes></MemoryRouter></AuthProvider></StrictMode>);

  expect(await screen.findByRole("heading", { name: "Private journey" })).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/auth\/refresh$/);
});

it("redirects to login when the refresh cookie is unavailable", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>().mockResolvedValue(new Response("Invalid refresh token", { status: 401 })),
  );

  renderProtectedRoute();
  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
});

it.each([
  { role: "admin", destination: "Admin operations" },
  { role: "customer", destination: "Customer account" },
])("routes a $role through the admin boundary", async ({ role, destination }) => {
  vi.stubGlobal("fetch", vi.fn<typeof fetch>()
    .mockResolvedValueOnce(jsonResponse(session))
    .mockResolvedValueOnce(jsonResponse({ ...user, role })));

  render(<AuthProvider><MemoryRouter initialEntries={["/admin"]}><Routes>
    <Route element={<AdminOnlyRoute />}><Route path="/admin" element={<h1>Admin operations</h1>} /></Route>
    <Route path="/account" element={<h1>Customer account</h1>} />
    <Route path="/login" element={<h1>Sign in</h1>} />
  </Routes></MemoryRouter></AuthProvider>);

  expect(await screen.findByRole("heading", { name: destination })).toBeInTheDocument();
});
