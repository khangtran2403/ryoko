import { afterEach, expect, it, vi } from "vitest";
import { getAdminPayment, getAdminPaymentSummary, listAdminPayments, listAdminRefundAttempts, retryAdminRefund } from "./adminPayments";

afterEach(() => vi.unstubAllGlobals());

it("uses the admin payment operations routes", async () => {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({}), { status: 200, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetchMock);

  await listAdminPayments({ page: 2, status: "refund_pending", provider: " stripe ", bookingID: 91 });
  await getAdminPaymentSummary();
  await getAdminPayment(8);
  await listAdminRefundAttempts(8, 3);
  await retryAdminRefund(8);

  const urls = fetchMock.mock.calls.map(([request]) => String(request));
  expect(urls[0]).toContain("/admin/payments?page=2&page_size=20&status=refund_pending&provider=stripe&booking_id=91");
  expect(urls[1]).toMatch(/\/admin\/payments\/summary$/);
  expect(urls[2]).toMatch(/\/admin\/payments\/8$/);
  expect(urls[3]).toContain("/admin/payments/8/refund-attempts?page=3&page_size=20");
  expect(urls[4]).toMatch(/\/admin\/payments\/8\/retry-refund$/);
  expect(fetchMock.mock.calls[4][1]?.method).toBe("POST");
});
