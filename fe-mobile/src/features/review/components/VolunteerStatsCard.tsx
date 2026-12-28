import { ChevronRight, Hourglass } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { brand } from '@/theme';

import type { MyWork } from '../types/review.types';
import { StarRating } from './StarRating';

interface VolunteerStatsCardProps {
  data: MyWork | undefined;
  loading?: boolean;
  /** Compact = home dashboard (tap opens the full list). */
  onPress?: () => void;
}

/** Rating, verified jobs, satisfaction and the latest review quote. */
export function VolunteerStatsCard({ data, loading, onPress }: VolunteerStatsCardProps) {
  const s = data?.stats;
  const latest = data?.reports.find((r) => r.review?.comment && r.review.satisfied);

  const body = (
    <View className="overflow-hidden rounded-2xl bg-teal">
      <View className="p-4">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-bold text-white/80">Your reputation</Text>
          {onPress && (
            <View className="flex-row items-center">
              <Text className="text-xs font-semibold text-white">All reviews</Text>
              <ChevronRight size={14} color="#fff" />
            </View>
          )}
        </View>

        <View className="mt-2 flex-row items-end gap-3">
          <Text className="text-[44px] font-extrabold leading-[48px] text-white">
            {s && s.ratingCount > 0 ? s.ratingAvg.toFixed(1) : loading ? '…' : '—'}
          </Text>
          <View className="mb-1.5 gap-0.5">
            <StarRating value={Math.round(s?.ratingAvg ?? 0)} size={16} />
            <Text className="text-xs text-white/75">
              {s?.ratingCount
                ? `${s.ratingCount} review${s.ratingCount === 1 ? '' : 's'}`
                : 'No reviews yet'}
            </Text>
          </View>
        </View>

        {!!latest?.review?.comment && (
          <Text className="mt-3 text-sm italic text-white/90" numberOfLines={2}>
            “{latest.review.comment}”
            {latest.requesterFirstName ? ` — ${latest.requesterFirstName}` : ''}
          </Text>
        )}
      </View>

      <View className="flex-row border-t border-white/15 bg-black/10">
        <Stat value={s?.verifiedCompleted ?? 0} label="Verified jobs" />
        <Stat
          value={s?.satisfactionRate != null ? `${s.satisfactionRate}%` : '—'}
          label="Satisfied"
          divider
        />
        <Stat value={s?.pendingReview ?? 0} label="Awaiting review" divider />
      </View>

      {!!s?.pendingReview && (
        <View className="flex-row items-center gap-2 bg-marigold px-4 py-2">
          <Hourglass size={13} color={brand.ink} />
          <Text className="flex-1 text-xs font-semibold text-ink">
            {s.pendingReview} job{s.pendingReview === 1 ? '' : 's'} waiting for the requester’s
            confirmation
          </Text>
        </View>
      )}
    </View>
  );

  return onPress ? (
    <Pressable onPress={onPress} className="active:opacity-95" accessibilityRole="button">
      {body}
    </Pressable>
  ) : (
    body
  );
}

function Stat({
  value,
  label,
  divider,
}: {
  value: number | string;
  label: string;
  divider?: boolean;
}) {
  return (
    <View className={`flex-1 items-center py-3 ${divider ? 'border-l border-white/15' : ''}`}>
      <Text className="text-lg font-extrabold text-white">{value}</Text>
      <Text className="text-[11px] font-semibold text-white/70">{label}</Text>
    </View>
  );
}
