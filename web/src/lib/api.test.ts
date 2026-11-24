import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, setAccessToken, updateCurrentUser } from "./api";
import type { User } from "../types/auth";

const session = {
  access_token: "new-access-token",
  token_type: "Bearer" as const,
  expires_in: 900,
  refresh_expires_at: "2026-11-28T12:00:00Z",
};

const user: User = {
  id: 7,
  email: "khang@example.com",
  full_name: "Khang Tran",
  phone: null,
  role: "customer",
  created_at: "2026-10-29T10:00:00Z",
  updated_at: "2026-10-29T10:00:00Z",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("API client", () => {
  beforeEach(() => {
    setAccessToken(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("refreshes once after a 401 and retries with the new access token", async () => {
    setAccessToken("expired-access-token");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }))
      .mockResolvedValueOnce(jsonResponse(session))
      .mockResolvedValueOnce(jsonResponse(user));
    vi.stubGlobal("fetch", fetchMock);

    await expect(api.request<User>("/me")).resolves.toEqual(user);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const firstHeaders = new Headers(fetchMock.mock.calls[0][1]?.headers);
    const refreshRequest = fetchMock.mock.calls[1];
    const retryHeaders = new Headers(fetchMock.mock.calls[2][1]?.headers);
    expect(firstHeaders.get("Authorization")).toBe("Bearer expired-access-token");
    expect(refreshRequest[0]).toMatch(/\/auth\/refresh$/);
    expect(refreshRequest[1]?.credentials).toBe("include");
    expect(retryHeaders.get("Authorization")).toBe("Bearer new-access-token");
  });

  it("normalizes JSON validation errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockResolvedValue(
        jsonResponse({ errors: ["email must be valid", "full name is required"] }, 400),
      ),
    );

    const error = await api.request("/auth/register", { method: "POST" }, false).catch((cause) => cause);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      message: "email must be valid",
      details: ["email must be valid", "full name is required"],
    });
  });

  it("updates the current user profile", async () => {
    const updated = { ...user, full_name: "Khang Updated", phone: "+84 912 345 678" };
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(updated));
    vi.stubGlobal("fetch", fetchMock);

    await expect(updateCurrentUser({ email: user.email, full_name: updated.full_name, phone: updated.phone })).resolves.toEqual(updated);

    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/me$/);
    expect(fetchMock.mock.calls[0][1]?.method).toBe("PUT");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ email: user.email, full_name: updated.full_name, phone: updated.phone });
  });
});
