import { afterEach, expect, it, vi } from "vitest";
import { confirmPasswordReset, requestPasswordReset, verifyPasswordReset } from "./passwordReset";

afterEach(() => vi.unstubAllGlobals());

it("uses the three public password-reset endpoints", async () => {
  const fetchMock = vi.fn<typeof fetch>(async (request) => {
    const url = String(request);
    if (url.endsWith("/confirm")) return new Response(null, { status: 204 });
    if (url.endsWith("/verify")) return new Response(JSON.stringify({ reset_token: "reset-token", expires_at: "2099-01-01T00:00:00Z" }), { status: 200, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify({ message: "Accepted" }), { status: 202, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);

  await requestPasswordReset("guest@example.com");
  await verifyPasswordReset("guest@example.com", "012345");
  await confirmPasswordReset("reset-token", "a long memorable password");

  expect(fetchMock.mock.calls.map(([request, init]) => [String(request), init?.method])).toEqual([
    [expect.stringMatching(/\/auth\/password-reset\/request$/), "POST"],
    [expect.stringMatching(/\/auth\/password-reset\/verify$/), "POST"],
    [expect.stringMatching(/\/auth\/password-reset\/confirm$/), "POST"],
  ]);
  expect(JSON.parse(String(fetchMock.mock.calls[2][1]?.body))).toEqual({ reset_token: "reset-token", new_password: "a long memorable password" });
});
