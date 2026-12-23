import { router } from 'expo-router';
import { ArrowDown, RefreshCw, WifiOff } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn, ZoomOut } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ROUTES } from '@/constants/routes';
import { useAuthStore } from '@/store/authStore';
import { useLocationStore } from '@/store/locationStore';
import { brand } from '@/theme';

import { ChatClosedBar, ChatComposer } from '../components/ChatComposer';
import { ChatEmptyState } from '../components/ChatEmptyState';
import { ChatHeader } from '../components/ChatHeader';
import { DaySeparator } from '../components/DaySeparator';
import { MessageBubble } from '../components/MessageBubble';
import { TypingBubble } from '../components/TypingBubble';
import { useChatContext } from '../hooks/useChatContext';
import { useChatRoom } from '../hooks/useChatRoom';
import { useKeyboardVisible } from '../hooks/useKeyboardVisible';
import { useTypingSignal } from '../hooks/useTypingSignal';
import { useChatStore } from '../store/chatStore';
import { buildChatRows, type ChatRow } from '../utils/chatRows';

const QUICK_REPLIES = {
  volunteer: [
    'On my way 🚶',
    'Reached the location 📍',
    'Can you share a landmark?',
    'Running 5 min late',
  ],
  requester: [
    'Thank you so much 🙏',
    'Where are you now?',
    'I’m at the location',
    'I’ll wait here',
  ],
} as const;

/** Scrolled this far up from the newest message → show the "jump to latest" button. */
const JUMP_AFTER_PX = 500;

