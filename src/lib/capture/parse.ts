// Extracts an ordered list of usernames from text a person copied or typed
// while looking at Instagram's suggested accounts. Pure and dependency-free so
// the browser can preview exactly what the server will store.
//
// Copied suggestion rows usually alternate between a username, a display name
// and UI text ("Follow", "Followed by …"). Heuristics:
//   * "@name" anywhere is always a username.
//   * A line that is a single token and a valid username is a username,
//     unless it is a known UI word, or a capitalized plain word right after a
//     username (then it is that account's display name).
//   * Lines containing spaces are treated as display names or UI text, and a
//     display name directly after a username is kept as that account's name.
// The person reviews and corrects the result before saving.
import { normalizeUsername } from '../username.ts';

export interface ParsedEntry {
  username: string;
  displayName: string | null;
}

const UI_WORDS = new Set([
  'follow', 'following', 'followers', 'follows', 'suggested', 'suggestions', 'for', 'you', 'see', 'all', 'more', 'remove', 'dismiss',
  'close', 'verified', 'popular', 'new', 'instagram', 'message', 'posts', 'post', 'reels', 'tagged', 'and', 'others', 'by', 'followed',
  'similar', 'accounts', 'account', 'discover', 'people', 'x', 'meta', 'subscribe', 'requested', 'back', 'mutual', 'friends',
]);

const MENTION = /@([A-Za-z0-9._]{1,30})/g;

export function parseCaptureText(text: string, limit = 60): ParsedEntry[] {
  const out: ParsedEntry[] = [];
  const seen = new Set<string>();
  const add = (raw: string): ParsedEntry | null => {
    const r = normalizeUsername(raw);
    if (!r.ok || seen.has(r.username) || UI_WORDS.has(r.username)) return null;
    seen.add(r.username);
    const entry = { username: r.username, displayName: null };
    out.push(entry);
    return entry;
  };

  let last: ParsedEntry | null = null;
  for (const rawLine of text.replace(/\r/g, '').split(/\n|,|;|\t/)) {
    const line = rawLine.trim().replace(/[•·]+/g, ' ').trim();
    if (!line) continue;

    const mentions = [...line.matchAll(MENTION)].map((m) => m[1]);
    if (mentions.length) {
      for (const m of mentions) last = add(m) ?? last;
      continue;
    }

    const tokens = line.split(/\s+/);
    if (tokens.length === 1) {
      const t = tokens[0].replace(/^[^\w.]+|[^\w.]+$/g, '');
      if (/^\d+([.,]\d+)?[km]?$/i.test(t)) continue; // a count, not a username
      // Instagram shows usernames in lowercase; a capitalized single word with no
      // dots, underscores or digits right after a username is that account's display name.
      if (last && !last.displayName && /[A-Z]/.test(t) && !/[._\d]/.test(t) && !UI_WORDS.has(t.toLowerCase())) {
        last.displayName = t;
        continue;
      }
      const entry = add(t);
      if (entry) {
        last = entry;
        continue;
      }
    }

    // Probably a display name or UI text. Attach a plausible display name to the previous username.
    const lower = line.toLowerCase();
    const looksLikeUi = /^(followed by|follows you|suggested for you|new to instagram|popular|see all|follow)/.test(lower);
    if (last && !last.displayName && !looksLikeUi && line.length <= 60) last.displayName = line;
    if (out.length >= limit) break;
  }
  return out.slice(0, limit);
}
