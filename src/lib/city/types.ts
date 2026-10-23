// Data the 3D city needs. Plain JSON, safe to send to the browser: no emails, ids of people or secrets.
import type { RoleKey } from '../roles.ts';

export interface CitySeat {
  id: string;
  role: RoleKey;
  /** 1-based working order. */
  step: number;
  status: 'open' | 'taken' | 'submitted' | 'revision' | 'approved' | 'rejected';
  cents: number;
  /** Who sits there. Anonymous tables show "Anonymous <role>". */
  name: string | null;
  handle: string | null;
  mine: boolean;
  mode: string;
  evidence: string;
  criteria: string;
}

import type { OutfitKey } from './outfits.ts';

export interface CityStore {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  question: string;
  category: string;
  /** open = can be entered and seats taken. soon = awaiting funding (creator only). closed = past deadline or closed. */
  state: 'open' | 'soon' | 'closed';
  deadline: string;
  poolCents: number;
  ownerName: string;
  ownerHandle: string;
  mine: boolean;
  /** The day (UTC) whose city this store stands in. */
  day: string;
  /** The client locked the door. Only the client and the people seated at the table may enter. */
  locked: boolean;
  /** The viewer is the client or sits at this table. */
  member: boolean;
  /** Same-origin image used on the shop sign, when the client uploaded one. */
  logoUrl: string | null;
  /** An example store shown while the city is still young. It links to the example page and cannot be claimed. */
  demo: boolean;
  seats: CitySeat[];
}

export interface AvatarLook {
  skin: number;
  hairStyle: 'short' | 'long' | 'bun' | 'curly' | 'bald' | 'cap';
  hair: number;
  top: number;
  bottom: number;
  shoes: number;
  accessory: 'none' | 'glasses' | 'headphones' | 'scarf';
  /** A work outfit. 'casual' uses the colours above. */
  outfit: OutfitKey;
}
