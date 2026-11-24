import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AdminHotelFormPage } from "./AdminHotelFormPage";

afterEach(() => vi.unstubAllGlobals());

function renderForm(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([
    { path: "/admin/hotels/new", element: <AdminHotelFormPage /> },
    { path: "/admin/hotels/:hotelID/edit", element: <AdminHotelFormPage /> },
    { path: "/admin/hotels", element: <div>Hotel catalog</div> },
  ], { initialEntries: [path] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
}

it("creates a hotel and returns to the catalog", async () => {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ id: 12, name: "Riverside Hotel" }), { status: 201, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  renderForm("/admin/hotels/new");

  await user.type(screen.getByLabelText(/^Hotel name/), "Riverside Hotel");
  await user.type(screen.getByLabelText(/^City/), "Da Nang");
  await user.type(screen.getByLabelText(/^Street address/), "12 River Road");
  await user.type(screen.getByLabelText(/Description/), "Quiet riverside stay.");
  await user.click(screen.getByRole("button", { name: "Create hotel" }));

  expect(await screen.findByText("Hotel catalog")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0][1]?.method).toBe("POST");
  expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ name: "Riverside Hotel", city: "Da Nang", address: "12 River Road", description: "Quiet riverside stay." });
});

it("loads and updates an existing hotel", async () => {
  const fetchMock = vi.fn<typeof fetch>(async (_request, init) => {
    if (init?.method === "PUT") return new Response(JSON.stringify({ id: 12, name: "Riverside Retreat" }), { status: 200, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify({ id: 12, name: "Riverside Hotel", address: "12 River Road", city: "Da Nang", description: "Quiet", images: [], amenities: [], room_types: [], review_summary: { average_rating: null, review_count: 0 } }), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  renderForm("/admin/hotels/12/edit");

  const name = await screen.findByLabelText(/^Hotel name/);
  expect(name).toHaveValue("Riverside Hotel");
  await user.clear(name);
  await user.type(name, "Riverside Retreat");
  await user.click(screen.getByRole("button", { name: "Save changes" }));

  expect(await screen.findByText("Hotel catalog")).toBeInTheDocument();
  expect(fetchMock.mock.calls.some(([, init]) => init?.method === "PUT")).toBe(true);
});

it("shows associated field errors only after submission and clears corrected fields", async () => {
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  renderForm("/admin/hotels/new");

  const name = screen.getByLabelText(/^Hotel name/);
  expect(name).not.toHaveAttribute("aria-invalid");
  expect(screen.queryByText("Enter a hotel name.")).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Create hotel" }));

  expect(name).toHaveFocus();
  expect(name).toHaveAttribute("aria-invalid", "true");
  expect(name).toHaveAttribute("aria-describedby", "hotel-name-error");
  expect(screen.getByText("Enter a hotel name.")).toBeVisible();
  expect(screen.getByText("Enter the city where this hotel is located.")).toBeVisible();
  expect(screen.getByText("Enter the hotel's street address.")).toBeVisible();
  expect(fetchMock).not.toHaveBeenCalled();

  await user.type(name, "Riverside Hotel");
  expect(name).not.toHaveAttribute("aria-invalid");
  expect(screen.queryByText("Enter a hotel name.")).not.toBeInTheDocument();
});
