import { Lock, SendHorizontal, X } from 'lucide-react-native';
import { forwardRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, type TextInputInstance, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutDown, LinearTransition } from 'react-native-reanimated';

import { useAuthStore } from '@/store/authStore';
import { brand } from '@/theme';

import type { ChatReplyPreview } from '../types/chat.types';
import { nameColor } from '../utils/format';

interface Props {
  replyTo: ChatReplyPreview | null;
  myId: string | null;
  /** Same naming rule as the bubbles (names stay private during the job). */
  labelOf: (person: { senderId: string | null; senderFirstName: string | null; senderLastName?: string | null }) => string;
  closed: boolean;
  onCancelReply: () => void;
  onSend: (text: string) => void;
  /** true while there's text in the box (drives "is typing…" for the others). */
  onTyping?: (active: boolean) => void;
  /** e.g. "Message Asha…". */
  placeholder?: string;
}

/** One-tap answers for the things people say most, per side of the request. */
const QUICK_REPLIES = {
  requester: ['Where are you now?', "I'm waiting here", 'Thank you 🙏'],
  volunteer: ['On my way', 'Reached, where are you?', 'Running 5 min late'],
} as const;

/** Text box + send button, with the "replying to" strip above it. */
export const ChatComposer = forwardRef<TextInputInstance, Props>(function ChatComposer(
  { replyTo, myId, labelOf, closed, onCancelReply, onSend, onTyping, placeholder = 'Message…' },
  inputRef,
) {
  const [text, setText] = useState('');
  const canSend = text.trim().length > 0;
  const isVolunteer = useAuthStore((s) => s.user?.role === 'volunteer');

  if (closed) {
    return (
      <View className="flex-row items-center justify-center gap-2 border-t border-line bg-white px-4 py-4">
        <Lock size={14} color={brand.inkSoft} />
        <Text className="text-xs font-semibold text-ink-soft">This chat is closed</Text>
      </View>
    );
  }

  const submit = () => {
    if (!canSend) return;
    onSend(text);
    setText('');
  };

  const change = (next: string) => {
    setText(next);
    onTyping?.(next.trim().length > 0);
  };

  return (
    // Plain style on the Reanimated views here: NativeWind's className doesn't reliably reach them.
    <Animated.View layout={LinearTransition.duration(180)} style={styles.bar}>
      {/* Quick replies: only while the box is empty, so they never get in the way of typing. */}
      {!canSend && !replyTo && (
        <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(100)}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 8, paddingHorizontal: 4, paddingBottom: 8 }}
          >
            {QUICK_REPLIES[isVolunteer ? 'volunteer' : 'requester'].map((q) => (
              <Pressable
                key={q}
                onPress={() => onSend(q)}
                accessibilityRole="button"
                accessibilityLabel={`Send: ${q}`}
                className="h-9 justify-center rounded-full bg-teal-soft px-3.5 active:opacity-70"
              >
                <Text className="text-xs font-bold text-teal">{q}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </Animated.View>
      )}

      {replyTo && (
        <Animated.View
          entering={FadeInDown.duration(160)}
          exiting={FadeOutDown.duration(120)}
          style={styles.replyStrip}
        >
          <View style={{ width: 4, backgroundColor: nameColor(replyTo.senderId) }} />
          <View className="flex-1 px-2.5 py-1.5">
            <Text className="text-xs font-bold" style={{ color: nameColor(replyTo.senderId) }} numberOfLines={1}>
              {replyTo.senderId === myId ? 'Replying to yourself' : `Replying to ${labelOf(replyTo)}`}
            </Text>
            <Text className="text-xs text-ink-soft" numberOfLines={1}>
              {replyTo.body}
            </Text>
          </View>
          <Pressable
            onPress={onCancelReply}
            hitSlop={10}
            accessibilityLabel="Cancel reply"
            className="items-center justify-center px-3"
          >
            <X size={16} color={brand.inkSoft} />
          </Pressable>
        </Animated.View>
      )}

      <View className="flex-row items-end gap-2">
        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={change}
          placeholder={placeholder}
          placeholderTextColor="#9A9181"
          multiline
          maxLength={4000}
          className="flex-1 rounded-3xl border border-line bg-paper px-4 text-ink"
          style={{ fontSize: 16, minHeight: 44, maxHeight: 120, paddingTop: 11, paddingBottom: 11 }}
        />
        <Pressable
          onPress={submit}
          disabled={!canSend}
          accessibilityLabel="Send message"
          className="h-11 w-11 items-center justify-center rounded-full active:opacity-80"
          style={{ backgroundColor: brand.teal, opacity: canSend ? 1 : 0.4 }}
        >
          <SendHorizontal size={19} color="#fff" strokeWidth={2.4} />
        </Pressable>
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: 1,
    borderTopColor: brand.line,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 8,
  },
  replyStrip: {
    marginHorizontal: 4,
    marginBottom: 8,
    flexDirection: 'row',
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: brand.paper,
  },
});
