import { BadgeCheck, ThumbsDown } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { brand } from '@/theme';
import { timeAgo } from '@/utils/formatters';

import { highlightOf, RATING_LABELS } from '../constants/review.constants';
import type { Review } from '../types/review.types';
import { StarRating } from './StarRating';

interface ReviewSummaryProps {
  review: Review;
  /** "Anita" — who wrote it. Leave out on the reviewer's own copy. */
  by?: string | null;
}

/** A given review: verdict badge, stars, highlight chips and the comment as a quote. */
export function ReviewSummary({ review, by }: ReviewSummaryProps) {
  const ok = review.satisfied;
  const color = ok ? brand.leaf : brand.clay;
  const Icon = ok ? BadgeCheck : ThumbsDown;

  return (
    <View className="gap-2.5">
      <View className="flex-row items-center justify-between">
        <View
          className="flex-row items-center gap-1 rounded-full px-2.5 py-1"
          style={{ backgroundColor: ok ? brand.leafSoft : brand.claySoft }}
        >
          <Icon size={13} color={color} strokeWidth={2.6} />
          <Text className="text-xs font-bold" style={{ color }}>
            {ok ? 'Satisfied' : 'Not satisfied'}
          </Text>
        </View>
        <Text className="text-xs text-ink-soft">{timeAgo(review.reviewedAt)}</Text>
      </View>

      <View className="flex-row items-center gap-2">
        <StarRating value={review.rating} size={18} />
        <Text className="text-sm font-bold text-ink">{RATING_LABELS[review.rating]}</Text>
      </View>

      {review.highlights.length > 0 && (
        <View className="flex-row flex-wrap gap-1.5">
          {review.highlights.map((id) => {
            const h = highlightOf(id);
            if (!h) return null;
            return (
              <View
                key={id}
                className="flex-row items-center gap-1 rounded-full bg-paper px-2.5 py-1"
              >
                <Text className="text-xs">{h.emoji}</Text>
                <Text className="text-xs font-semibold text-ink">{h.label}</Text>
              </View>
            );
          })}
        </View>
      )}

      {!!review.comment && (
        <View
          className="rounded-xl border-l-4 bg-paper px-3 py-2.5"
          style={{ borderLeftColor: color }}
        >
          <Text className="text-sm italic text-ink">“{review.comment}”</Text>
          {!!by && <Text className="mt-1 text-xs font-semibold text-ink-soft">— {by}</Text>}
        </View>
      )}
    </View>
  );
}
