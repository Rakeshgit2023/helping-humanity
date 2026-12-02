import { CATEGORIES } from '@/constants/categories';
import { brand } from '@/theme';

import type { RequestPriority } from '../types/request.types';

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

export const PRIORITIES: { id: RequestPriority; color: string }[] = [
  { id: 'Normal', color: brand.leaf },
  { id: 'High', color: brand.marigold },
  { id: 'Urgent', color: brand.clay },
];

/** Pre-filled text + emoji so the form never starts empty. */
export const CATEGORY_DEFAULTS: Record<
  string,
  { emoji: string; description: string; urgent: boolean }
> = {
  animal: {
    emoji: '🐕',
    description: "Injured dog near Sector 12 crossing, can't walk on front leg",
    urgent: false,
  },
  food: {
    emoji: '🍛',
    description: 'Fresh leftover food from guests, serves ~15 people',
    urgent: false,
  },
  blood: {
    emoji: '🩸',
    description: 'Newborn needs O+ blood urgently, City Hospital NICU',
    urgent: true,
  },
  clothes: {
    emoji: '👕',
    description: 'Winter clothes to give away, birthday give-back drive',
    urgent: false,
  },
  money: { emoji: '💰', description: 'Cash donation for birthday give-back drive', urgent: false },
};

export const MAX_PHOTOS = 2;

/** Volunteers a requester can ask for (server limit: 1–10). */
export const MIN_VOLUNTEERS = 1;
export const MAX_VOLUNTEERS = 10;

/** Avatar colours for volunteers on the radar, picked by list position. */
export const VOLUNTEER_ACCENTS = [brand.teal, brand.marigold, brand.clay, brand.leaf, brand.purple];

export function getCategory(id: string) {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
}
