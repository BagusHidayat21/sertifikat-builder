import type { TranslationKey } from "@/contexts/language/config";

/**
 * Turns the error of a sign-in attempt into a message key. Supabase answers in English, and the
 * auth context rewrites some of those answers, so both wordings are matched.
 */
export function signInErrorKey(message: string): TranslationKey {
  const text = message.toLowerCase();
  if (text.includes("not confirmed") || text.includes("confirm your account")) {
    return "authPage.error.unconfirmed";
  }
  if (text.includes("too many")) return "authPage.error.tooMany";
  if (text.includes("not configured")) return "authPage.error.unavailable";
  if (text.includes("invalid") || text.includes("credentials")) {
    return "authPage.error.invalidCredentials";
  }
  return "authPage.error.generic";
}

/** Message key for a failed POST /api/auth/register, from its HTTP status. */
export function signUpErrorKey(status: number): TranslationKey {
  switch (status) {
    case 409:
      return "authPage.error.emailTaken";
    case 400:
      return "authPage.error.invalidSignUp";
    case 429:
      return "authPage.error.tooMany";
    case 403:
      return "authPage.error.signUpClosed";
    case 502:
      return "authPage.error.emailNotSent";
    default:
      return "authPage.error.generic";
  }
}

/** Safe, user-friendly message key for a failed email-change request. */
export function emailChangeErrorKey(message: string): TranslationKey {
  const text = message.toLowerCase();
  if (
    text.includes("already") &&
    (text.includes("registered") || text.includes("exists") || text.includes("use"))
  ) {
    return "app.account.email.taken";
  }
  if (text.includes("too many") || text.includes("rate limit") || text.includes("after")) {
    return "authPage.error.tooMany";
  }
  if (text.includes("error sending") || text.includes("smtp") || text.includes("mail")) {
    return "authPage.error.emailNotSent";
  }
  if (text.includes("reauth") || text.includes("nonce")) {
    return "app.account.email.reauthRequired";
  }
  if (text.includes("invalid") && text.includes("email")) {
    return "authPage.error.email";
  }
  if (text.includes("session") || text.includes("jwt") || text.includes("refresh")) {
    return "authPage.error.sessionExpired";
  }
  return "authPage.error.generic";
}

/** Safe, user-friendly message key for a failed magic-link request. */
export function magicLinkErrorKey(message: string): TranslationKey {
  const text = message.toLowerCase();
  if (text.includes("too many") || text.includes("rate limit") || text.includes("after")) {
    return "authPage.error.tooMany";
  }
  if (text.includes("error sending") || text.includes("smtp") || text.includes("mail")) {
    return "authPage.error.emailNotSent";
  }
  if (text.includes("invalid") && text.includes("email")) {
    return "authPage.error.email";
  }
  return "authPage.error.generic";
}

/** Safe, user-friendly message key for a failed password update / OTP reauthentication. */
export function passwordChangeErrorKey(message: string): TranslationKey {
  const text = message.toLowerCase();
  if (text.includes("different") || text.includes("same")) {
    return "authPage.error.samePassword";
  }
  if (text.includes("reauth") || text.includes("nonce") || text.includes("token")) {
    return "app.account.password.reauthRequired";
  }
  if (text.includes("too many") || text.includes("rate limit") || text.includes("after")) {
    return "authPage.error.tooMany";
  }
  if (text.includes("error sending") || text.includes("smtp") || text.includes("mail")) {
    return "authPage.error.emailNotSent";
  }
  if (text.includes("weak") || text.includes("short") || text.includes("at least")) {
    return "authPage.error.passwordShort";
  }
  if (text.includes("session") || text.includes("jwt") || text.includes("refresh")) {
    return "authPage.error.sessionExpired";
  }
  return "authPage.error.generic";
}

/** Minimum password lengths: new accounts need 8, older accounts may still have 6. */
export const PASSWORD_MIN_SIGN_UP = 8;
export const PASSWORD_MIN_SIGN_IN = 6;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}
