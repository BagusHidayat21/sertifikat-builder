/**
 * Auth feature – domain types
 *
 * Extracted from contexts/auth-context.tsx so that types can be imported
 * independently from the React context and business logic.
 */

export type Role = "owner" | "manager" | "staff" | "user" | null;

export type AuthState = {
  isAuthenticated: boolean;
  initialized: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithOAuth: (provider: "google") => Promise<void>;
  signOut: () => Promise<void>;
};
