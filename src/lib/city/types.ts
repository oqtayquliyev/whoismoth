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
  /** When a taken seat's hold ends (the person has until then to hand in a take). */
  holdEnds: string | null;
}

export interface CityTask {
  id: string;
  seatId: string | null;
  title: string;
  due: string | null;
  status: 'todo' | 'doing' | 'review' | 'done';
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
  /** Same-origin image used for the logo, when the client uploaded one. Otherwise a mark is drawn from the name. */
  logoUrl: string | null;
  /** The client's brand colour (#rrggbb) or '' to pick one from the name. */
  brand: string;
  /** People ask the client before they sit. */
  approveSeats: boolean;
  /** Most people allowed in the room at once (the client sets it; 8 by default). */
  roomLimit: number;
  stage: string;
  audience: string;
  /** Host of the product's website, for the board. */
  host: string;
  /** A short description for the main board. */
  brief: string;
  tasks: CityTask[];
  /** An example store shown while the city is still young. It links to the example page and cannot be claimed. */
  demo: boolean;
  seats: CitySeat[];
}

export interface AvatarLook {
  skin: number;
  hairStyle: 'short' | 'long' | 'bun' | 'curly' | 'bald' | 'cap' | 'bob' | 'ponytail' | 'afro';
  hair: number;
  top: number;
  bottom: number;
  shoes: number;
  accessory: 'none' | 'glasses' | 'sunglasses' | 'headphones' | 'scarf' | 'beanie' | 'bucket' | 'backpack';
  /** Body shape: 0 slender, 1 regular, 2 broad. */
  build: number;
  /** Casual clothes: 0 T-shirt, 1 long sleeve, 2 puffer, 3 vest, 4 polo, 5 dress, 6 hoodie. */
  topStyle: number;
  /** 0 trousers, 1 shorts, 2 striped, 3 skirt. */
  bottomStyle: number;
  /** A work outfit. 'casual' uses the colours above. */
  outfit: OutfitKey;
}
