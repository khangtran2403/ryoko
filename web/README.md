# Ryoko web

React and TypeScript frontend for the Ryoko API.

## Local development

1. Copy `.env.example` to `.env` and set `VITE_STRIPE_PUBLISHABLE_KEY` to the Stripe sandbox publishable key when using the Stripe provider.
2. Keep the API's `FRONTEND_ORIGIN` set to `http://localhost:3000`.
3. Install and start the frontend:

   ```text
   pnpm install
   pnpm dev
   ```

The frontend is available at `http://localhost:3000`.

## Commands

```text
pnpm test
pnpm build
```

## Authentication model

- The access token is stored only in JavaScript memory.
- The refresh token remains in the API's HttpOnly cookie and is never exposed to the frontend.
- Reloading the application restores a session through `POST /auth/refresh` and then loads `GET /me`.
- Authenticated API requests retry once after a `401` by rotating the refresh token.
- A failed refresh clears the local session and protected routes redirect to `/login`.

## Checkout model

- The frontend creates the booking first with a browser-session idempotency key, then requests its payment session.
- Retrying checkout resumes the saved booking ID instead of creating another booking.
- Stripe card data is collected by Stripe Elements and never sent through the Ryoko API.
- Payment success is authoritative only after `GET /me/bookings/{bookingID}/payment` reports the webhook-processed status.
- The fake provider redirects to `/payments/fake` for local webhook testing.
