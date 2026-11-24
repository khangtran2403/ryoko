import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

test("hotel search validates stay dates and positive counts accessibly", async ({ page }) => {
  await page.goto("/");

  const search = page.getByRole("form", { name: "Find a hotel" });
  const city = page.getByLabel("Where");
  const rooms = page.getByLabel("Rooms");
  await city.fill("");
  await rooms.fill("");
  await search.getByRole("button", { name: /search stays/i }).click();

  await expect(city).toBeFocused();
  await expect(city).toHaveAttribute("aria-invalid", "true");
  await expect(city).toHaveAttribute("aria-describedby", "city-error");
  await expect(page.getByText("Enter a city to begin your search.")).toBeVisible();
  await expect(page.getByText("Enter the number of rooms.")).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);

  await page.reload();
  const checkIn = page.getByLabel("Check in");
  const checkOut = page.getByLabel("Check out");
  const originalCheckOut = await checkOut.inputValue();
  const followingDate = new Date(`${originalCheckOut}T00:00:00Z`);
  followingDate.setUTCDate(followingDate.getUTCDate() + 1);
  const expectedMinimum = followingDate.toISOString().slice(0, 10);

  await checkOut.fill(originalCheckOut);
  await checkOut.blur();
  await checkIn.fill(originalCheckOut);

  await expect(checkOut).toHaveAttribute("min", expectedMinimum);
  await expect(checkOut).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Check-out must be after check-in.")).toBeVisible();

  await checkOut.fill(expectedMinimum);
  await expect(checkOut).not.toHaveAttribute("aria-invalid");
  await expect(page.getByText("Check-out must be after check-in.")).toHaveCount(0);
});
