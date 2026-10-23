// Work outfits. Every seat role has its own uniform so you can tell who is who from across the room.
import type { RoleKey } from '../roles.ts';

export const OUTFITS = ['casual', 'designer', 'developer', 'business', 'marketer', 'analyst', 'writer', 'tester', 'hacker', 'investor', 'strategist', 'support', 'security', 'mascot', 'courier'] as const;
export type OutfitKey = (typeof OUTFITS)[number];

/** Outfits a player can pick for themselves. Staff outfits are for the city's own people. */
export const PLAYER_OUTFITS: OutfitKey[] = ['casual', 'designer', 'developer', 'business', 'marketer', 'analyst', 'writer', 'tester', 'hacker', 'investor', 'strategist'];

export const OUTFIT_LABEL: Record<OutfitKey, string> = {
  casual: 'Casual',
  designer: 'Designer',
  developer: 'Developer',
  business: 'Business',
  marketer: 'Marketer',
  analyst: 'Analyst',
  writer: 'Writer',
  tester: 'Tester',
  hacker: 'Security',
  investor: 'Investor',
  strategist: 'Strategist',
  support: 'Support',
  security: 'Security guard',
  mascot: 'Mascot',
  courier: 'Courier',
};

const BY_ROLE: Record<RoleKey, OutfitKey> = {
  designer: 'designer',
  copywriter: 'writer',
  analyst: 'analyst',
  breaker: 'hacker',
  human: 'casual',
  developer: 'developer',
  marketer: 'marketer',
  investor: 'investor',
  user: 'casual',
  tester: 'tester',
  humanizer: 'writer',
  strategist: 'strategist',
};

export function outfitForRole(role: RoleKey): OutfitKey {
  return BY_ROLE[role] ?? 'casual';
}

export function isOutfit(v: unknown): v is OutfitKey {
  return typeof v === 'string' && (OUTFITS as readonly string[]).includes(v);
}
