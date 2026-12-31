import { Text, View } from 'react-native';

import { brand } from '@/theme';

import type { RequestPriority, RequestStatus } from '../types/request.types';

/** Readable orange for "on the way" (marigold itself is too light for text). */
export const ORANGE = '#C2410C';

/** Status as people read it, with one colour per stage: blue → orange → green. */
export type ShownStatus = RequestStatus | 'arrived';

export const STATUS: Record<ShownStatus, { text: string; color: string }> = {
  broadcasted: { text: 'Searching', color: '#A16207' },
  accepted: { text: 'Accepted', color: brand.teal },
  in_progress: { text: 'On the way', color: ORANGE },
  arrived: { text: 'Arrived', color: brand.leaf },
  completed: { text: 'Completed', color: brand.leaf },
  cancelled: { text: 'Cancelled', color: brand.clay },
  expired: { text: 'Expired', color: brand.clay },
};

const PRIORITY_COLOR: Record<RequestPriority, string> = {
  Urgent: brand.clay,
  High: brand.marigold,
  Normal: brand.leaf,
};

// Hex + 2 digits = alpha. "22" ≈ 13% opaque, "18" ≈ 9%.
export function StatusPill({ status }: { status: ShownStatus }) {
  const { text, color } = STATUS[status];
  return (
    <View
      className="flex-row items-center gap-1.5 rounded-full px-2 py-0.5"
      style={{ backgroundColor: `${color}1F` }}
    >
      <View className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      <Text className="text-xs font-bold" style={{ color }}>
        {text}
      </Text>
    </View>
  );
}

export function PriorityTag({ priority }: { priority: RequestPriority }) {
  const color = PRIORITY_COLOR[priority];
  return (
    <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: `${color}18` }}>
      <Text className="text-xs font-bold" style={{ color }}>
        {priority} priority
      </Text>
    </View>
  );
}
