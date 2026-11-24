import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AdminEmailOutboxPage } from "./AdminEmailOutboxPage";

afterEach(() => vi.unstubAllGlobals());

it("shows failed messages and requeues one after confirmation", async () => {
  let retried = false;
  const email = {
    id: 42,
    booking_id: 91,
    event_type: "booking_confirmed",
    recipient_email: "lan@example.com",
    status: "failed",
    attempts: 5,
    available_at: "2030-05-10T10:00:00Z",
    locked_at: null,
    sent_at: null,
    last_error: "SMTP connection timed out",
    created_at: "2030-05-01T00:00:00Z",
    updated_at: "2030-05-10T00:00:00Z",
  };
  const fetchMock = vi.fn<typeof fetch>(async (request, init) => {
    const url = String(request);
    if (url.endsWith("/admin/email-outbox/42/retry")) {
      retried = true;
      return new Response(JSON.stringify({ ...email, status: "pending", attempts: 0, last_error: null }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({ emails: [retried ? { ...email, status: "pending", attempts: 0, last_error: null } : email], pagination: { page: 1, page_size: 20, has_more: false } }), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/admin/email-outbox?status=failed"]}><AdminEmailOutboxPage /></MemoryRouter></QueryClientProvider>);

  expect(await screen.findByText("lan@example.com")).toBeInTheDocument();
  expect(screen.getByText("SMTP connection timed out")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Booking #91" })).toHaveAttribute("href", "/admin/bookings/91");
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("does not send the message immediately");
  fireEvent.click(screen.getByRole("button", { name: "Confirm retry" }));

  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/admin\/email-outbox\/42\/retry$/), expect.objectContaining({ method: "POST" })));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  const listCall = fetchMock.mock.calls.find(([request]) => String(request).includes("/admin/email-outbox?") && String(request).includes("status=failed"));
  expect(listCall).toBeDefined();
});
