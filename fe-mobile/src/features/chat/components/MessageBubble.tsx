import { AlertCircle, Check, Clock } from 'lucide-react-native';
import { memo } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { initialOf } from '@/features/request/hooks/useSearchState';
import { brand } from '@/theme';

import type { ChatMessage } from '../types/chat.types';
import { senderName, timeLabel } from '../utils/chatRows';

interface MessageBubbleProps {
  message: ChatMessage;
  mine: boolean;
  first: boolean;
  last: boolean;
  /** Group chat: show who sent incoming messages. */
  showSender: boolean;
  /** Arrived while the screen was open → slide in. Old history just appears. */
  animate: boolean;
  /** Colour of the other person's avatar (the request's category). */
  peerColor: string;
  onRetry: (clientId: string) => void;
  onDiscard: (clientId: string) => void;
}

const BIG = 20;
const SMALL = 6;
const TAIL = 4;

function MessageBubbleBase({
  message,
  mine,
  first,
  last,
  showSender,
  animate,
  peerColor,
  onRetry,
  onDiscard,
}: MessageBubbleProps) {
  const failed = message.delivery === 'failed';
  const sending = message.delivery === 'sending';

  const corners = mine
    ? {
        borderTopRightRadius: first ? BIG : SMALL,
        borderBottomRightRadius: last ? TAIL : SMALL,
      }
    : {
        borderTopLeftRadius: first ? BIG : SMALL,
        borderBottomLeftRadius: last ? TAIL : SMALL,
      };

  const askFailed = () => {
    if (!message.clientId) return;
    const clientId = message.clientId;
    Alert.alert('Message not sent', message.error ?? 'Check your connection and try again.', [
      { text: 'Delete', style: 'destructive', onPress: () => onDiscard(clientId) },
      { text: 'Cancel', style: 'cancel' },
      { text: 'Try again', onPress: () => onRetry(clientId) },
    ]);
  };

  const name = senderName(message);

  return (
    <Animated.View
      entering={animate ? FadeInDown.springify().damping(18).stiffness(220) : undefined}
      style={{
        flexDirection: 'row',
        justifyContent: mine ? 'flex-end' : 'flex-start',
        alignItems: 'flex-end',
        marginTop: first ? 10 : 2,
        paddingHorizontal: 12,
      }}
    >
      {/* Group chats: avatar next to the last bubble of each incoming group */}
      {!mine && showSender && (
        <View style={{ width: 30, marginRight: 6 }}>
          {last && (
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: peerColor,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>{initialOf(name)}</Text>
            </View>
          )}
        </View>
      )}

      <View style={{ maxWidth: '78%', alignItems: mine ? 'flex-end' : 'flex-start' }}>
        {!mine && showSender && first && (
          <Text className="mb-1 ml-1 text-xs font-bold" style={{ color: peerColor }}>
            {name}
          </Text>
        )}

        <Pressable
          onPress={failed ? askFailed : undefined}
          disabled={!failed}
          accessibilityRole={failed ? 'button' : undefined}
          accessibilityLabel={failed ? 'Message not sent. Tap for options' : undefined}
          style={[
            {
              paddingHorizontal: 14,
              paddingVertical: 9,
              borderRadius: BIG,
              ...corners,
            },
            mine
              ? { backgroundColor: failed ? brand.claySoft : brand.teal, opacity: sending ? 0.75 : 1 }
              : { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: brand.line },
          ]}
        >
          <Text
            selectable
            style={{
              color: mine && !failed ? '#FFFFFF' : brand.ink,
              fontSize: 15,
              lineHeight: 21,
            }}
          >
            {message.body}
          </Text>
        </Pressable>

        {last && (
          <View className="mt-1 flex-row items-center gap-1 px-1">
            {failed ? (
              <Pressable onPress={askFailed} hitSlop={8} className="flex-row items-center gap-1">
                <AlertCircle size={12} color={brand.clay} />
                <Text className="text-xs font-semibold" style={{ color: brand.clay }}>
                  Not sent · Tap to retry
                </Text>
              </Pressable>
            ) : (
              <>
                <Text className="text-[11px]" style={{ color: brand.inkSoft }}>
                  {sending ? 'Sending…' : timeLabel(message.createdAt)}
                </Text>
                {mine &&
                  (sending ? (
                    <Clock size={11} color={brand.inkSoft} />
                  ) : (
                    <Check size={12} color={brand.leaf} strokeWidth={3} />
                  ))}
              </>
            )}
          </View>
        )}
      </View>
    </Animated.View>
  );
}

export const MessageBubble = memo(MessageBubbleBase);