export function ChatScreen({ requestId }: { requestId: string }) {
  const insets = useSafeAreaInsets();
  const myId = useAuthStore((s) => s.user?.id ?? null);
  const connected = useLocationStore((s) => s.socketConnected);
  const keyboardOpen = useKeyboardVisible();
  const ctx = useChatContext(requestId);
  const { room, send, retry, discard, loadOlder, reload } = useChatRoom(requestId);

  const listRef = useRef<FlatList<ChatRow>>(null);
  const [showJump, setShowJump] = useState(false);

  const closed = room.closed || !!ctx.endedReason;
  const signalTyping = useTypingSignal(requestId, !closed);
  // Select the room's map itself (stable reference), then derive the names.
  const typingMap = useChatStore((s) => s.typing[requestId]);
  const typingNames = useMemo(() => (typingMap ? Object.values(typingMap) : []), [typingMap]);
  const someoneTyping = typingNames.length > 0 && !closed;
  const typingLabel = !someoneTyping
    ? null
    : ctx.isGroup
      ? typingNames.length === 1
        ? `${typingNames[0]} is typing…`
        : `${typingNames.length} people typing…`
      : 'typing…';
  const closedReason = ctx.endedReason ?? 'This chat is closed. You can still read earlier messages.';
  const rows = useMemo(() => buildChatRows(room.messages, myId), [room.messages, myId]);

  const sentByMe = useMemo(
    () => room.messages.filter((m) => m.senderId === myId).length,
    [room.messages, myId],
  );

  const goBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(ROUTES.activity);
  }, []);

  const scrollToLatest = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, []);

  const handleSend = useCallback(
    (text: string) => {
      send(text);
      scrollToLatest();
    },
    [send, scrollToLatest],
  );

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const far = e.nativeEvent.contentOffset.y > JUMP_AFTER_PX;
    setShowJump((prev) => (prev === far ? prev : far));
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: ChatRow }) => {
      if (item.kind === 'day') return <DaySeparator label={item.label} />;
      return (
        <MessageBubble
          message={item.message}
          mine={item.mine}
          first={item.first}
          last={item.last}
          showSender={ctx.isGroup}
          // Live messages slide in; history just appears.
          animate={!!item.message.live}
          peerColor={ctx.cat.accent}
          onRetry={retry}
          onDiscard={discard}
        />
      );
    },
    // retry/discard are stable store calls bound to this request
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ctx.isGroup, ctx.cat.accent, requestId],
  );

  const empty = room.messages.length === 0;
  const bottomInset = keyboardOpen ? 0 : insets.bottom;

  let body: React.ReactNode;
  if (empty && (room.status === 'idle' || room.status === 'loading')) {
    body = (
      <View className="flex-1 items-center justify-center gap-3">
        <ActivityIndicator color={brand.teal} />
        <Text className="text-sm" style={{ color: brand.inkSoft }}>
          Loading messages…
        </Text>
      </View>
    );
  } else if (empty && room.status === 'error') {
    body = (
      <View className="flex-1 items-center justify-center px-8">
        <Text className="text-center text-base font-bold text-ink">Couldn’t load this chat</Text>
        <Text className="mt-1 text-center text-sm" style={{ color: brand.inkSoft }}>
          {room.error ?? 'Please check your connection.'}
        </Text>
        <Pressable
          onPress={reload}
          className="mt-4 flex-row items-center gap-2 rounded-full px-5 py-2.5 active:opacity-85"
          style={{ backgroundColor: brand.teal }}
        >
          <RefreshCw size={15} color="#fff" />
          <Text className="text-sm font-bold text-white">Try again</Text>
        </Pressable>
      </View>
    );
  } else if (empty) {
    body = closed ? (
      <View className="flex-1 items-center justify-center px-8">
        <Text className="text-center text-sm" style={{ color: brand.inkSoft }}>
          No messages were sent in this chat.
        </Text>
      </View>
    ) : (
      <View style={{ flex: 1 }}>
        <ChatEmptyState peerName={ctx.peerName} accent={ctx.cat.accent} soft={ctx.cat.soft} role={ctx.role} />
        {someoneTyping && (
          <View style={{ paddingBottom: 12 }}>
            <TypingBubble names={typingNames} showName={ctx.isGroup} />
          </View>
        )}
      </View>
    );
  } else {
    body = (
      <FlatList
        ref={listRef}
        data={rows}
        inverted
        keyExtractor={(r) => r.key}
        renderItem={renderItem}
        onEndReached={loadOlder}
        onEndReachedThreshold={0.4}
        onScroll={onScroll}
        scrollEventThrottle={64}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={{ paddingVertical: 12 }}
        // inverted: the header sits at the bottom, under the newest message
        ListHeaderComponent={
          someoneTyping ? <TypingBubble names={typingNames} showName={ctx.isGroup} /> : undefined
        }
        // inverted: the footer sits at the top, above the oldest message
        ListFooterComponent={
          room.loadingOlder ? (
            <View className="py-4">
              <ActivityIndicator color={brand.teal} />
            </View>
          ) : !room.hasMore ? (
            <Text className="px-8 py-4 text-center text-[11px]" style={{ color: brand.inkSoft }}>
              This is the start of your chat about request #{ctx.shortId}.
            </Text>
          ) : undefined
        }
      />
    );
  }

  return (
    // Root of the screen, so the keyboard offset is measured from the top of the window.
    // Android is edge-to-edge (the window no longer resizes), so "padding" on both platforms.
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <ChatHeader
          ctx={ctx}
          connected={connected}
          closed={closed}
          typingLabel={typingLabel}
          onBack={goBack}
        />

        <View style={{ flex: 1, backgroundColor: brand.paper }}>
          {!connected && !closed && (
            <Animated.View
              entering={FadeIn}
              exiting={FadeOut}
              className="flex-row items-center justify-center gap-1.5 py-1.5"
              style={{ backgroundColor: brand.marigoldSoft }}
            >
              <WifiOff size={12} color="#8a5c1e" />
              <Text className="text-[11px] font-semibold" style={{ color: '#8a5c1e' }}>
                Reconnecting… new messages may be delayed
              </Text>
            </Animated.View>
          )}

          {body}

          {showJump && !empty && (
            <Animated.View
              entering={ZoomIn.duration(160)}
              exiting={ZoomOut.duration(120)}
              style={{ position: 'absolute', right: 14, bottom: 14 }}
            >
              <Pressable
                onPress={scrollToLatest}
                accessibilityRole="button"
                accessibilityLabel="Jump to latest message"
                className="h-10 w-10 items-center justify-center rounded-full border bg-white"
                style={{
                  borderColor: brand.line,
                  shadowColor: '#000',
                  shadowOpacity: 0.12,
                  shadowRadius: 8,
                  shadowOffset: { width: 0, height: 3 },
                  elevation: 4,
                }}
              >
                <ArrowDown size={18} color={brand.ink} />
              </Pressable>
            </Animated.View>
          )}
        </View>

        {closed ? (
          <ChatClosedBar reason={closedReason} bottomInset={bottomInset} />
        ) : (
          <ChatComposer
            onSend={handleSend}
            quickReplies={[...QUICK_REPLIES[ctx.role]]}
            showQuickReplies={sentByMe < 2}
            bottomInset={bottomInset}
            onTyping={signalTyping}
          />
        )}
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}
