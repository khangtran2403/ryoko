import { createHmac, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

const apiURL = "http://127.0.0.1:8081";
const webhookSecret = "e2e-fake-payment-webhook-secret-32-bytes";
const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function futureDate(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function registerAndStartPayment(page: Page, checkIn: string, checkOut: string) {
  const email = `cancellation-${randomUUID()}@ryoko.e2e`;
  const password = "TravelerPassword123!";

  await page.goto("/");
  await page.getByLabel("Where").fill("Da Nang");
  await page.getByLabel("Check in").fill(checkIn);
  await page.getByLabel("Check out").fill(checkOut);
  await page.getByLabel("Rooms").fill("1");
  await page.getByLabel("Guests").fill("2");
  await page.getByRole("button", { name: /Search stays/ }).click();
  await page.getByRole("link", { name: /E2E Riverside Hotel/ }).click();
  await page.getByRole("link", { name: /Reserve this room/ }).click();

  await page.getByRole("link", { name: "Create an account" }).click();
  await page.getByLabel("Full name").fill("Cancellation Traveler");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Your account is ready. Sign in to continue.")).toBeVisible();
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: /One last step before Da Nang/ })).toBeVisible();

  await page.getByRole("button", { name: /Reserve for estimated/ }).click();
  await expect(page).toHaveURL(/\/payments\/fake\?.*booking_id=\d+.*payment_id=\d+/);
  const paymentURL = new URL(page.url());
  const bookingID = Number(paymentURL.searchParams.get("booking_id"));
  const paymentID = Number(paymentURL.searchParams.get("payment_id"));
  expect(bookingID).toBeGreaterThan(0);
  expect(paymentID).toBeGreaterThan(0);
  return { bookingID, paymentID };
}

