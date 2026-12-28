import { ChevronRight, Star } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { brand } from '@/theme';

import type { WorkReport } from '../types/review.types';
import { teamLabel } from '../utils/team';

/** Requester home: "Anita finished helping you — rate the work". Tap → Activity. */
export function PendingReviewBanner({
  reports,
  onPress,
}: {
  reports: WorkReport[];
  onPress: () => void;
}) {
  if (reports.length === 0) return null;
  const first = reports[0];
  const more = reports.length - 1;

  return (
    <Animated.View entering={FadeInDown.springify().damping(18)}>
      <Pressable
        onPress={onPress}
        className="flex-row items-center gap-3 rounded-2xl border p-3.5 active:opacity-90"
        style={{ backgroundColor: brand.marigoldSoft, borderColor: `${brand.marigold}99` }}
        accessibilityRole="button"
      >
        <View className="h-11 w-11 items-center justify-center rounded-full bg-marigold">
          <Star size={20} color="#fff" fill="#fff" />
        </View>
        <View className="flex-1">
          <Text className="text-sm font-extrabold text-ink">
            {teamLabel(first.team?.length ? first.team : [first.volunteer])} finished helping you
            {more > 0 ? ` (+${more} more)` : ''}
          </Text>
          <Text className="text-xs text-ink-soft" numberOfLines={1}>
            Check the proof photos and rate the work
          </Text>
        </View>
        <ChevronRight size={18} color={brand.ink} />
      </Pressable>
    </Animated.View>
  );
}
