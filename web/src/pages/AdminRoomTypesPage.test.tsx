import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AdminRoomTypesPage } from "./AdminRoomTypesPage";

afterEach(() => vi.unstubAllGlobals());

it("shows a hotel's room types and deactivates with confirmation", async () => {
  let active = true;
  const fetchMock = vi.fn<typeof fetch>(async (request, init) => {
    const url = String(request);
    if (init?.method === "DELETE") { active = false; return new Response(null, { status: 204 }); }
    if (url.endsWith("/hotels/12/room-types")) return new Response(JSON.stringify(active ? [{ id: 7, hotel_id: 12, name: "River Suite", description: "Wide river view", price_per_night: 1750000, capacity: 2, total_rooms: 8, is_active: true, created_at: "2029-01-01T00:00:00Z", currency: "VND" }] : []), { status: 200, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify({ id: 12, name: "Riverside Hotel", address: "12 River Road", city: "Da Nang", description: null, images: [], amenities: [], room_types: [], review_summary: { average_rating: null, review_count: 0 } }), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const user = userEvent.setup();
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/admin/hotels/12/room-types"]}><Routes><Route path="/admin/hotels/:hotelID/room-types" element={<AdminRoomTypesPage />} /></Routes></MemoryRouter></QueryClientProvider>);

  expect(await screen.findByRole("heading", { name: "River Suite" })).toBeInTheDocument();
  expect(screen.getByText("1.750.000 ₫")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Manage inventory" })).toHaveAttribute("href", "/admin/hotels/12/room-types/7/inventory");
  expect(screen.getByRole("link", { name: "Edit room type" })).toHaveAttribute("href", "/admin/hotels/12/room-types/7/edit");
  await user.click(screen.getByRole("button", { name: "Deactivate" }));
  expect(screen.getByText("Deactivate River Suite?")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Confirm" }));
  expect(await screen.findByText("No room types yet.")).toBeInTheDocument();
});
