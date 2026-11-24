import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AdminRoomTypeFormPage } from "./AdminRoomTypeFormPage";

afterEach(() => vi.unstubAllGlobals());

function renderForm(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const router = createMemoryRouter([
    { path: "/admin/hotels/:hotelID/room-types/new", element: <AdminRoomTypeFormPage /> },
    { path: "/admin/hotels/:hotelID/room-types/:roomTypeID/edit", element: <AdminRoomTypeFormPage /> },
    { path: "/admin/hotels/:hotelID/room-types", element: <div>Room catalog</div> },
  ], { initialEntries: [path] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
}

const hotel = { id: 12, name: "Riverside Hotel", address: "12 River Road", city: "Da Nang", description: null, images: [], amenities: [], room_types: [], review_summary: { average_rating: null, review_count: 0 } };

it("creates a room type with decimal money sent as a string", async () => {
  const fetchMock = vi.fn<typeof fetch>(async (_request, init) => {
    if (init?.method === "POST") return new Response(JSON.stringify({ id: 7, hotel_id: 12 }), { status: 201, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify(hotel), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  renderForm("/admin/hotels/12/room-types/new");

  await screen.findByText(/New room type · Riverside Hotel/);
  await user.type(screen.getByLabelText(/^Room type name/), "River Suite");
  await user.type(screen.getByLabelText(/Description/), "Wide river view");
  await user.type(screen.getByLabelText(/^Price per night/), "1750000.00");
  const capacity = screen.getByLabelText(/^Guest capacity/);
  await user.clear(capacity); await user.type(capacity, "2");
  const totalRooms = screen.getByLabelText(/^Total rooms/);
  await user.clear(totalRooms); await user.type(totalRooms, "8");
  await user.click(screen.getByRole("button", { name: "Create room type" }));

  expect(await screen.findByText("Room catalog")).toBeInTheDocument();
  const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST");
  expect(JSON.parse(String(post?.[1]?.body))).toEqual({ name: "River Suite", description: "Wide river view", price_per_night: "1750000.00", capacity: 2, total_rooms: 8 });
});

it("explains inventory conflicts while editing", async () => {
  const fetchMock = vi.fn<typeof fetch>(async (request, init) => {
    const url = String(request);
    if (init?.method === "PUT") return new Response("inventory conflict", { status: 409 });
    if (url.endsWith("/room-types/7")) return new Response(JSON.stringify({ id: 7, hotel_id: 12, name: "River Suite", description: "Wide river view", price_per_night: 1750000, capacity: 2, total_rooms: 8, is_active: true, created_at: "2029-01-01T00:00:00Z", currency: "VND" }), { status: 200, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify(hotel), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  renderForm("/admin/hotels/12/room-types/7/edit");

  expect(await screen.findByDisplayValue("River Suite")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Total rooms cannot be lower than inventory already booked or blocked.");
});

it("associates field errors, focuses the first invalid field, and clears corrected values", async () => {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(hotel), { status: 200, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  renderForm("/admin/hotels/12/room-types/new");

  await screen.findByText(/New room type · Riverside Hotel/);
  const name = screen.getByLabelText(/^Room type name/);
  const price = screen.getByLabelText(/^Price per night/);
  const capacity = screen.getByLabelText(/^Guest capacity/);
  const totalRooms = screen.getByLabelText(/^Total rooms/);

  expect(name).not.toHaveAttribute("aria-invalid");
  expect(price).toHaveAttribute("aria-describedby", "room-type-price-hint");
  await user.clear(capacity);
  await user.clear(totalRooms);
  await user.click(screen.getByRole("button", { name: "Create room type" }));

  expect(name).toHaveFocus();
  expect(name).toHaveAttribute("aria-invalid", "true");
  expect(name).toHaveAttribute("aria-describedby", "room-type-name-error");
  expect(price).toHaveAttribute("aria-describedby", "room-type-price-hint room-type-price-error");
  expect(screen.getByText("Enter a room type name.")).toBeVisible();
  expect(screen.getByText("Enter the price per night.")).toBeVisible();
  expect(screen.getByText("Enter the guest capacity.")).toBeVisible();
  expect(screen.getByText("Enter the total room count.")).toBeVisible();
  expect(fetchMock.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);

  await user.type(name, "River Suite");
  await user.type(price, "1750000.00");
  await user.type(capacity, "2");
  await user.type(totalRooms, "8");

  expect(name).toHaveValue("River Suite");
  expect(name).not.toHaveAttribute("aria-invalid");
  expect(price).not.toHaveAttribute("aria-invalid");
  expect(price).toHaveAttribute("aria-describedby", "room-type-price-hint");
  expect(capacity).not.toHaveAttribute("aria-invalid");
  expect(totalRooms).not.toHaveAttribute("aria-invalid");
});

it("validates money as a decimal string without accepting excess precision", async () => {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(hotel), { status: 200, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  renderForm("/admin/hotels/12/room-types/new");

  await screen.findByText(/New room type · Riverside Hotel/);
  const price = screen.getByLabelText(/^Price per night/);
  await user.type(price, "123.456");
  await user.tab();

  expect(price).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByText("Use up to 8 digits and no more than 2 decimal places.")).toBeVisible();
});
