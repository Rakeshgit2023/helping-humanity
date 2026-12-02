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
