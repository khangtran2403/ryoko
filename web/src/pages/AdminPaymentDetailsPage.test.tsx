import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AdminPaymentDetailsPage } from "./AdminPaymentDetailsPage";

afterEach(() => vi.unstubAllGlobals());

it("shows refund audit history and safely requeues a failed refund", async () => {
  let failureCode: string | null = "provider_error";
  const payment = () => ({ id: 8, booking_id: 91, booking_status: "cancelled", customer_id: 7, customer_name: "Lan Nguyen", customer_email: "lan@example.com", hotel_id: 12, hotel_name: "Riverside Hotel", provider: "stripe", provider_payment_id: "pi_123", amount_minor: 5250000, currency: "VND", status: "refund_pending", failure_code: failureCode, failure_message: failureCode ? "Temporary provider failure" : null, paid_at: "2030-05-01T00:00:00Z", refunded_at: null, refund_attempts: 2, refund_available_at: "2030-05-10T10:00:00Z", refund_locked_at: null, created_at: "2030-05-01T00:00:00Z", updated_at: "2030-05-10T00:00:00Z" });
  const fetchMock = vi.fn<typeof fetch>(async (request, init) => {
    const url = String(request);
    if (init?.method === "POST") { failureCode = null; return new Response(JSON.stringify(payment()), { status: 202, headers: { "Content-Type": "application/json" } }); }
    if (url.includes("refund-attempts")) return new Response(JSON.stringify({ attempts: [{ id: 2, payment_id: 8, attempt_number: 2, status: "failed", failure_code: "provider_error", failure_message: "Temporary provider failure", started_at: "2030-05-10T09:59:00Z", completed_at: "2030-05-10T10:00:00Z" }], pagination: { page: 1, page_size: 20, has_more: false } }), { status: 200, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify(payment()), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const user = userEvent.setup();
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/admin/payments/8"]}><Routes><Route path="/admin/payments/:paymentID" element={<AdminPaymentDetailsPage />} /></Routes></MemoryRouter></QueryClientProvider>);

  expect(await screen.findByText("Attempt 2")).toBeInTheDocument();
  expect(screen.getByText("Temporary provider failure")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Retry failed refund" }));
  expect(screen.getByText(/does not call the provider immediately/i)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Confirm retry" }));
  await vi.waitFor(() => expect(fetchMock.mock.calls.some(([request, init]) => String(request).endsWith("/retry-refund") && init?.method === "POST")).toBe(true));
  expect(screen.queryByRole("button", { name: "Retry failed refund" })).not.toBeInTheDocument();
});
