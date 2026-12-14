import { ChevronRight } from 'lucide-react-native';
import { Image, Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';

import type { RequestSummary } from '@/features/request/types/events.types';
import { brand } from '@/theme';
import { timeAgo } from '@/utils/formatters';

import { describeRequest } from '../utils/summary';

const PRIORITY_DOT = { Urgent: brand.clay, High: brand.marigold, Normal: brand.leaf } as const;

/** One line in "Requests near you". Tap to open the full pop-up with Accept / Decline. */
export function NearbyRequestRow({
  request,
  index,
  onPress,
}: {
  request: RequestSummary;
  index: number;
  onPress: () => void;
}) {
  const { cat, emoji, priority, text, distance, photo } = describeRequest(request);

  return (
    <Animated.View entering={FadeInDown.delay(index * 60).duration(300)} layout={LinearTransition}>
      <Pressable
        onPress={onPress}
        className="flex-row items-center gap-3 rounded-xl border border-line bg-white p-3 active:opacity-80"
        accessibilityRole="button"
        accessibilityLabel={`${cat.label}: ${text}. Open details`}
      >
        <View
          className="h-12 w-12 items-center justify-center overflow-hidden rounded-lg"
          style={{ backgroundColor: cat.soft }}
        >
          {photo ? (
            <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} />
          ) : (
            <Text className="text-xl">{emoji}</Text>
          )}
        </View>
        <View className="flex-1">
          <Text className="text-sm font-semibold text-ink" numberOfLines={1}>
            {text}
          </Text>
          <View className="mt-0.5 flex-row items-center gap-1.5">
            <View className="h-2 w-2 rounded-full" style={{ backgroundColor: PRIORITY_DOT[priority] }} />
            <Text className="text-xs font-semibold" style={{ color: cat.accent }}>
              {cat.label}
            </Text>
            <Text className="text-xs text-ink-soft" numberOfLines={1}>
              · {[distance, timeAgo(request.notifiedAt ?? request.createdAt)].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </View>
        <ChevronRight size={16} color={brand.inkSoft} />
      </Pressable>
    </Animated.View>
  );
}
