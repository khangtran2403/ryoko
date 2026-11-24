import { afterEach, expect, it, vi } from "vitest";
import { addHotelImage, attachHotelAmenity, createAmenity, detachHotelAmenity, listAmenities, listHotelAmenities, listHotelImages, removeHotelImage, setPrimaryHotelImage } from "./adminHotelContent";

afterEach(() => vi.unstubAllGlobals());

it("uses the hotel image and amenity management routes", async () => {
  const fetchMock = vi.fn<typeof fetch>(async (_request, init) => {
    if (init?.method === "DELETE") return new Response(null, { status: 204 });
    return new Response(JSON.stringify([]), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);

  await listHotelImages(12);
  await addHotelImage(12, "https://example.com/hotel.jpg");
  await setPrimaryHotelImage(12, 9);
  await removeHotelImage(12, 9);
  await listAmenities();
  await listHotelAmenities(12);
  await createAmenity("Rooftop pool");
  await attachHotelAmenity(12, 4);
  await detachHotelAmenity(12, 4);

  const urls = fetchMock.mock.calls.map(([request]) => String(request));
  expect(urls[0]).toMatch(/\/hotels\/12\/images$/);
  expect(fetchMock.mock.calls[1][1]?.method).toBe("POST");
  expect(urls[2]).toMatch(/\/hotels\/12\/images\/9\/primary$/);
  expect(fetchMock.mock.calls[2][1]?.method).toBe("PUT");
  expect(fetchMock.mock.calls[3][1]?.method).toBe("DELETE");
  expect(urls[4]).toMatch(/\/amenities$/);
  expect(urls[5]).toMatch(/\/hotels\/12\/amenities$/);
  expect(fetchMock.mock.calls[6][1]?.method).toBe("POST");
  expect(JSON.parse(String(fetchMock.mock.calls[7][1]?.body))).toEqual({ amenity_id: 4 });
  expect(fetchMock.mock.calls[8][1]?.method).toBe("DELETE");
});
