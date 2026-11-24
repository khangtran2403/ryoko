export type UserRole = "customer" | "admin";

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Session {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  refresh_expires_at: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput extends LoginInput {
  full_name: string;
  phone?: string;
}

export interface UserProfileInput {
  email: string;
  full_name: string;
  phone: string;
}

export interface PasswordResetVerification {
  reset_token: string;
  expires_at: string;
}
