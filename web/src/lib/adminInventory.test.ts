import { afterEach, expect, it, vi } from "vitest";
import { getRoomTypeInventory, setBlockedInventory } from "./adminInventory";

afterEach(() => vi.unstubAllGlobals());

it("loads and updates a room type inventory range", async () => {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ inventory: [] }), { status: 200, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetchMock);
  const input = { date_from: "2030-05-10", date_to: "2030-05-12", rooms_blocked: 2, block_reason: "Maintenance" };

  await getRoomTypeInventory(7, input.date_from, input.date_to);
  await setBlockedInventory(7, input);

  expect(String(fetchMock.mock.calls[0][0])).toContain("/admin/room-types/7/inventory?date_from=2030-05-10&date_to=2030-05-12");
  expect(String(fetchMock.mock.calls[1][0])).toMatch(/\/admin\/room-types\/7\/blocked-inventory$/);
  expect(fetchMock.mock.calls[1][1]?.method).toBe("PUT");
  expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual(input);
});
