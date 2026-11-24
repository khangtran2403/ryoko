import { afterEach, expect, it, vi } from "vitest";
import { listAdminEmailOutbox, retryAdminEmail } from "./adminEmailOutbox";

afterEach(() => vi.unstubAllGlobals());

it("uses the admin email outbox routes", async () => {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({}), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  }));
  vi.stubGlobal("fetch", fetchMock);

  await listAdminEmailOutbox({ page: 3, pageSize: 10, status: "failed" });
  await retryAdminEmail(42);

  expect(String(fetchMock.mock.calls[0][0])).toContain("/admin/email-outbox?page=3&page_size=10&status=failed");
  expect(String(fetchMock.mock.calls[1][0])).toMatch(/\/admin\/email-outbox\/42\/retry$/);
  expect(fetchMock.mock.calls[1][1]?.method).toBe("POST");
});
