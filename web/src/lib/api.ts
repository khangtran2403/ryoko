import type { LoginInput, RegisterInput, Session, User, UserProfileInput } from "../types/auth";

const configuredBaseURL = import.meta.env.VITE_API_BASE_URL?.trim();
export const API_BASE_URL = (configuredBaseURL || "http://localhost:8080").replace(/\/$/, "");

export class ApiError extends Error {
  readonly status: number;
  readonly details: string[];

  constructor(status: number, message: string, details: string[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

let accessToken: string | null = null;
let refreshPromise: Promise<Session> | null = null;
const sessionInvalidatedListeners = new Set<() => void>();

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function subscribeToSessionInvalidation(listener: () => void) {
  sessionInvalidatedListeners.add(listener);
  return () => {
    sessionInvalidatedListeners.delete(listener);
  };
}

function invalidateSession() {
  accessToken = null;
  for (const listener of sessionInvalidatedListeners) {
    listener();
  }
}

async function responseError(response: Response): Promise<ApiError> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const body = (await response.json().catch(() => null)) as
      | { error?: string; message?: string; errors?: string[] }
      | null;
    const details = Array.isArray(body?.errors) ? body.errors : [];
    const message = body?.error || body?.message || details[0] || response.statusText;
    return new ApiError(response.status, message || "Request failed", details);
  }

  const message = (await response.text()).trim();
  return new ApiError(response.status, message || response.statusText || "Request failed");
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  retryAfterRefresh = true,
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (response.status === 401 && retryAfterRefresh && path !== "/auth/refresh") {
    try {
      await refreshSession();
      return request<T>(path, init, false);
    } catch {
      invalidateSession();
    }
  }

  if (!response.ok) {
    throw await responseError(response);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export function refreshSession(): Promise<Session> {
  if (!refreshPromise) {
    refreshPromise = request<Session>("/auth/refresh", { method: "POST" }, false)
      .then((session) => {
        setAccessToken(session.access_token);
        return session;
      })
      .catch((error: unknown) => {
        invalidateSession();
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function login(input: LoginInput): Promise<Session> {
  const session = await request<Session>(
    "/auth/login",
    { method: "POST", body: JSON.stringify(input) },
    false,
  );
  setAccessToken(session.access_token);
  return session;
}

export async function exchangeOAuthCode(code: string): Promise<Session> {
  const session = await request<Session>(
    "/auth/oauth/exchange",
    { method: "POST", body: JSON.stringify({ code }) },
    false,
  );
  setAccessToken(session.access_token);
  return session;
}

export function register(input: RegisterInput): Promise<User> {
  return request<User>(
    "/auth/register",
    { method: "POST", body: JSON.stringify(input) },
    false,
  );
}

export function getCurrentUser(): Promise<User> {
  return request<User>("/me");
}

export function updateCurrentUser(input: UserProfileInput): Promise<User> {
  return request<User>("/me", { method: "PUT", body: JSON.stringify(input) });
}

export async function logout(): Promise<void> {
  try {
    await request<void>("/auth/logout", { method: "POST" }, false);
  } finally {
    invalidateSession();
  }
}

export const api = {
  request,
};
