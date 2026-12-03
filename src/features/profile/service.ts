/** Pure checks of the account page, mirroring PATCH /api/profile so errors show before a request. */

export type AccountFieldError =
  | "app.account.error.nameShort"
  | "app.account.error.nameLong"
  | "app.account.error.usernameShort"
  | "app.account.error.usernameLong"
  | "app.account.error.usernameChars"
  | "app.account.error.usernameTaken";

export interface AccountDetails {
  fullName: string;
  username: string;
}

export interface AccountDetailsErrors {
  fullName?: AccountFieldError;
  username?: AccountFieldError;
}

/** Trimmed name and lower-case username, the form the API stores. */
export function normalizeAccountDetails(details: AccountDetails): AccountDetails {
  return { fullName: details.fullName.trim(), username: details.username.trim().toLowerCase() };
}

/** Errors per field; an empty username is allowed (it stays unset). */
export function validateAccountDetails(details: AccountDetails): AccountDetailsErrors {
  const { fullName, username } = normalizeAccountDetails(details);
  const errors: AccountDetailsErrors = {};
  if (fullName.length < 2) errors.fullName = "app.account.error.nameShort";
  else if (fullName.length > 100) errors.fullName = "app.account.error.nameLong";

  if (username) {
    if (username.length < 3) errors.username = "app.account.error.usernameShort";
    else if (username.length > 50) errors.username = "app.account.error.usernameLong";
    else if (!/^[a-z0-9_]+$/.test(username)) errors.username = "app.account.error.usernameChars";
  }
  return errors;
}

/** Only the fields that differ from what is saved, ready for PATCH /api/profile. */
export function changedAccountDetails(
  saved: AccountDetails,
  draft: AccountDetails,
): { full_name?: string; username?: string } {
  const before = normalizeAccountDetails(saved);
  const after = normalizeAccountDetails(draft);
  const body: { full_name?: string; username?: string } = {};
  if (after.fullName !== before.fullName) body.full_name = after.fullName;
  if (after.username && after.username !== before.username) body.username = after.username;
  return body;
}
