import { Linking } from 'react-native';

import { CATEGORY_DEFAULTS, getCategory } from '@/features/request/constants/request.constants';
import { formatKm } from '@/features/request/hooks/useSearchState';
import type { RequestSummary } from '@/features/request/types/events.types';
import type { RequestPriority } from '@/features/request/types/request.types';
import { localCategoryId } from '@/features/request/utils/matchCategory';

/** Everything the volunteer cards render, derived from a server summary. */
export function describeRequest(r: RequestSummary) {
  const categoryId = localCategoryId(r.categoryName);
  const priority = (r.priority.charAt(0).toUpperCase() + r.priority.slice(1)) as RequestPriority;
  return {
    cat: getCategory(categoryId),
    emoji: CATEGORY_DEFAULTS[categoryId]?.emoji ?? '📍',
    priority,
    text: r.description?.trim() || r.title,
    distance: r.distanceKm != null ? `${formatKm(r.distanceKm)} away` : null,
    photo: r.photos[0] ?? null,
  };
}

/**
 * Groups requests under their category. Keeps the input order (newest first) inside
 * each group, and orders groups by their newest request — so the latest stays on top.
 */
export function groupByCategory(list: RequestSummary[]) {
  const groups = new Map<string, { cat: ReturnType<typeof getCategory>; items: RequestSummary[] }>();
  for (const r of list) {
    const cat = describeRequest(r).cat;
    const group = groups.get(cat.id);
    if (group) group.items.push(r);
    else groups.set(cat.id, { cat, items: [r] });
  }
  return [...groups.values()];
}

/** Opens turn-by-turn directions to the request in Google Maps (app or browser). */
export function openDirections(r: Pick<RequestSummary, 'lat' | 'lng'>) {
  Linking.openURL(
    `https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lng}&travelmode=driving`,
  ).catch(() => {});
}

/** Requester's first name when the server sent it, otherwise a neutral word. */
export function requesterName(r: Pick<RequestSummary, 'requesterFirstName'>, fallback = 'The requester') {
  return r.requesterFirstName?.trim() || fallback;
}
