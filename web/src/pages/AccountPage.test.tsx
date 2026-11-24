import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { AuthProvider } from "../auth/AuthContext";
import { AccountPage } from "./AccountPage";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

afterEach(() => vi.unstubAllGlobals());

it("lists the authenticated traveler's paginated bookings with hotel context", async () => {
  const fetchMock = vi.fn<typeof fetch>(async (request) => {
    const url = String(request);
    if (url.endsWith("/auth/refresh")) return jsonResponse({ access_token: "token", token_type: "Bearer", expires_in: 900, refresh_expires_at: "2030-01-01T00:00:00Z" });
    if (url.endsWith("/me")) return jsonResponse({ id: 7, email: "khang@example.com", full_name: "Khang Tran", phone: null, role: "customer", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" });
    if (url.includes("/me/bookings?")) return jsonResponse({ bookings: [{ id: 88, user_id: 7, room_type_id: 7, check_in: "2030-01-10", check_out: "2030-01-13", number_of_nights: 3, rooms_count: 1, guest_count: 2, price_per_night: "1750000.00", total_price: "5250000.00", currency: "VND", status: "confirmed", created_at: "2029-01-01T00:00:00Z", updated_at: "2029-01-01T00:00:00Z" }], pagination: { page: 1, page_size: 10, has_more: true } });
    if (url.endsWith("/room-types/7")) return jsonResponse({ id: 7, hotel_id: 3, name: "River Suite", description: null, price_per_night: 1750000, capacity: 2, total_rooms: 5, is_active: true, created_at: "2026-01-01T00:00:00Z", currency: "VND" });
    if (url.endsWith("/hotels/3")) return jsonResponse({ id: 3, name: "Riverside Hotel", address: "12 River Road", city: "Da Nang", description: null, images: [], amenities: [], room_types: [], review_summary: { average_rating: null, review_count: 0 } });
    return new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(<QueryClientProvider client={client}><AuthProvider><MemoryRouter><AccountPage /></MemoryRouter></AuthProvider></QueryClientProvider>);

  expect(await screen.findByRole("heading", { name: "Riverside Hotel" })).toBeInTheDocument();
  expect(screen.getByText("River Suite")).toBeInTheDocument();
  expect(screen.getByText("5.250.000 ₫")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next →" })).toBeEnabled();
});

it("updates profile details and AuthContext immediately", async () => {
  const originalUser = { id: 7, email: "khang@example.com", full_name: "Khang Tran", phone: null, role: "customer", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" };
  const updatedUser = { ...originalUser, full_name: "Khang Updated", phone: "+84 912 345 678", updated_at: "2026-11-04T00:00:00Z" };
  const fetchMock = vi.fn<typeof fetch>(async (request, init) => {
    const url = String(request);
    if (url.endsWith("/auth/refresh")) return jsonResponse({ access_token: "token", token_type: "Bearer", expires_in: 900, refresh_expires_at: "2030-01-01T00:00:00Z" });
    if (url.endsWith("/me") && init?.method === "PUT") return jsonResponse(updatedUser);
    if (url.endsWith("/me")) return jsonResponse(originalUser);
    if (url.includes("/me/bookings?")) return jsonResponse({ bookings: [], pagination: { page: 1, page_size: 10, has_more: false } });
    return new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const actions = userEvent.setup();

  render(<QueryClientProvider client={client}><AuthProvider><MemoryRouter><AccountPage /></MemoryRouter></AuthProvider></QueryClientProvider>);

  await actions.click(await screen.findByRole("button", { name: "Edit profile" }));
  await actions.clear(screen.getByLabelText("Full name"));
  await actions.type(screen.getByLabelText("Full name"), "Khang Updated");
  await actions.type(screen.getByLabelText(/Phone/), "+84 912 345 678");
  await actions.click(screen.getByRole("button", { name: "Save profile" }));

  expect(await screen.findByRole("status", { name: "" })).toHaveTextContent("Profile updated");
  expect(screen.getAllByText("Khang Updated").length).toBeGreaterThanOrEqual(2);
  expect(screen.getByText("+84 912 345 678")).toBeInTheDocument();
  const updateCall = fetchMock.mock.calls.find(([request, init]) => String(request).endsWith("/me") && init?.method === "PUT");
  expect(JSON.parse(String(updateCall?.[1]?.body))).toEqual({ email: "khang@example.com", full_name: "Khang Updated", phone: "+84 912 345 678" });
});

it("shows a friendly duplicate-email conflict", async () => {
  const currentUser = { id: 7, email: "khang@example.com", full_name: "Khang Tran", phone: null, role: "customer", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" };
  const fetchMock = vi.fn<typeof fetch>(async (request, init) => {
    const url = String(request);
    if (url.endsWith("/auth/refresh")) return jsonResponse({ access_token: "token", token_type: "Bearer", expires_in: 900, refresh_expires_at: "2030-01-01T00:00:00Z" });
    if (url.endsWith("/me") && init?.method === "PUT") return new Response("Informations already in use", { status: 409 });
    if (url.endsWith("/me")) return jsonResponse(currentUser);
    if (url.includes("/me/bookings?")) return jsonResponse({ bookings: [], pagination: { page: 1, page_size: 10, has_more: false } });
    return new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const actions = userEvent.setup();

  render(<QueryClientProvider client={client}><AuthProvider><MemoryRouter><AccountPage /></MemoryRouter></AuthProvider></QueryClientProvider>);
  await actions.click(await screen.findByRole("button", { name: "Edit profile" }));
  await actions.clear(screen.getByLabelText("Email address"));
  await actions.type(screen.getByLabelText("Email address"), "used@example.com");
  await actions.click(screen.getByRole("button", { name: "Save profile" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("already used by another account");
});
