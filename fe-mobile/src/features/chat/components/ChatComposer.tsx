import { Lock, SendHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, withSpring } from 'react-native-reanimated';

import { brand } from '@/theme';

import { MAX_MESSAGE_LENGTH } from '../services/chat.service';

/** Show the "characters left" counter only near the limit. */
const COUNTER_FROM = MAX_MESSAGE_LENGTH - 400;

interface ChatComposerProps {
  onSend: (text: string) => void;
  quickReplies: string[];
  /** Hide the quick replies (e.g. once the conversation is going). */
  showQuickReplies: boolean;
  /** Bottom padding: the safe-area inset when the keyboard is closed. */
  bottomInset: number;
  /** Called on every keystroke (true while there's text) and with false on send. */
  onTyping?: (active: boolean) => void;
}

export function ChatComposer({
  onSend,
  quickReplies,
  showQuickReplies,
  bottomInset,
  onTyping,
}: ChatComposerProps) {
  const [text, setText] = useState('');
  const canSend = text.trim().length > 0;

  const sendStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(canSend ? 1 : 0.88, { damping: 15, stiffness: 260 }) }],
  }));

  const submit = (value = text) => {
    const body = value.trim();
    if (!body) return;
    onSend(body);
    onTyping?.(false);
    if (value === text) setText('');
  };

  const left = MAX_MESSAGE_LENGTH - text.length;

  return (
    <View className="border-t bg-white" style={{ borderColor: brand.line, paddingBottom: bottomInset + 8 }}>
      {showQuickReplies && !text && quickReplies.length > 0 && (
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 8, paddingHorizontal: 12, paddingTop: 10 }}
          >
            {quickReplies.map((q) => (
              <Pressable
                key={q}
                onPress={() => submit(q)}
                accessibilityRole="button"
                accessibilityLabel={`Send: ${q}`}
                className="rounded-full border px-3.5 py-2 active:opacity-70"
                style={{ borderColor: `${brand.teal}33`, backgroundColor: brand.tealSoft }}
              >
                <Text className="text-xs font-semibold" style={{ color: brand.teal }}>
                  {q}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </Animated.View>
      )}

      <View className="flex-row items-end gap-2 px-3 pt-2">
        <View
          className="flex-1 flex-row items-end rounded-3xl border px-4"
          style={{ borderColor: brand.line, backgroundColor: brand.paper, minHeight: 46 }}
        >
          <TextInput
            value={text}
            onChangeText={(v) => {
              setText(v);
              onTyping?.(v.trim().length > 0);
            }}
            onBlur={() => onTyping?.(false)}
            placeholder="Type a message…"
            placeholderTextColor="#9A9181"
            multiline
            maxLength={MAX_MESSAGE_LENGTH}
            accessibilityLabel="Message"
            style={{
              flex: 1,
              color: brand.ink,
              fontSize: 15,
              lineHeight: 20,
              maxHeight: 120,
              paddingTop: 12,
              paddingBottom: 12,
              textAlignVertical: 'top',
            }}
          />
        </View>

        <Animated.View style={sendStyle}>
          <Pressable
            onPress={() => submit()}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Send message"
            accessibilityState={{ disabled: !canSend }}
            className="h-[46px] w-[46px] items-center justify-center rounded-full active:opacity-85"
            style={{ backgroundColor: canSend ? brand.teal : brand.line }}
          >
            <SendHorizontal size={20} color={canSend ? '#FFFFFF' : brand.inkSoft} strokeWidth={2.4} />
          </Pressable>
        </Animated.View>
      </View>

      {text.length > COUNTER_FROM && (
        <Text
          className="mt-1 px-5 text-right text-[11px] font-semibold"
          style={{ color: left < 100 ? brand.clay : brand.inkSoft }}
        >
          {left} characters left
        </Text>
      )}
    </View>
  );
}

/** Replaces the composer once the request is over. */
export function ChatClosedBar({ reason, bottomInset }: { reason: string; bottomInset: number }) {
  return (
    <View
      className="flex-row items-center gap-2.5 border-t bg-white px-4 pt-3"
      style={{ borderColor: brand.line, paddingBottom: bottomInset + 12 }}
    >
      <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: brand.paper }}>
        <Lock size={15} color={brand.inkSoft} />
      </View>
      <Text className="flex-1 text-xs font-semibold" style={{ color: brand.inkSoft }}>
        {reason}
      </Text>
    </View>
  );
}
