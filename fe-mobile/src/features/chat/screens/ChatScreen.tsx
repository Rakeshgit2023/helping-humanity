import { router, useFocusEffect } from 'expo-router';
import { ArrowLeft, Lock, ShieldCheck, Users } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  Text,
  type TextInputInstance,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { ActionButton } from '@/components/ui/ActionButton';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Screen } from '@/components/ui/Screen';
import { TypingDots } from '@/components/ui/TypingDots';
import { useVolunteerStore } from '@/features/volunteer/store/volunteerStore';
import { brand } from '@/theme';

import { ChatComposer } from '../components/ChatComposer';
import { MessageBubble } from '../components/MessageBubble';
import { useChat } from '../hooks/useChat';
import { usePresence } from '../hooks/usePresence';
import { useChatStore, useTypists } from '../store/chatStore';
import type { ChatItem, ChatReplyPreview } from '../types/chat.types';
import { chatLabel, dayLabel, sameDay, type ChatPeople } from '../utils/format';

/** Messages closer than this from the same person read as one block. */
const RUN_GAP_MS = 5 * 60 * 1000;

/** What the chat is about: drives the header avatar and the strip under it. */
export interface ChatContext {
  emoji: string;
  /** The request, in a few words. */
  label: string;
  accent: string;
  soft: string;
  /** e.g. "On the way". */
  status: string;
  /** Stage colour for the status (orange on the way, green arrived / completed). */
  statusColor?: string;
  /** How to address the other side (1:1): "your volunteer", "the requester", or a revealed name. */
  otherName: string;
  /** Show the verified tick next to the name (volunteers are ID-checked). */
  verified: boolean;
  /** Volunteer, help in progress: offer "Complete" right here. */
  canComplete: boolean;
}

interface Props {
  requestId: string;
  /** "Volunteer" / "Requester" (or a revealed full name), or "Team chat". */
  title: string;
  /** First letter for the header logo (names stay private while help is under way). */
  initial: string;
  /** Who's who, for the labels on messages, quotes and "typing…". */
  people: Omit<ChatPeople, 'myId'>;
  /** Team: who's in it. Empty for 1:1 (we show "Number hidden"). */
  subtitle: string;
  team: boolean;
  context?: ChatContext | null;
  /** The app already knows the request is over: close the chat now, without waiting for the server. */
  closed?: boolean;
}

function isSameRun(a: ChatItem, b: ChatItem) {
  return (
    sameDay(a.createdAt, b.createdAt) &&
    a.senderId === b.senderId &&
    Math.abs(Date.parse(a.createdAt) - Date.parse(b.createdAt)) <= RUN_GAP_MS
  );
}

