/**
 * features/auth/index.ts  — public barrel
 */
export type { Role, AuthState } from "./types";
export {
  authCallbackUrl,
  sendPasswordReset,
  sendMagicLink,
  requestEmailChange,
  requestReauthentication,
  updatePassword,
  signInWithEmailPassword,
  signInWithGoogle,
  signInWithGitHub,
  getUserAccess,
  getUserRole,
} from "./service";
export { authHref, destinationAfterSignIn, isDashboardRole, safeNextPath } from "./redirects";
export { AuthHeading } from "./components/AuthHeading";
export { SignInForm } from "./components/SignInForm";
export { SignUpForm } from "./components/SignUpForm";
export { ForgotPasswordForm } from "./components/ForgotPasswordForm";
export { ResetPasswordForm } from "./components/ResetPasswordForm";
export { AuthCallbackStatus } from "./components/AuthCallbackStatus";
export { InviteAcceptance } from "./components/InviteAcceptance";
export { PASSWORD_MIN_SIGN_UP } from "./errors";
export { FormAlert } from "./components/FormAlert";
export { useAvatarCrop } from "./hooks/useAvatarCrop";
