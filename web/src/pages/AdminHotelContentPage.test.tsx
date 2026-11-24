import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AdminHotelContentPage } from "./AdminHotelContentPage";

afterEach(() => vi.unstubAllGlobals());

it("manages a hotel's gallery and reusable amenities", async () => {
  let images = [
    { id: 8, hotel_id: 12, image_url: "https://example.com/lead.jpg", is_primary: true, created_at: "2029-01-01T00:00:00Z" },
    { id: 9, hotel_id: 12, image_url: "https://example.com/garden.jpg", is_primary: false, created_at: "2029-01-02T00:00:00Z" },
  ];
  let catalog = [{ id: 1, name: "Wi-Fi", created_at: "2029-01-01T00:00:00Z" }, { id: 2, name: "Pool", created_at: "2029-01-01T00:00:00Z" }];
  let attached = [catalog[0]];
  const fetchMock = vi.fn<typeof fetch>(async (request, init) => {
    const url = String(request);
    if (init?.method === "PUT" && url.endsWith("/images/9/primary")) {
      images = images.map((image) => ({ ...image, is_primary: image.id === 9 }));
      return new Response(JSON.stringify(images[1]), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (init?.method === "POST" && url.endsWith("/images")) {
      const image = { id: 10, hotel_id: 12, image_url: JSON.parse(String(init.body)).image_url, is_primary: false, created_at: "2029-01-03T00:00:00Z" };
      images = [...images, image];
      return new Response(JSON.stringify(image), { status: 201, headers: { "Content-Type": "application/json" } });
    }
    if (init?.method === "POST" && url.endsWith("/hotels/12/amenities")) {
      const id = JSON.parse(String(init.body)).amenity_id;
      const amenity = catalog.find((item) => item.id === id);
      if (amenity && !attached.some((item) => item.id === id)) attached = [...attached, amenity];
      return new Response(JSON.stringify({ hotel_id: 12, amenity_id: id }), { status: 201, headers: { "Content-Type": "application/json" } });
    }
    if (init?.method === "POST" && url.endsWith("/amenities")) {
      const amenity = { id: 3, name: JSON.parse(String(init.body)).name, created_at: "2029-01-03T00:00:00Z" };
      catalog = [...catalog, amenity];
      return new Response(JSON.stringify(amenity), { status: 201, headers: { "Content-Type": "application/json" } });
    }
    if (url.endsWith("/hotels/12/images")) return new Response(JSON.stringify(images), { status: 200, headers: { "Content-Type": "application/json" } });
    if (url.endsWith("/hotels/12/amenities")) return new Response(JSON.stringify(attached), { status: 200, headers: { "Content-Type": "application/json" } });
    if (url.endsWith("/amenities")) return new Response(JSON.stringify(catalog), { status: 200, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify({ id: 12, name: "Riverside Hotel", address: "12 River Road", city: "Da Nang", description: null, images, amenities: attached, room_types: [], review_summary: { average_rating: null, review_count: 0 } }), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const user = userEvent.setup();
  const router = createMemoryRouter([
    { path: "/admin/hotels/:hotelID/content", element: <AdminHotelContentPage /> },
  ], { initialEntries: ["/admin/hotels/12/content"] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);

  expect(await screen.findByRole("heading", { name: "Riverside Hotel content." })).toBeInTheDocument();
  expect(screen.getAllByText("Primary")).toHaveLength(1);
  await user.click(screen.getByRole("button", { name: "Make primary" }));
  await vi.waitFor(() => expect(fetchMock.mock.calls.some(([request, init]) => String(request).endsWith("/images/9/primary") && init?.method === "PUT")).toBe(true));

  await user.type(screen.getByLabelText("Image URL"), "https://example.com/roof.jpg");
  await user.click(screen.getByRole("button", { name: "Add image" }));
  expect(await screen.findByAltText("Riverside Hotel gallery 10")).toBeInTheDocument();

  await user.selectOptions(screen.getByLabelText("Attach from catalog"), "2");
  await user.click(screen.getByRole("button", { name: "Attach" }));
  await vi.waitFor(() => expect(attached.some((amenity) => amenity.name === "Pool")).toBe(true));

  await user.type(screen.getByLabelText("Create and attach"), "Rooftop pool");
  await user.click(screen.getByRole("button", { name: "Create" }));
  await vi.waitFor(() => expect(attached.some((amenity) => amenity.name === "Rooftop pool")).toBe(true));
  expect(screen.getByText("Rooftop pool")).toBeInTheDocument();
});