async function availableRooms(request: APIRequestContext, checkIn: string, checkOut: string): Promise<number> {
  const response = await request.get(`${apiURL}/hotels/1/available-room-types`, {
    params: {
      check_in: checkIn,
      check_out: checkOut,
      rooms_count: 1,
      guest_count: 2,
    },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  const rooms = await response.json() as Array<{ id: number; rooms_available: number }>;
  return rooms.find((room) => room.id === 1)?.rooms_available ?? 0;
}

async function confirmFakePayment(request: APIRequestContext, paymentID: number) {
  const payload = JSON.stringify({
    id: `e2e-cancellation-payment-${randomUUID()}`,
    type: "payment.succeeded",
    provider_payment_id: `fake-payment-${paymentID}`,
  });
  const signature = createHmac("sha256", webhookSecret).update(payload).digest("hex");
  const response = await request.post(`${apiURL}/payments/webhooks/fake`, {
    data: payload,
    headers: { "Content-Type": "application/json", "X-Ryoko-Signature": signature },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  return response.json() as Promise<{
    processed: boolean;
    refund_queued: boolean;
  }>;
}

function makeBookingDueForExpiration(bookingID: number) {
  expect(Number.isSafeInteger(bookingID) && bookingID > 0).toBeTruthy();
  const sql = `UPDATE bookings
    SET payment_expires_at = now() - interval '1 second'
    WHERE id = ${bookingID} AND status = 'pending_payment';`;
  const output = execFileSync(
    "docker",
    [
      "compose",
      "-f",
      "docker-compose.e2e.yml",
      "exec",
      "-T",
      "postgres",
      "psql",
      "-U",
      "ryoko",
      "-d",
      "ryoko_e2e",
      "-v",
      "ON_ERROR_STOP=1",
      "-c",
      sql,
    ],
    { cwd: repositoryRoot, encoding: "utf8" },
  );
  expect(output).toContain("UPDATE 1");
}

async function cancelFromBookingDetails(page: Page, bookingID: number) {
  await page.goto(`/bookings/${bookingID}`);
  await expect(page.getByRole("button", { name: "Cancel booking" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel booking" }).click();
  const confirmation = page.getByRole("dialog", { name: "Cancel this booking?" });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole("button", { name: "Cancel booking" }).click();
  await expect(page.getByText("cancelled", { exact: true }).first()).toBeVisible();
}

async function signInAsAdmin(page: Page) {
  const logoutResponse = page.waitForResponse((response) => response.url().endsWith("/auth/logout"));
  await page.getByRole("button", { name: "Sign out" }).click();
  await logoutResponse;
  await page.goto("/login");
  await page.getByLabel("Email address").fill("admin@ryoko.e2e");
  await page.getByLabel("Password").fill("AdminPassword123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("link", { name: "Admin" })).toBeVisible();
}

test("paid cancellation refunds asynchronously and restores inventory", async ({ page, request }) => {
  const checkIn = futureDate(40);
  const checkOut = futureDate(42);
  const initialAvailability = await availableRooms(request, checkIn, checkOut);
  expect(initialAvailability).toBeGreaterThan(0);

  const { bookingID, paymentID } = await registerAndStartPayment(page, checkIn, checkOut);
  await confirmFakePayment(request, paymentID);
  expect(await availableRooms(request, checkIn, checkOut)).toBe(initialAvailability - 1);

  await cancelFromBookingDetails(page, bookingID);
  await expect.poll(() => availableRooms(request, checkIn, checkOut)).toBe(initialAvailability);
  await expect.poll(async () => {
    await page.reload();
    await expect(page.getByText(`Booking #${bookingID}`, { exact: true })).toBeVisible();
    return page.getByText("refunded", { exact: true }).count();
  }, { timeout: 15_000 }).toBeGreaterThan(0);

  await signInAsAdmin(page);
  await page.goto(`/admin/bookings/${bookingID}`);
  await expect(page.getByText("cancelled", { exact: true }).first()).toBeVisible();
  await page.goto(`/admin/payments/${paymentID}`);
  await expect(page.getByText("refunded", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("succeeded", { exact: true }).first()).toBeVisible();
});

test("pending-payment cancellation expires payment without refund", async ({ page, request }) => {
  const checkIn = futureDate(50);
  const checkOut = futureDate(52);
  const initialAvailability = await availableRooms(request, checkIn, checkOut);
  expect(initialAvailability).toBeGreaterThan(0);

  const { bookingID, paymentID } = await registerAndStartPayment(page, checkIn, checkOut);
  expect(await availableRooms(request, checkIn, checkOut)).toBe(initialAvailability - 1);

  await cancelFromBookingDetails(page, bookingID);
  await expect(page.getByText("expired", { exact: true })).toBeVisible();
  await expect.poll(() => availableRooms(request, checkIn, checkOut)).toBe(initialAvailability);

  await signInAsAdmin(page);
  await page.goto(`/admin/payments/${paymentID}`);
  await expect(page.getByText("expired", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("No refund attempts recorded.")).toBeVisible();
});

test("late payment after expiration is refunded without reviving the booking", async ({ page, request }) => {
  const checkIn = futureDate(60);
  const checkOut = futureDate(62);
  const initialAvailability = await availableRooms(request, checkIn, checkOut);
  expect(initialAvailability).toBeGreaterThan(0);

  const { bookingID, paymentID } = await registerAndStartPayment(page, checkIn, checkOut);
  expect(await availableRooms(request, checkIn, checkOut)).toBe(initialAvailability - 1);

  makeBookingDueForExpiration(bookingID);
  await expect.poll(
    () => availableRooms(request, checkIn, checkOut),
    { timeout: 15_000 },
  ).toBe(initialAvailability);

  await page.goto(`/bookings/${bookingID}`);
  await expect(page.getByText("cancelled", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("expired", { exact: true })).toBeVisible();

  const webhook = await confirmFakePayment(request, paymentID);
  expect(webhook.processed).toBe(true);
  expect(webhook.refund_queued).toBe(true);

  await signInAsAdmin(page);
  await page.goto(`/admin/payments/${paymentID}`);
  await expect.poll(async () => {
    await page.reload();
    await expect(page.getByText(`Payment #${paymentID}`, { exact: true })).toBeVisible();
    return page.getByText("refunded", { exact: true }).count();
  }, { timeout: 15_000 }).toBeGreaterThan(0);
  await expect(page.getByText("succeeded", { exact: true }).first()).toBeVisible();

  await page.goto(`/admin/bookings/${bookingID}`);
  await expect(page.getByText("cancelled", { exact: true }).first()).toBeVisible();
  await expect.poll(() => availableRooms(request, checkIn, checkOut)).toBe(initialAvailability);
});
