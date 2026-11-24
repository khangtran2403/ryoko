import { afterEach, expect, it, vi } from "vitest";
import { createHotel, deactivateHotel, listAdminHotels, updateHotel } from "./adminHotels";

afterEach(() => vi.unstubAllGlobals());

it("uses the admin hotel list and existing hotel write routes", async () => {
  const fetchMock = vi.fn<typeof fetch>(async (_request, init) => {
    if (init?.method === "DELETE") return new Response(null, { status: 204 });
    return new Response(JSON.stringify({ id: 12 }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  const input = { name: "Riverside", address: "12 River Road", city: "Da Nang", description: "Quiet." };

  await listAdminHotels({ search: " river ", page: 2 });
  await createHotel(input);
  await updateHotel(12, input);
  await deactivateHotel(12);

  const urls = fetchMock.mock.calls.map(([request]) => String(request));
  expect(urls[0]).toContain("/admin/hotels?page=2&page_size=20&q=river");
  expect(urls[1]).toMatch(/\/hotels$/);
  expect(fetchMock.mock.calls[1][1]?.method).toBe("POST");
  expect(urls[2]).toMatch(/\/hotels\/12$/);
  expect(fetchMock.mock.calls[2][1]?.method).toBe("PUT");
  expect(fetchMock.mock.calls[3][1]?.method).toBe("DELETE");
});
