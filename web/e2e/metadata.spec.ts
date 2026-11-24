import { expect, test } from "@playwright/test";

test("public and private navigation updates and cleans document metadata", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Thoughtful hotel stays | Ryoko");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", "Thoughtful hotel stays, discovered simply.");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index,follow");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "http://127.0.0.1:4173/");

  await page.goto("/search?city=Da+Nang&check_in=2030-01-10&check_out=2030-01-12&rooms_count=1&guest_count=2&page=1&page_size=9&sort=price_asc");
  await expect(page).toHaveTitle("Hotel stays in Da Nang | Ryoko");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex,follow");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "http://127.0.0.1:4173/search");

  await page.goto("/hotels/1");
  await expect(page.getByRole("heading", { name: "E2E Riverside Hotel" })).toBeVisible();
  await expect(page).toHaveTitle("E2E Riverside Hotel in Da Nang | Ryoko");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index,follow");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "http://127.0.0.1:4173/hotels/1");
  const hotelSchema = JSON.parse(await page.locator('script[data-ryoko-structured-data="true"]').textContent() ?? "{}");
  expect(hotelSchema).toMatchObject({ "@context": "https://schema.org", "@type": "Hotel", name: "E2E Riverside Hotel" });

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
  await expect(page).toHaveTitle("Sign in | Ryoko");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex,nofollow");
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('script[data-ryoko-structured-data="true"]')).toHaveCount(0);
});
