import { afterEach, expect, it, vi } from "vitest";
import { createRoomType, deactivateRoomType, listAdminRoomTypes, updateRoomType } from "./adminRoomTypes";

afterEach(() => vi.unstubAllGlobals());

it("uses the room-type management routes", async () => {
  const fetchMock = vi.fn<typeof fetch>(async (_request, init) => {
    if (init?.method === "DELETE") return new Response(null, { status: 204 });
    return new Response(JSON.stringify([]), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  const input = { name: "River Suite", description: "River view", price_per_night: "1750000.00", capacity: 2, total_rooms: 8 };

  await listAdminRoomTypes(12);
  await createRoomType(12, input);
  await updateRoomType(7, input);
  await deactivateRoomType(7);

  const urls = fetchMock.mock.calls.map(([request]) => String(request));
  expect(urls[0]).toMatch(/\/hotels\/12\/room-types$/);
  expect(fetchMock.mock.calls[1][1]?.method).toBe("POST");
  expect(urls[2]).toMatch(/\/room-types\/7$/);
  expect(fetchMock.mock.calls[2][1]?.method).toBe("PUT");
  expect(fetchMock.mock.calls[3][1]?.method).toBe("DELETE");
  expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual(input);
});
