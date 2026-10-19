// Staff sign in with a username, not an email (workers often have no work email).
// Supabase Auth still needs an email per account, so each username maps to a
// placeholder address on a domain that never receives mail. Users never see it,
// and no email is ever sent (accounts are created already confirmed).

export const USERNAME_EMAIL_DOMAIN = "garage.local";
export const USERNAME_MAX_LENGTH = 32;
/** Must match the profiles_username_format check in the database. */
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,31}$/;

const THAI_CHARACTERS = /[฀-๿]/;

export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return USERNAME_PATTERN.test(username);
}

/** Typing with the keyboard still in Thai mode produces Thai characters. */
export function hasThaiCharacters(text: string): boolean {
  return THAI_CHARACTERS.test(text);
}

export function usernameToEmail(username: string): string {
  if (!isValidUsername(username)) {
    throw new RangeError(`Invalid username: ${username}`);
  }
  return `${username}@${USERNAME_EMAIL_DOMAIN}`;
}
