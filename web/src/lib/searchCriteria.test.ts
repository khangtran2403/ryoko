import { expect, it } from "vitest";
import { nextDateInputValue, parseSearchCriteria } from "./searchCriteria";

it("uses stable pagination and sort defaults", () => {
  const criteria = parseSearchCriteria(
    new URLSearchParams({
      city: "Da Nang",
      check_in: "2030-01-10",
      check_out: "2030-01-13",
      rooms_count: "1",
      guest_count: "2",
    }),
  );

  expect(criteria).toMatchObject({ page: 1, pageSize: 9, sort: "price_asc" });
});

it("rejects an invalid stay before calling the API", () => {
  const criteria = parseSearchCriteria(
    new URLSearchParams({
      city: "Da Nang",
      check_in: "2030-01-13",
      check_out: "2030-01-10",
      rooms_count: "1",
      guest_count: "2",
    }),
  );

  expect(criteria).toBeNull();
});

it("calculates the next local calendar date across month and leap-year boundaries", () => {
  expect(nextDateInputValue("2032-02-28")).toBe("2032-02-29");
  expect(nextDateInputValue("2032-02-29")).toBe("2032-03-01");
  expect(nextDateInputValue("2031-02-29")).toBeNull();
  expect(nextDateInputValue("not-a-date")).toBeNull();
});
