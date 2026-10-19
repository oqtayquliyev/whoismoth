// Official Instagram profile-metadata provider (Business Discovery).
//
// This is the ONLY authorized way to automatically retrieve another account's
// public profile metadata, and it is strictly limited:
//   * The target must be a public Instagram PROFESSIONAL (Business/Creator)
//     account. Personal and private accounts return nothing.
//   * It requires the site owner's own Instagram Professional account, a
//     Facebook app with App Review for instagram_basic + business discovery,
//     and the IG_ACCESS_TOKEN / IG_BUSINESS_ACCOUNT_ID env vars.
//   * It returns photo, name, bio, follower_count and media_count ONLY.
//     Instagram exposes NO suggested/similar/recommended-accounts field, so
//     this provider cannot and does not return suggestions. See docs/FEASIBILITY.md.
//
// When not configured, or when the target is not a reachable professional
// account, it reports "unavailable" and the user fills in what they can see.
import type { AppEnv } from '../env.ts';
import type { ProviderStatus } from './types.ts';

const GRAPH = 'https://graph.facebook.com/v23.0';

export interface OfficialProfile {
  displayName: string | null;
  bio: string | null;
  followerCount: number | null;
  postCount: number | null;
  profilePictureUrl: string | null;
  isVerified: boolean | null;
}

export type MetadataResult =
  | { ok: true; profile: OfficialProfile; source: 'instagram_business_discovery' }
  | { ok: false; reason: 'not_configured' | 'not_found' | 'not_professional' | 'provider_error' };

export function businessDiscoveryStatus(e: AppEnv): ProviderStatus {
  const configured = Boolean(e.instagram.accessToken && e.instagram.businessAccountId);
  return {
    id: 'instagram_business_discovery',
    name: 'Instagram Business Discovery (official profile metadata)',
    supported: true,
    authorized: true,
    available: configured,
    notes: configured
      ? 'Configured. Returns real photo, name, bio and counts for public PROFESSIONAL targets only. No suggestions — Instagram exposes none.'
      : 'Not configured. Set IG_ACCESS_TOKEN and IG_BUSINESS_ACCOUNT_ID (requires an Instagram Professional account + App Review). Returns metadata for public professional accounts only; never suggestions.',
  };
}

function truthy(v: unknown): boolean {
  return v === true || v === 'true' || v === 1;
}

/** Looks up public profile metadata for a username via Business Discovery. */
export async function fetchOfficialProfile(username: string, e: AppEnv, fetchImpl: typeof fetch = fetch): Promise<MetadataResult> {
  const token = e.instagram.accessToken;
  const igId = e.instagram.businessAccountId;
  if (!token || !igId) return { ok: false, reason: 'not_configured' };
  if (!/^[a-z0-9._]{1,30}$/.test(username)) return { ok: false, reason: 'not_found' };

  const fields = `business_discovery.username(${username}){username,name,biography,followers_count,media_count,profile_picture_url,is_verified}`;
  const url = `${GRAPH}/${encodeURIComponent(igId)}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(token)}`;

  let res: Response;
  try {
    res = await fetchImpl(url);
  } catch {
    return { ok: false, reason: 'provider_error' };
  }
  const body = (await res.json().catch(() => null)) as { business_discovery?: Record<string, unknown>; error?: { code?: number; message?: string } } | null;

  if (!res.ok || body?.error) {
    // Meta returns an error when the target is not a reachable professional account.
    const msg = body?.error?.message?.toLowerCase() ?? '';
    if (res.status === 400 || /cannot be found|not a business|does not exist/.test(msg)) return { ok: false, reason: 'not_professional' };
    return { ok: false, reason: 'provider_error' };
  }
  const d = body?.business_discovery;
  if (!d) return { ok: false, reason: 'not_found' };

  return {
    ok: true,
    source: 'instagram_business_discovery',
    profile: {
      displayName: typeof d.name === 'string' && d.name ? d.name : null,
      bio: typeof d.biography === 'string' && d.biography ? d.biography : null,
      followerCount: typeof d.followers_count === 'number' ? d.followers_count : null,
      postCount: typeof d.media_count === 'number' ? d.media_count : null,
      profilePictureUrl: typeof d.profile_picture_url === 'string' ? d.profile_picture_url : null,
      isVerified: 'is_verified' in d ? truthy(d.is_verified) : null,
    },
  };
}
