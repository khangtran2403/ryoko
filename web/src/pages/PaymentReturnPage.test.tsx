import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { PaymentReturnPage } from "./PaymentReturnPage";

afterEach(() => vi.unstubAllGlobals());

it("shows the backend-confirmed payment result", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          payment_id: 9,
          booking_id: 88,
          amount_minor: 30000,
          currency: "USD",
          status: "succeeded",
          paid_at: "2030-01-01T00:00:00Z",
          refunded_at: null,
          retryable: false,
          failure_code: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/payments/return?booking_id=88"]}>
        <PaymentReturnPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

  expect(await screen.findByRole("heading", { name: "Your journey is confirmed." })).toBeInTheDocument();
  expect(screen.getByText("$300.00 paid successfully.")).toBeInTheDocument();
});
