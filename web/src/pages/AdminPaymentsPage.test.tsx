import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AdminPaymentsPage } from "./AdminPaymentsPage";

afterEach(() => vi.unstubAllGlobals());

it("shows separated currency totals and filtered payment operations", async () => {
  const fetchMock = vi.fn<typeof fetch>(async (request) => {
    const url = String(request);
    if (url.endsWith("/admin/payments/summary")) return new Response(JSON.stringify({ payment_counts: { pending: 1, succeeded: 4, expired: 2, refund_pending: 1, refunded: 3 }, refund_queue: { ready: 1, delayed: 0, leased: 0, failed: 1, oldest_pending_at: "2030-05-10T10:00:00Z" }, currency_totals: [{ currency: "VND", paid_count: 4, paid_amount_minor: 5250000, refunded_count: 1, refunded_amount_minor: 1750000 }, { currency: "USD", paid_count: 1, paid_amount_minor: 12500, refunded_count: 0, refunded_amount_minor: 0 }], oldest_pending_payment_at: null }), { status: 200, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify({ payments: [{ id: 8, booking_id: 91, booking_status: "cancelled", customer_id: 7, customer_name: "Lan Nguyen", customer_email: "lan@example.com", hotel_id: 12, hotel_name: "Riverside Hotel", provider: "stripe", provider_payment_id: "pi_123", amount_minor: 5250000, currency: "VND", status: "refund_pending", failure_code: "provider_error", failure_message: "Temporary failure", paid_at: "2030-05-01T00:00:00Z", refunded_at: null, refund_attempts: 2, refund_available_at: "2030-05-10T10:00:00Z", refund_locked_at: null, created_at: "2030-05-01T00:00:00Z", updated_at: "2030-05-10T00:00:00Z" }], pagination: { page: 1, page_size: 20, has_more: false } }), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/admin/payments?status=refund_pending"]}><AdminPaymentsPage /></MemoryRouter></QueryClientProvider>);

  expect(await screen.findByText("Lan Nguyen")).toBeInTheDocument();
  expect(screen.getAllByText("5.250.000 ₫").length).toBeGreaterThan(0);
  expect(screen.getByText("$125.00")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Open →" })).toHaveAttribute("href", "/admin/payments/8");
  const listCall = fetchMock.mock.calls.find(([request]) => String(request).includes("/admin/payments?") && !String(request).includes("summary"));
  expect(String(listCall?.[0])).toContain("status=refund_pending");
});
