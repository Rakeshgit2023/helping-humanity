import { Bell, MapPin } from 'lucide-react-native';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { PriorityTag } from '@/features/request/components/Tags';
import type { RequestSummary } from '@/features/request/types/events.types';
import { brand } from '@/theme';
import { timeAgo } from '@/utils/formatters';

import { describeRequest } from '../utils/summary';

interface IncomingRequestCardProps {
  request: RequestSummary;
  onAccept: () => void;
  onDecline: () => void;
  /** Tap the card body to see the full request. */
  onPress?: () => void;
  accepting: boolean;
  declining: boolean;
  /** Another card is being answered — lock the buttons. */
  disabled: boolean;
}

/** "New request nearby" card on the volunteer home. */
export function IncomingRequestCard({
  request,
  onAccept,
  onDecline,
  onPress,
  accepting,
  declining,
  disabled,
}: IncomingRequestCardProps) {
  const { cat, emoji, priority, text, distance, photo } = describeRequest(request);
  const locked = disabled || accepting || declining;

  return (
    <Animated.View
      entering={FadeInDown.duration(300)}
      className="rounded-2xl border p-4"
      style={{ backgroundColor: cat.soft, borderColor: `${cat.accent}44` }}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Bell size={16} color={cat.accent} />
          <Text className="text-sm font-bold" style={{ color: cat.accent }}>
            New request nearby
          </Text>
        </View>
        <PriorityTag priority={priority} />
      </View>

      <Pressable onPress={onPress} disabled={!onPress} className="mt-2 flex-row items-center gap-3 active:opacity-80">
        <View className="h-14 w-14 items-center justify-center overflow-hidden rounded-xl bg-white">
          {photo ? (
            <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} />
          ) : (
            <Text className="text-2xl">{emoji}</Text>
          )}
        </View>
        <View className="flex-1">
          <Text className="text-xs font-bold" style={{ color: cat.accent }}>
            {cat.label}
          </Text>
          <Text className="text-sm text-ink" numberOfLines={2}>
            {text}
          </Text>
          <View className="mt-1 flex-row justify-between">
            <Text className="text-xs text-ink-soft">{distance ?? 'Near you'}</Text>
            <Text className="text-xs text-ink-soft">
              {request.requesterFirstName ? `by ${request.requesterFirstName} · ` : ''}
              {timeAgo(request.notifiedAt ?? request.createdAt)}
            </Text>
          </View>
        </View>
      </Pressable>

      {(request.bloodGroupNeeded || request.hospitalName) && (
        <Text className="mt-2 text-xs font-bold text-clay">
          {[request.bloodGroupNeeded && `Blood group ${request.bloodGroupNeeded}`, request.hospitalName]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      )}
      {request.address && (
        <View className="mt-1 flex-row items-center gap-1">
          <MapPin size={12} color={brand.inkSoft} />
          <Text className="flex-1 text-xs text-ink-soft" numberOfLines={1}>
            {request.address}
          </Text>
        </View>
      )}

      <View className="mt-3 flex-row gap-2">
        <Pressable
          onPress={onDecline}
          disabled={locked}
          className="flex-1 items-center rounded-xl border border-line bg-white py-2.5"
          style={{ opacity: locked && !declining ? 0.5 : 1 }}
        >
          {declining ? (
            <ActivityIndicator size="small" color={brand.ink} />
          ) : (
            <Text className="text-sm font-bold text-ink">Decline</Text>
          )}
        </Pressable>
        <Pressable
          onPress={onAccept}
          disabled={locked}
          className="flex-[2] items-center rounded-xl py-2.5"
          style={{ backgroundColor: cat.accent, opacity: locked && !accepting ? 0.5 : 1 }}
        >
          {accepting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text className="text-sm font-bold text-white">Accept</Text>
          )}
        </Pressable>
      </View>
    </Animated.View>
  );
}
