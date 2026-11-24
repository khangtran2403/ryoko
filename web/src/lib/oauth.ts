import { API_BASE_URL } from "./api";

const returnToKey = "ryoko.oauth.return_to";

export function googleOAuthURL(): string {
  return `${API_BASE_URL}/auth/google`;
}

export function saveOAuthReturnTo(returnTo: string): void {
  const safePath = safeReturnTo(returnTo);
  window.sessionStorage.setItem(returnToKey, safePath);
}

export function takeOAuthReturnTo(): string {
  const stored = window.sessionStorage.getItem(returnToKey) ?? "/account";
  window.sessionStorage.removeItem(returnToKey);
  return safeReturnTo(stored);
}

export function safeReturnTo(value: string): string {
  if (!value.startsWith("/") || value.startsWith("//")) return "/account";
  try {
    const parsed = new URL(value, window.location.origin);
    if (parsed.origin !== window.location.origin) return "/account";
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/account";
  }
}
