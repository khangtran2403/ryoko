import { expect, it } from "vitest";
import { formatCalendarDate, stayLength } from "./format";

it("formats calendar dates without applying the viewer's timezone", () => {
  expect(formatCalendarDate("2030-01-10", "en-US")).toBe("Jan 10, 2030");
  expect(formatCalendarDate("2030-01-10", "vi-VN")).toBe("10 thg 1, 2030");
});

it("returns invalid calendar values unchanged and does not calculate a stay", () => {
  expect(formatCalendarDate("2030-02-30")).toBe("2030-02-30");
  expect(stayLength("2030-02-30", "2030-03-02")).toBe(0);
});

it("calculates nights across month boundaries", () => {
  expect(stayLength("2032-02-28", "2032-03-02")).toBe(3);
});
