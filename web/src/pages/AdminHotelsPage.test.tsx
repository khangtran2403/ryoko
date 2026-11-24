import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AdminHotelsPage } from "./AdminHotelsPage";

afterEach(() => vi.unstubAllGlobals());

it("renders searchable hotel operations and deactivates with confirmation", async () => {
  let active = true;
  const fetchMock = vi.fn<typeof fetch>(async (_request, init) => {
    if (init?.method === "DELETE") {
      active = false;
      return new Response(null, { status: 204 });
    }
    return new Response(JSON.stringify({
      hotels: active ? [{ id: 12, name: "Riverside Hotel", address: "12 River Road", city: "Da Nang", description: "Quiet", is_active: true, created_at: "2029-01-01T00:00:00Z" }] : [],
      pagination: { page: 1, page_size: 20, has_more: false },
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const user = userEvent.setup();

  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/admin/hotels?q=river"]}><AdminHotelsPage /></MemoryRouter></QueryClientProvider>);

  expect(await screen.findByText("Riverside Hotel")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Content" })).toHaveAttribute("href", "/admin/hotels/12/content");
  expect(screen.getByRole("link", { name: "Rooms" })).toHaveAttribute("href", "/admin/hotels/12/room-types");
  expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute("href", "/admin/hotels/12/edit");
  expect(String(fetchMock.mock.calls[0][0])).toContain("q=river");
  await user.click(screen.getByRole("button", { name: "Deactivate" }));
  expect(screen.getByText("Deactivate this hotel?")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Confirm" }));
  expect(await screen.findByText("No hotels found.")).toBeInTheDocument();
  expect(fetchMock.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(true);
});
