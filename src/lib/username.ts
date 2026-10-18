// Instagram-style username validation. We accept a bare handle (optionally with
// a leading @) and nothing else: URLs, paths, query strings and whitespace are
// rejected rather than "cleaned up", so no user input can become a URL we fetch.

export const USERNAME_MAX = 30;
const PATTERN = /^[a-z0-9._]{1,30}$/;

export type UsernameResult = { ok: true; username: string } | { ok: false; error: string };

export function normalizeUsername(input: unknown): UsernameResult {
  if (typeof input !== 'string') return { ok: false, error: 'Enter an Instagram username.' };
  let value = input.trim();
  if (value.startsWith('@')) value = value.slice(1);
  value = value.toLowerCase();

  if (value.length === 0) return { ok: false, error: 'Enter an Instagram username.' };
  if (value.length > USERNAME_MAX) return { ok: false, error: 'Instagram usernames are at most 30 characters.' };
  if (/[/:?#\s\\%]/.test(value) || value.includes('instagram.com')) {
    return { ok: false, error: 'Enter just the username, not a link — for example, night.garden' };
  }
  if (!PATTERN.test(value)) {
    return { ok: false, error: 'Usernames can contain only letters, numbers, periods and underscores.' };
  }
  if (value.startsWith('.') || value.endsWith('.')) {
    return { ok: false, error: 'Usernames cannot start or end with a period.' };
  }
  if (value.includes('..')) return { ok: false, error: 'Usernames cannot contain two periods in a row.' };
  return { ok: true, username: value };
}
