import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AdminInventoryPage } from "./AdminInventoryPage";

afterEach(() => vi.unstubAllGlobals());

const hotel = { id: 12, name: "Riverside Hotel", address: "12 River Road", city: "Da Nang", description: null, images: [], amenities: [], room_types: [], review_summary: { average_rating: null, review_count: 0 } };
const roomType = { id: 7, hotel_id: 12, name: "River Suite", description: "Wide river view", price_per_night: 1750000, capacity: 2, total_rooms: 8, is_active: true, created_at: "2029-01-01T00:00:00Z", currency: "VND" };

function renderInventory(fetchMock: ReturnType<typeof vi.fn<typeof fetch>>) {
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const router = createMemoryRouter([
    { path: "/admin/hotels/:hotelID/room-types/:roomTypeID/inventory", element: <AdminInventoryPage /> },
  ], { initialEntries: ["/admin/hotels/12/room-types/7/inventory?from=2030-05-10&to=2030-05-12"] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
}

it("shows daily availability and updates blocked rooms", async () => {
  let blocked = 1;
  const fetchMock = vi.fn<typeof fetch>(async (request, init) => {
    const url = String(request);
    if (init?.method === "PUT") {
      blocked = JSON.parse(String(init.body)).rooms_blocked;
      return new Response(JSON.stringify({ inventory: [] }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url.includes("/inventory?")) return new Response(JSON.stringify({ inventory: [
      { date: "2030-05-10", total_rooms: 8, rooms_booked: 3, rooms_blocked: blocked, rooms_available: 8 - 3 - blocked, block_reason: blocked ? "Maintenance" : null },
      { date: "2030-05-11", total_rooms: 8, rooms_booked: 1, rooms_blocked: 0, rooms_available: 7, block_reason: null },
    ] }), { status: 200, headers: { "Content-Type": "application/json" } });
    if (url.endsWith("/room-types/7")) return new Response(JSON.stringify(roomType), { status: 200, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify(hotel), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  const user = userEvent.setup();
  renderInventory(fetchMock);

  expect(await screen.findByRole("heading", { name: "River Suite inventory." })).toBeInTheDocument();
  expect(screen.getByText("Maintenance")).toBeInTheDocument();
  expect(screen.getByLabelText("4 of 8 rooms available")).toBeInTheDocument();
  await user.click(screen.getAllByRole("button", { name: "Adjust" })[0]);
  const count = screen.getByLabelText("Rooms blocked");
  expect(count).toHaveValue(1);
  await user.clear(count); await user.type(count, "2");
  const reason = screen.getByLabelText(/Operational reason/);
  await user.clear(reason); await user.type(reason, "Deep cleaning");
  await user.click(screen.getByRole("button", { name: "Set blocked rooms" }));

  const put = await vi.waitFor(() => {
    const call = fetchMock.mock.calls.find(([, init]) => init?.method === "PUT");
    expect(call).toBeDefined();
    return call;
  });
  expect(JSON.parse(String(put?.[1]?.body))).toEqual({ date_from: "2030-05-10", date_to: "2030-05-11", rooms_blocked: 2, block_reason: "Deep cleaning" });
});

it("explains an inventory conflict", async () => {
  const fetchMock = vi.fn<typeof fetch>(async (request, init) => {
    const url = String(request);
    if (init?.method === "PUT") return new Response("inventory conflict", { status: 409 });
    if (url.includes("/inventory?")) return new Response(JSON.stringify({ inventory: [{ date: "2030-05-10", total_rooms: 8, rooms_booked: 7, rooms_blocked: 0, rooms_available: 1, block_reason: null }] }), { status: 200, headers: { "Content-Type": "application/json" } });
    if (url.endsWith("/room-types/7")) return new Response(JSON.stringify(roomType), { status: 200, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify(hotel), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  const user = userEvent.setup();
  renderInventory(fetchMock);
  await screen.findByRole("heading", { name: "River Suite inventory." });
  await user.click(screen.getByRole("button", { name: "Adjust" }));
  const count = screen.getByLabelText("Rooms blocked");
  await user.clear(count); await user.type(count, "2");
  await user.type(screen.getByLabelText(/Operational reason/), "Maintenance");
  await user.click(screen.getByRole("button", { name: "Set blocked rooms" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Those blocked rooms would exceed inventory after existing bookings.");
});