export function ChatScreen({ requestId, title, initial, people, subtitle, team, context, closed: knownClosed }: Props) {
  const chat = useChat(requestId);
  const closed = chat.closed || !!knownClosed;
  // Stable while nothing changes, so memoised bubbles don't re-render on every keystroke elsewhere.
  const { myRole, requesterId, revealedIds } = people;
  const revealedKey = revealedIds.join(',');
  const labelOf = useCallback(
    (person: { senderId: string | null; senderFirstName: string | null; senderLastName?: string | null }) =>
      chatLabel(
        { myId: chat.myId, myRole, requesterId, revealedIds: revealedKey ? revealedKey.split(',') : [], team },
        person,
      ),
    [chat.myId, myRole, requesterId, revealedKey, team],
  );
  const typists = useTypists(requestId);
  const typingLabels = Object.entries(typists).map(([senderId, senderFirstName]) =>
    labelOf({ senderId, senderFirstName }),
  );
  const typing =
    typingLabels.length === 0
      ? ''
      : typingLabels.length === 1
        ? `${typingLabels[0]} is typing…`
        : `${typingLabels.length} people are typing…`;
  const onlineIds = usePresence(requestId);
  const online = onlineIds.length > 0;

  // Read before the focus effect below marks the chat read: how many were new on arrival,
  // and when we arrived (messages after that are not "new since last time").
  const [arrival] = useState(() => ({
    unread: useChatStore.getState().unread[requestId] ?? 0,
    at: Date.now(),
  }));

  // While this chat is on screen its messages are read: no banner, no badge.
  useFocusEffect(
    useCallback(() => {
      const { setOpenChat } = useChatStore.getState();
      setOpenChat(requestId);
      return () => {
        if (useChatStore.getState().openChatId === requestId) setOpenChat(null);
      };
    }, [requestId]),
  );
  const [replyTo, setReplyTo] = useState<ChatReplyPreview | null>(null);
  const [confirmDone, setConfirmDone] = useState(false);
  const completing = useVolunteerStore((s) => s.busy?.action === 'complete');
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(protected)/(tabs)/activity'));
  const finishJob = async () => {
    await useVolunteerStore.getState().complete();
    setConfirmDone(false);
    // Back to Activity either way: it shows "complete" — or, if it failed, why.
    goBack();
  };
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const listRef = useRef<FlatList<ChatItem>>(null);
  const inputRef = useRef<TextInputInstance>(null);

  const indexById = useMemo(() => new Map(chat.items.map((m, i) => [m.id, i])), [chat.items]);
  // Read through a ref so jumpTo stays stable and bubbles don't re-render on every new message.
  const indexRef = useRef(indexById);
  useEffect(() => {
    indexRef.current = indexById;
  }, [indexById]);

  const startReply = useCallback((m: ChatItem) => {
    setReplyTo({
      id: m.id,
      senderId: m.senderId,
      senderFirstName: m.senderFirstName,
      senderLastName: m.senderLastName,
      body: m.body,
      createdAt: m.createdAt,
    });
    inputRef.current?.focus();
  }, []);

  const jumpTo = useCallback(
    (messageId: string) => {
      const index = indexRef.current.get(messageId);
      if (index === undefined) return; // not loaded yet (older page)
      listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true });
      setHighlightId(null);
      // Next frame, so the same message can blink twice in a row.
      requestAnimationFrame(() => setHighlightId(messageId));
    },
    [],
  );

  const send = useCallback(
    (text: string) => {
      chat.send(text, replyTo);
      setReplyTo(null);
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    },
    [chat, replyTo],
  );

  // "N new messages" line goes above the oldest message that was unread when the chat opened.
  const firstUnreadId = useMemo(() => {
    if (arrival.unread <= 0) return null;
    let seen = 0;
    for (const m of chat.items) {
      if (m.senderId === chat.myId || Date.parse(m.createdAt) > arrival.at) continue;
      if (++seen === arrival.unread) return m.id;
    }
    return null;
  }, [arrival, chat.items, chat.myId]);

  const renderItem = useCallback(
    ({ item, index }: { item: ChatItem; index: number }) => {
      // Inverted list: the message above this one on screen is index + 1, below it index - 1.
      const older = chat.items[index + 1];
      const newer = chat.items[index - 1];
      const newDay = !older || !sameDay(older.createdAt, item.createdAt);
      const firstInRun = !older || !isSameRun(older, item);
      const lastInRun = !newer || !isSameRun(item, newer);
      const mine = !!chat.myId && item.senderId === chat.myId;

      return (
        <View>
          {item.id === firstUnreadId && (
            <View className="mb-1 mt-3 flex-row items-center gap-2 px-4">
              <View className="h-px flex-1 bg-clay/30" />
              <Text className="text-[11px] font-bold text-clay">
                {arrival.unread} new message{arrival.unread > 1 ? 's' : ''}
              </Text>
              <View className="h-px flex-1 bg-clay/30" />
            </View>
          )}
          {newDay && (
            <View className="my-3 items-center">
              <Text className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-ink-soft">
                {dayLabel(item.createdAt)}
              </Text>
            </View>
          )}
          <MessageBubble
            item={item}
            mine={mine}
            labelOf={labelOf}
            firstInRun={firstInRun}
            lastInRun={lastInRun}
            showSender={team && firstInRun && !mine}
            highlighted={highlightId === item.id}
            onReply={startReply}
            onQuotePress={jumpTo}
            onRetry={chat.retry}
          />
        </View>
      );
    },
    [chat.items, chat.myId, chat.retry, highlightId, startReply, jumpTo, firstUnreadId, arrival.unread, team, labelOf],
  );

  return (
    <Screen padded={false} backgroundClassName="bg-paper">
      {/* Header */}
      <View className="flex-row items-center gap-2 border-b border-line bg-white px-2 py-2">
        <Pressable
          onPress={goBack}
          hitSlop={8}
          accessibilityLabel="Back"
          className="h-10 w-10 items-center justify-center rounded-full active:bg-paper"
        >
          <ArrowLeft size={22} color={brand.ink} />
        </Pressable>
        <View
          className="h-10 w-10 items-center justify-center rounded-full"
          style={{ backgroundColor: context?.accent ?? brand.teal }}
        >
          {team ? (
            <Users size={18} color="#fff" />
          ) : (
            <Text className="text-base font-bold text-white">{initial}</Text>
          )}
          {online && (
            <View
              accessibilityLabel="Online"
              className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-leaf"
            />
          )}
        </View>
        <View className="flex-1">
          <View className="flex-row items-center gap-1">
            <Text className="shrink text-base font-bold text-ink" numberOfLines={1}>
              {title}
            </Text>
            {context?.verified && <ShieldCheck size={14} color={brand.leaf} />}
          </View>
          {typing ? (
            <Animated.View key="typing" entering={FadeIn.duration(150)}>
              <Text className="text-xs font-semibold text-leaf" numberOfLines={1} accessibilityLiveRegion="polite">
                {team ? typing : 'typing…'}
              </Text>
            </Animated.View>
          ) : team || subtitle ? (
            <Animated.View key="subtitle" entering={FadeIn.duration(150)}>
              <Text className="text-xs text-ink-soft" numberOfLines={1}>
                {online && <Text className="font-semibold text-leaf">{onlineIds.length} online · </Text>}
                {subtitle}
              </Text>
            </Animated.View>
          ) : online ? (
            <Animated.View key="online" entering={FadeIn.duration(150)} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View className="h-2 w-2 rounded-full bg-leaf" />
              <Text className="text-xs font-semibold text-leaf" numberOfLines={1}>
                Online
              </Text>
              <Text className="text-xs text-ink-soft" numberOfLines={1}>
                · Number hidden
              </Text>
            </Animated.View>
          ) : (
            <Animated.View key="private" entering={FadeIn.duration(150)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Lock size={11} color={brand.inkSoft} />
              <Text className="text-xs text-ink-soft" numberOfLines={1}>
                Number hidden
              </Text>
            </Animated.View>
          )}
        </View>
        {context?.canComplete && !closed && (
          <ActionButton
            pill
            size="sm"
            variant="success"
            label="Complete"
            loading={completing}
            onPress={() => setConfirmDone(true)}
          />
        )}
      </View>

      {/* What this chat is about */}
      {context && (
        <View
          className="flex-row items-center gap-2 border-b border-line px-4 py-2"
          style={{ backgroundColor: context.soft }}
        >
          <Text className="text-base">{context.emoji}</Text>
          <Text className="flex-1 text-xs font-semibold text-ink" numberOfLines={1}>
            {context.label}
          </Text>
          {!!context.status && (
            <View className="flex-row items-center gap-1.5">
              <View className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: context.statusColor ?? context.accent }} />
              <Text className="text-xs font-bold" style={{ color: context.statusColor ?? context.accent }}>
                {context.status}
              </Text>
            </View>
          )}
        </View>
      )}

      <KeyboardAvoidingView className="flex-1" behavior="padding" keyboardVerticalOffset={0}>
        {chat.loading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color={brand.teal} />
          </View>
        ) : chat.error && chat.items.length === 0 ? (
          <View className="flex-1 items-center justify-center px-8">
            <Text className="text-center text-sm text-ink-soft">{chat.error}</Text>
            <Pressable onPress={chat.reload} className="mt-3 rounded-full bg-teal px-4 py-2 active:opacity-80">
              <Text className="text-sm font-bold text-white">Try again</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={chat.items}
            inverted
            keyExtractor={(m) => m.localId ?? m.id}
            renderItem={renderItem}
            onEndReached={chat.loadOlder}
            onEndReachedThreshold={0.3}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            contentContainerStyle={{ paddingVertical: 10, flexGrow: 1 }}
            onScrollToIndexFailed={({ index, averageItemLength }) => {
              listRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: true });
              setTimeout(
                () => listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true }),
                250,
              );
            }}
            // Inverted list: the "header" sits at the bottom, under the newest message.
            ListHeaderComponent={
              typingLabels.length > 0 ? (
                <Animated.View
                  entering={FadeInDown.springify().damping(16)}
                  exiting={FadeOutDown.duration(140)}
                  style={{ alignSelf: 'flex-start', marginLeft: 12, marginTop: 10, marginBottom: 4 }}
                  accessibilityLabel={typing}
                >
                  {team && (
                    <Text className="mb-1 ml-1 text-[11px] font-semibold text-ink-soft">{typingLabels.join(', ')}</Text>
                  )}
                  <View
                    className="border border-line bg-white px-4 py-3"
                    style={{ borderRadius: 18, borderBottomLeftRadius: 5 }}
                  >
                    <TypingDots />
                  </View>
                </Animated.View>
              ) : undefined
            }
            ListFooterComponent={
              chat.loadingOlder ? <ActivityIndicator className="my-3" color={brand.inkSoft} /> : undefined
            }
            ListEmptyComponent={
              <View className="flex-1 items-center justify-center px-10">
                <Text className="text-3xl">👋</Text>
                <Text className="mt-2 text-center text-sm font-bold text-ink">
                  {team ? 'Your team chat is ready' : `You’re matched with ${context?.otherName ?? title}`}
                </Text>
                <Text className="mt-1 text-center text-xs text-ink-soft">
                  Send a message to coordinate.{' '}
                  {team ? 'Everyone helping on this request can read it.' : 'Only you two can read this chat.'}
                </Text>
              </View>
            }
          />
        )}

        <ChatComposer
          ref={inputRef}
          replyTo={replyTo}
          myId={chat.myId}
          labelOf={labelOf}
          closed={closed}
          onCancelReply={() => setReplyTo(null)}
          onSend={send}
          onTyping={chat.setTyping}
          placeholder={team ? 'Message the team…' : `Message ${context?.otherName ?? title}…`}
        />
      </KeyboardAvoidingView>

      <ConfirmDialog
        visible={confirmDone && !!context?.canComplete && !closed}
        title="Is the help done?"
        message="We’ll let them know and close this request."
        confirmLabel="Yes, it’s done"
        cancelLabel="Not yet"
        variant="success"
        busy={completing}
        onCancel={() => setConfirmDone(false)}
        onConfirm={finishJob}
      />
    </Screen>
  );
}
