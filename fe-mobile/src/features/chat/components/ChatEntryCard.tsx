import { router } from 'expo-router';
import { ChevronRight, MessageCircle } from 'lucide-react-native';
import { useEffect, useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { chatRoute } from '@/constants/routes';
import { useAuthStore } from '@/store/authStore';
import { brand } from '@/theme';

import { useChatStore } from '../store/chatStore';
import { chatWithTitle, otherSenderNames, timeLabel } from '../utils/chatRows';

interface ChatEntryCardProps {
  requestId: string;
  /** "Chat with Anita". Leave out to name whoever has written in the chat. */
  title?: string;
  /** Used when there's no title and nobody else has written yet. */
  fallbackTitle?: string;
  /** Shown when there are no messages yet. */
  hint: string;
  accent: string;
  /** The request is over: open the chat read-only. */
  readOnly?: boolean;
}

/**
 * The way into a request chat from Activity: last message, unread count, one tap to open.
 * Loads the latest messages quietly so the preview is there before the chat is opened.
 */
export function ChatEntryCard({
  requestId,
  title: givenTitle,
  fallbackTitle = 'Open chat',
  hint,
  accent,
  readOnly,
}: ChatEntryCardProps) {
  const myId = useAuthStore((s) => s.user?.id);
  const room = useChatStore((s) => s.rooms[requestId]);
  const last = room?.messages[room.messages.length - 1];
  const unread = room?.unread ?? 0;
  const messages = room?.messages;
  const title = useMemo(
    () => givenTitle ?? chatWithTitle(otherSenderNames(messages ?? [], myId), fallbackTitle),
    [givenTitle, messages, myId, fallbackTitle],
  );

  useEffect(() => {
    const r = useChatStore.getState().rooms[requestId];
    if (!r || r.status === 'idle') void useChatStore.getState().loadLatest(requestId, { silent: true });
  }, [requestId]);

  const preview = last
    ? `${last.senderId === myId ? 'You: ' : ''}${last.body}`
    : readOnly
      ? 'No messages in this chat'
      : hint;

  return (
    <Pressable
      onPress={() => router.push(chatRoute(requestId))}
      accessibilityRole="button"
      accessibilityLabel={`${title}${unread ? `, ${unread} unread` : ''}`}
      className="flex-row items-center gap-3 rounded-2xl border bg-white p-3 active:opacity-90"
      style={{ borderColor: unread ? `${accent}55` : brand.line }}
    >
      <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: `${accent}1A` }}>
        <MessageCircle size={21} color={accent} strokeWidth={2.3} />
      </View>

      <View className="flex-1">
        <View className="flex-row items-center justify-between gap-2">
          <Text className="shrink text-sm font-extrabold text-ink" numberOfLines={1}>
            {title}
          </Text>
          {last && (
            <Text className="text-[11px]" style={{ color: unread ? accent : brand.inkSoft }}>
              {timeLabel(last.createdAt)}
            </Text>
          )}
        </View>
        <Text
          className="mt-0.5 text-xs"
          numberOfLines={1}
          style={{ color: unread ? brand.ink : brand.inkSoft, fontWeight: unread ? '700' : '400' }}
        >
          {preview}
        </Text>
      </View>

      {unread > 0 ? (
        <Animated.View
          entering={ZoomIn.springify()}
          className="min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5"
          style={{ backgroundColor: brand.clay }}
        >
          <Text className="text-[11px] font-extrabold text-white">{unread > 9 ? '9+' : unread}</Text>
        </Animated.View>
      ) : (
        <ChevronRight size={18} color={brand.inkSoft} />
      )}
    </Pressable>
  );
}
