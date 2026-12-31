import { AlertCircle, Check, Clock, Reply } from 'lucide-react-native';
import { memo, useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { brand } from '@/theme';

import type { ChatItem } from '../types/chat.types';
import { initialOf, nameColor, timeOf } from '../utils/format';

/** How far (pt) the bubble has to travel before letting go starts a reply. */
const TRIGGER = 56;
const MAX_DRAG = 84;

interface Props {
  item: ChatItem;
  mine: boolean;
  /** "Volunteer", "Requester", "You", or a revealed name: names stay private during the job. */
  labelOf: (person: { senderId: string | null; senderFirstName: string | null; senderLastName?: string | null }) => string;
  /** First message of a run from this sender: a little extra space above. */
  firstInRun: boolean;
  /** Last message of a run: gets the bubble tail and the time / "Sent" line. */
  lastInRun: boolean;
  /** Show the sender's name on top (team chats, first of a run). */
  showSender: boolean;
  highlighted: boolean;
  onReply: (item: ChatItem) => void;
  onQuotePress: (messageId: string) => void;
  onRetry: (localId: string) => void;
}

function MessageBubbleBase({
  item,
  mine,
  labelOf,
  firstInRun,
  lastInRun,
  showSender,
  highlighted,
  onReply,
  onQuotePress,
  onRetry,
}: Props) {
  const dragX = useSharedValue(0);
  const armed = useSharedValue(false);
  const flash = useSharedValue(0);
  const canReply = item.status === 'sent';

  // Swipe right → reply, like WhatsApp. Vertical moves fail fast so the list still scrolls.
  const pan = usePanGesture({
    enabled: canReply,
    activeOffsetX: 14,
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      'worklet';
      // A little resistance, so it feels like pulling.
      const x = Math.min(MAX_DRAG, Math.max(0, e.translationX * 0.62));
      dragX.value = x;
      armed.value = x >= TRIGGER;
    },
    onDeactivate: () => {
      'worklet';
      if (armed.value) scheduleOnRN(onReply, item);
    },
    onFinalize: () => {
      'worklet';
      armed.value = false;
      dragX.value = withSpring(0, { damping: 20, stiffness: 260 });
    },
  });

  // Tapping a quote jumps here: blink the bubble so the eye finds it.
  useEffect(() => {
    if (!highlighted) return;
    flash.value = withSequence(
      withTiming(1, { duration: 180 }),
      withTiming(1, { duration: 700 }),
      withTiming(0, { duration: 500 }),
    );
  }, [highlighted, flash]);

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: dragX.value }] }));
  const iconStyle = useAnimatedStyle(() => ({
    opacity: interpolate(dragX.value, [10, TRIGGER], [0, 1], Extrapolation.CLAMP),
    transform: [
      {
        scale: armed.value ? 1.15 : interpolate(dragX.value, [10, TRIGGER], [0.5, 1], Extrapolation.CLAMP),
      },
    ],
  }));
  const flashStyle = useAnimatedStyle(() => ({
    backgroundColor: `rgba(232, 185, 35, ${flash.value * 0.22})`,
  }));

  const fg = mine ? '#FFFFFF' : brand.ink;
  const soft = mine ? 'rgba(255,255,255,0.72)' : brand.inkSoft;
  const quote = item.replyTo;

  return (
    <Animated.View style={[{ marginTop: firstInRun ? 10 : 3 }, flashStyle]}>
      {/* Reply icon waiting behind the bubble */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            left: 6,
            top: 0,
            bottom: 0,
            justifyContent: 'center',
          },
          iconStyle,
        ]}
      >
        <View
          style={{
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: brand.tealSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Reply size={16} color={brand.teal} strokeWidth={2.5} />
        </View>
      </Animated.View>

      <GestureDetector gesture={pan} touchAction="pan-y">
        <Animated.View
          style={[{ paddingHorizontal: 12, alignItems: mine ? 'flex-end' : 'flex-start' }, rowStyle]}
        >
          <Pressable
            onLongPress={canReply ? () => onReply(item) : undefined}
            onPress={item.status === 'failed' && item.localId ? () => onRetry(item.localId!) : undefined}
            delayLongPress={300}
            accessibilityHint={canReply ? 'Swipe right or long press to reply' : undefined}
            style={{
              maxWidth: '80%',
              paddingHorizontal: 13,
              paddingVertical: 8,
              borderRadius: 18,
              ...(lastInRun && (mine ? { borderBottomRightRadius: 5 } : { borderBottomLeftRadius: 5 })),
              backgroundColor: mine ? brand.teal : '#FFFFFF',
              borderWidth: mine ? 0 : 1,
              borderColor: brand.line,
              opacity: item.status === 'sending' ? 0.75 : 1,
            }}
          >
            {!mine && showSender && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                <View
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 9,
                    backgroundColor: nameColor(item.senderId),
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '800' }}>
                    {initialOf(item.senderFirstName)}
                  </Text>
                </View>
                <Text
                  numberOfLines={1}
                  style={{ color: nameColor(item.senderId), fontSize: 13, fontWeight: '700', flexShrink: 1 }}
                >
                  {labelOf(item)}
                </Text>
              </View>
            )}

            {quote && (
              <Pressable
                onPress={() => onQuotePress(quote.id)}
                style={{
                  flexDirection: 'row',
                  borderRadius: 10,
                  overflow: 'hidden',
                  marginBottom: 5,
                  marginTop: 2,
                  backgroundColor: mine ? 'rgba(255,255,255,0.14)' : brand.paper,
                }}
              >
                <View style={{ width: 4, backgroundColor: mine ? '#FFFFFF' : nameColor(quote.senderId) }} />
                <View style={{ paddingHorizontal: 8, paddingVertical: 5, flexShrink: 1 }}>
                  <Text
                    numberOfLines={1}
                    style={{
                      color: mine ? '#FFFFFF' : nameColor(quote.senderId),
                      fontSize: 12,
                      fontWeight: '700',
                    }}
                  >
                    {labelOf(quote)}
                  </Text>
                  <Text numberOfLines={2} style={{ color: soft, fontSize: 13, lineHeight: 17 }}>
                    {quote.body}
                  </Text>
                </View>
              </Pressable>
            )}
            {!quote && item.replyToMessageId && (
              <Text style={{ color: soft, fontSize: 12, fontStyle: 'italic', marginBottom: 3 }}>
                Original message unavailable
              </Text>
            )}

            <Text style={{ color: fg, fontSize: 15.5, lineHeight: 21 }}>{item.body}</Text>
          </Pressable>

          {/* Time + delivery under the last bubble of a run (or any that failed). */}
          {item.status === 'failed' ? (
            <Pressable
              onPress={item.localId ? () => onRetry(item.localId!) : undefined}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Message not sent. Tap to retry"
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, marginHorizontal: 4 }}
            >
              <AlertCircle size={12} color={brand.clay} />
              <Text style={{ color: brand.clay, fontSize: 11, fontWeight: '700' }}>Not sent · tap to retry</Text>
            </Pressable>
          ) : (
            lastInRun && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3, marginHorizontal: 4 }}>
                <Text style={{ color: brand.inkSoft, fontSize: 11 }}>
                  {timeOf(item.createdAt)}
                  {mine ? (item.status === 'sending' ? ' · Sending' : ' · Sent') : ''}
                </Text>
                {mine &&
                  (item.status === 'sending' ? (
                    <Clock size={11} color={brand.inkSoft} />
                  ) : (
                    <Check size={12} color={brand.leaf} strokeWidth={2.6} />
                  ))}
              </View>
            )
          )}
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

export const MessageBubble = memo(MessageBubbleBase);
