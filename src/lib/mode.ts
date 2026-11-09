// The "Client or Professional" switch (stored as creator / contributor for existing cookies), like a seller/buyer switch: it only changes what the app leads with
// (the header button, the dashboard's first tab). Everyone can do both at any time. Kept in a plain cookie.
import { cookies } from 'next/headers';

export type Mode = 'creator' | 'contributor';
export const MODE_COOKIE = 'wm_mode';

export async function getMode(): Promise<Mode> {
  try {
    return (await cookies()).get(MODE_COOKIE)?.value === 'contributor' ? 'contributor' : 'creator';
  } catch {
    return 'creator';
  }
}
