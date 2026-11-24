import { afterEach, describe, expect, it, vi } from "vitest";
import { createReview, deleteReview, getReviewForBooking, listHotelReviews, updateReview } from "./reviews";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("review API", () => {
  it("uses the authenticated booking review routes", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ id: 9 }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    await getReviewForBooking(12);
    await createReview(12, { rating: 5, comment: "Wonderful" });
    await updateReview(9, { rating: 4, comment: null });
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await deleteReview(9);

    expect(fetchMock.mock.calls.map(([request, init]) => [String(request), init?.method ?? "GET"])).toEqual([
      [expect.stringMatching(/\/me\/bookings\/12\/review$/), "GET"],
      [expect.stringMatching(/\/me\/bookings\/12\/review$/), "POST"],
      [expect.stringMatching(/\/me\/reviews\/9$/), "PUT"],
      [expect.stringMatching(/\/me\/reviews\/9$/), "DELETE"],
    ]);
  });

  it("adds review pagination to the public hotel route", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ reviews: [], pagination: { page: 2, page_size: 5, has_more: false } }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    await listHotelReviews(3, 2);

    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/hotels\/3\/reviews\?page=2&page_size=5$/);
  });
});
