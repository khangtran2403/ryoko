import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { SearchPage } from "./SearchPage";

const searchURL =
  "/search?city=Da+Nang&check_in=2030-01-10&check_out=2030-01-13&rooms_count=1&guest_count=2&page=1&page_size=9&sort=price_asc";

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}

function renderSearchPage(initialEntry = searchURL) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/search" element={<SearchPage />} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it("searches from URL criteria and links results to availability details", async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
    new Response(
      JSON.stringify({
        hotels: [
          {
            id: 12,
            name: "Riverside Hotel",
            address: "12 River Road",
            city: "Da Nang",
            description: "On the water",
            primary_image_url: null,
            starting_price: 125,
            currency: "USD",
            available_room_type_count: 2,
            created_at: "2030-01-01T00:00:00Z",
          },
        ],
        pagination: { page: 1, page_size: 9, has_more: false },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ),
  );
  vi.stubGlobal("fetch", fetchMock);

  renderSearchPage();

  expect(await screen.findByRole("heading", { name: "Riverside Hotel" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "1 stay on this page" })).toBeInTheDocument();
  expect(screen.getByText(/Jan 10, 2030/)).toBeInTheDocument();
  expect(screen.getByText(/Jan 13, 2030/)).toBeInTheDocument();
  expect(screen.getByText("$125.00")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Riverside Hotel/ })).toHaveAttribute(
    "href",
    expect.stringContaining(
      "/hotels/12?city=Da+Nang&check_in=2030-01-10&check_out=2030-01-13",
    ),
  );
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringContaining(
      "/hotels/search?city=Da+Nang&check_in=2030-01-10&check_out=2030-01-13",
    ),
    expect.objectContaining({ credentials: "include" }),
  );
});

it("shows an actionable empty state", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          hotels: [],
          pagination: { page: 1, page_size: 9, has_more: false },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ),
  );

  renderSearchPage();

  expect(
    await screen.findByRole("heading", { name: "No stays are available for these dates." }),
  ).toBeInTheDocument();
  expect(screen.getByText(/Try another date range/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Adjust your search" })).toBeInTheDocument();
});

it("uses URL links for pagination and focuses updated results", async () => {
  const user = userEvent.setup();
  vi.stubGlobal("fetch", vi.fn<typeof fetch>(async (input) => {
    const url = String(input);
    const page = new URL(url, "http://localhost").searchParams.get("page") ?? "1";
    return new Response(JSON.stringify({
      hotels: [{
        id: Number(page),
        name: page === "2" ? "Harbor House" : "Riverside Hotel",
        address: "12 River Road",
        city: "Da Nang",
        description: "On the water",
        primary_image_url: null,
        starting_price: 125,
        currency: "USD",
        available_room_type_count: 2,
        created_at: "2030-01-01T00:00:00Z",
      }],
      pagination: { page: Number(page), page_size: 9, has_more: page === "1" },
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }));

  renderSearchPage();
  const next = await screen.findByRole("link", { name: "Next →" });
  expect(next).toHaveAttribute("href", expect.stringContaining("page=2"));
  expect(screen.queryByRole("link", { name: "← Previous" })).not.toBeInTheDocument();

  await user.click(next);

  expect(await screen.findByRole("heading", { name: "Harbor House" })).toBeInTheDocument();
  expect(screen.getByTestId("location")).toHaveTextContent("page=2");
  await waitFor(() => expect(screen.getByRole("heading", { name: "1 stay on this page" })).toHaveFocus());
  expect(screen.getByRole("link", { name: "← Previous" })).toHaveAttribute(
    "href",
    expect.stringContaining("page=1"),
  );
});

it("resets pagination when sorting and keeps the choice in browser history", async () => {
  const user = userEvent.setup();
  vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockImplementation(async () => new Response(JSON.stringify({
    hotels: [{
      id: 12,
      name: "Riverside Hotel",
      address: "12 River Road",
      city: "Da Nang",
      description: "On the water",
      primary_image_url: null,
      starting_price: 125,
      currency: "USD",
      available_room_type_count: 2,
      created_at: "2030-01-01T00:00:00Z",
    }],
    pagination: { page: 1, page_size: 9, has_more: false },
  }), { status: 200, headers: { "Content-Type": "application/json" } })));

  renderSearchPage(searchURL.replace("page=1", "page=3"));
  await screen.findByRole("heading", { name: "Riverside Hotel" });
  await user.selectOptions(screen.getByLabelText("Sort by"), "price_desc");

  await waitFor(() => {
    expect(screen.getByTestId("location")).toHaveTextContent("page=1");
    expect(screen.getByTestId("location")).toHaveTextContent("sort=price_desc");
    expect(screen.getByRole("heading", { name: "1 stay on this page" })).toHaveFocus();
  });
});
