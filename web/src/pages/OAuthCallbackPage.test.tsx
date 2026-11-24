import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AuthProvider } from "../auth/AuthContext";
import { AnonymousOnlyRoute } from "../auth/routeGuards";
import { saveOAuthReturnTo } from "../lib/oauth";
import { OAuthCallbackPage } from "./OAuthCallbackPage";

const session = { access_token: "oauth-access-token", token_type: "Bearer", expires_in: 900, refresh_expires_at: "2099-01-01T00:00:00Z" };
const user = { id: 7, email: "guest@example.com", full_name: "Guest User", phone: null, role: "customer", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" };

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
  window.history.replaceState({}, "", "/");
});

it("exchanges the one-time code and restores the intended destination", async () => {
  window.history.replaceState({}, "", "/auth/callback?code=one-time-code");
  saveOAuthReturnTo("/checkout?hotel_id=3");
  const fetchMock = vi.fn<typeof fetch>(async (request, init) => {
    const url = String(request);
    if (url.endsWith("/auth/refresh")) return new Response("Invalid refresh token", { status: 401 });
    if (url.endsWith("/auth/oauth/exchange")) return jsonResponse(session);
    if (url.endsWith("/me")) return jsonResponse(user);
    return new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);

  render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/auth/callback?code=one-time-code"]}>
        <Routes>
          <Route element={<AnonymousOnlyRoute />}>
            <Route path="/auth/callback" element={<OAuthCallbackPage />} />
          </Route>
          <Route path="/checkout" element={<h1>Checkout restored</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );

  expect(await screen.findByRole("heading", { name: "Checkout restored" })).toBeInTheDocument();
  const exchangeCall = fetchMock.mock.calls.find(([request]) => String(request).endsWith("/auth/oauth/exchange"));
  expect(JSON.parse(String(exchangeCall?.[1]?.body))).toEqual({ code: "one-time-code" });
  expect(window.location.search).toBe("");
  expect(window.sessionStorage.length).toBe(0);
});

it("shows a recoverable error when the callback has no code", async () => {
  window.history.replaceState({}, "", "/auth/callback");
  vi.stubGlobal("fetch", vi.fn<typeof fetch>(async () => new Response("Invalid refresh token", { status: 401 })));

  render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/auth/callback"]}>
        <Routes><Route element={<AnonymousOnlyRoute />}><Route path="/auth/callback" element={<OAuthCallbackPage />} /></Route></Routes>
      </MemoryRouter>
    </AuthProvider>,
  );

  expect(await screen.findByRole("alert")).toHaveTextContent("login code is missing");
  expect(screen.getByRole("link", { name: "Return to sign in" })).toHaveAttribute("href", "/login");
});
