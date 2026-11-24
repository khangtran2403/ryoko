import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import {
  getCurrentUser,
  exchangeOAuthCode,
  login as loginRequest,
  logout as logoutRequest,
  refreshSession,
  register as registerRequest,
  setAccessToken,
  subscribeToSessionInvalidation,
  updateCurrentUser,
} from "../lib/api";
import type { LoginInput, RegisterInput, User, UserProfileInput } from "../types/auth";

export type AuthStatus = "loading" | "authenticated" | "anonymous";

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  login: (input: LoginInput) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => Promise<void>;
  completeOAuth: (code: string) => Promise<User>;
  updateProfile: (input: UserProfileInput) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<User | null>(null);
  const restoration = useRef<Promise<User> | null>(null);

  const becomeAnonymous = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setStatus("anonymous");
  }, []);

  useEffect(() => subscribeToSessionInvalidation(becomeAnonymous), [becomeAnonymous]);

  useEffect(() => {
    let active = true;

    if (!restoration.current) {
      restoration.current = refreshSession().then(() => getCurrentUser());
    }
    void restoration.current
      .then((currentUser) => {
        if (!active) return;
        setUser(currentUser);
        setStatus("authenticated");
      })
      .catch(() => {
        if (active) becomeAnonymous();
      });
    return () => {
      active = false;
    };
  }, [becomeAnonymous]);

  const login = useCallback(async (input: LoginInput) => {
    await loginRequest(input);
    try {
      const currentUser = await getCurrentUser();
      setUser(currentUser);
      setStatus("authenticated");
      return currentUser;
    } catch (error) {
      setAccessToken(null);
      throw error;
    }
  }, []);

  const register = useCallback((input: RegisterInput) => registerRequest(input), []);

  const completeOAuth = useCallback(async (code: string) => {
    await exchangeOAuthCode(code);
    try {
      const currentUser = await getCurrentUser();
      setUser(currentUser);
      setStatus("authenticated");
      return currentUser;
    } catch (error) {
      setAccessToken(null);
      throw error;
    }
  }, []);

  const updateProfile = useCallback(async (input: UserProfileInput) => {
    const updated = await updateCurrentUser(input);
    setUser(updated);
    return updated;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      becomeAnonymous();
    }
  }, [becomeAnonymous]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, login, register, logout, completeOAuth, updateProfile }),
    [status, user, login, register, logout, completeOAuth, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
