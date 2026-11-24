import { createHmac, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

const apiURL = "http://127.0.0.1:8081";
const webhookSecret = "e2e-fake-payment-webhook-secret-32-bytes";

function futureDate(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

test("customer searches, registers, books, pays, and sees the confirmed stay", async ({ page, request }) => {
  const checkIn = futureDate(30);
  const checkOut = futureDate(32);
  const email = `traveler-${randomUUID()}@ryoko.e2e`;
  const password = "TravelerPassword123!";

  await page.goto("/");
  await page.getByLabel("Where").fill("Da Nang");
  await page.getByLabel("Check in").fill(checkIn);
  await page.getByLabel("Check out").fill(checkOut);
  await page.getByLabel("Rooms").fill("1");
  await page.getByLabel("Guests").fill("2");
  await page.getByRole("button", { name: /Search stays/ }).click();

  await expect(page.getByRole("heading", { name: "E2E Riverside Hotel" })).toBeVisible();
  await page.getByRole("link", { name: /E2E Riverside Hotel/ }).click();
  await expect(page.getByRole("heading", { name: "E2E River Suite" })).toBeVisible();
  await page.getByRole("link", { name: /Reserve this room/ }).click();

  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("link", { name: "Create an account" }).click();
  await page.getByLabel("Full name").fill("E2E Traveler");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByText("Your account is ready. Sign in to continue.")).toBeVisible();
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: /One last step before Da Nang/ })).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);

  await page.getByRole("button", { name: /Reserve for estimated/ }).click();
  await expect(page).toHaveURL(/\/payments\/fake\?.*booking_id=\d+.*payment_id=\d+/);

  const paymentURL = new URL(page.url());
  const bookingID = paymentURL.searchParams.get("booking_id");
  const paymentID = paymentURL.searchParams.get("payment_id");
  expect(bookingID).toBeTruthy();
  expect(paymentID).toBeTruthy();

  const payload = JSON.stringify({
    id: `e2e-payment-${randomUUID()}`,
    type: "payment.succeeded",
    provider_payment_id: `fake-payment-${paymentID}`,
  });
  const signature = createHmac("sha256", webhookSecret).update(payload).digest("hex");
  const webhook = await request.post(`${apiURL}/payments/webhooks/fake`, {
    data: payload,
    headers: {
      "Content-Type": "application/json",
      "X-Ryoko-Signature": signature,
    },
  });
  expect(webhook.ok(), await webhook.text()).toBeTruthy();

  await page.getByRole("link", { name: "Check payment status" }).click();
  await expect(page.getByRole("heading", { name: "Your journey is confirmed." })).toBeVisible();
  await page.getByRole("link", { name: "View my journey" }).click();
  await expect(page.getByRole("heading", { name: "E2E Riverside Hotel" })).toBeVisible();
  await expect(page.getByText("confirmed", { exact: true })).toBeVisible();
  await expect(page.getByText(`Booking #${bookingID}`)).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);
});

