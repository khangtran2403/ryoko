import { afterEach, expect, it } from "vitest";
import { googleOAuthURL, saveOAuthReturnTo, takeOAuthReturnTo } from "./oauth";

afterEach(() => window.sessionStorage.clear());

it("builds the backend Google start URL", () => {
  expect(googleOAuthURL()).toMatch(/\/auth\/google$/);
});

it("stores only safe same-origin return paths", () => {
  saveOAuthReturnTo("/checkout?hotel_id=3#payment");
  expect(takeOAuthReturnTo()).toBe("/checkout?hotel_id=3#payment");
  expect(window.sessionStorage.length).toBe(0);

  saveOAuthReturnTo("//evil.example/steal");
  expect(takeOAuthReturnTo()).toBe("/account");
});
