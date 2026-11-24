import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

const searchPath = "/search?city=Da+Nang&check_in=2030-01-10&check_out=2030-01-13&rooms_count=1&guest_count=2&page=1&page_size=9&sort=price_asc";

test("search results preserve URL state and focus updated content", async ({ page }) => {
  await page.route("**/hotels/search?**", async (route) => {
    const url = new URL(route.request().url());
    const resultPage = Number(url.searchParams.get("page") ?? "1");
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        hotels: [{
          id: resultPage,
          name: resultPage === 1 ? "Riverside Hotel" : "Harbor House",
          address: "12 River Road",
          city: "Da Nang",
          description: "On the water",
          primary_image_url: null,
          starting_price: resultPage === 1 ? 125 : 175,
          currency: "USD",
          available_room_type_count: 2,
          created_at: "2030-01-01T00:00:00Z",
        }],
        pagination: { page: resultPage, page_size: 9, has_more: resultPage === 1 },
      }),
    });
  });

  await page.goto(searchPath);
  await expect(page.getByRole("heading", { name: "Riverside Hotel" })).toBeVisible();
  await expect(page.getByText("Jan 10, 2030")).toBeVisible();
  await expect(page.getByText("Jan 13, 2030")).toBeVisible();
  await expect(page.getByRole("list", { name: "Hotel search results" })).toBeVisible();

  const sort = page.getByLabel("Sort by");
  await sort.selectOption("price_desc");
  await expect(page).toHaveURL(/page=1.*sort=price_desc/);
  await expect(page.getByRole("heading", { name: "1 stay on this page" })).toBeFocused();

  await page.goBack();
  await expect(page).toHaveURL(/sort=price_asc/);
  await expect(sort).toHaveValue("price_asc");

  const next = page.getByRole("link", { name: "Next →" });
  await expect(next).toHaveAttribute("href", /page=2/);
  await next.click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole("heading", { name: "Harbor House" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "1 stay on this page" })).toBeFocused();
  await expect(page.getByRole("link", { name: "← Previous" })).toHaveAttribute("href", /page=1/);
  await expectNoSeriousAccessibilityViolations(page);
});
