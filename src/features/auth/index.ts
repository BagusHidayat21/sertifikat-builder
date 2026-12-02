/**
 * features/auth/index.ts  — public barrel
 */
export type { Role, AuthState } from "./types";
export {
  signInWithEmailPassword,
  signInWithGoogle,
  signInWithGitHub,
  getUserAccess,
  getUserRole,
} from "./service";
