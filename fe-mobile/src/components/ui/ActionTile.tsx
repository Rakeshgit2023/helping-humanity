import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeOutDown, ZoomIn } from 'react-native-reanimated';

import { brand } from '@/theme';

import { CountBadge } from './CountBadge';
import { TypingDots } from './TypingDots';

const TONES = {
  neutral: { bg: brand.tealSoft, fg: brand.teal },
  danger: { bg: '#FDECEC', fg: '#B81918' },
} as const;

interface ActionTileProps {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  tone?: keyof typeof TONES;
  disabled?: boolean;
  /** Small red count in the corner (e.g. unread messages). Pops on each new one. Hidden when 0. */
  badge?: number;
  /** Someone is typing in this chat: a little "…" bubble rises on the tile's top edge. */
  typing?: boolean;
}

/**
 * Icon above a short caption: secondary actions laid out in an even row
 * (Directions · Chat · Can't make it). The caption keeps the meaning clear, and
 * three of them still fit on the narrowest phones.
 */
export function ActionTile({
  label,
  icon: Icon,
  onPress,
  tone = 'neutral',
  disabled = false,
  badge = 0,
  typing = false,
}: ActionTileProps) {
  const t = TONES[tone];
  const a11y = [label, badge > 0 && `${badge} new`, typing && 'typing'].filter(Boolean).join(', ');
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.tile,
        { backgroundColor: t.bg, opacity: disabled ? 0.45 : pressed ? 0.7 : 1 },
      ]}
    >
      {typing && (
        <Animated.View
          entering={ZoomIn.springify().damping(13)}
          exiting={FadeOutDown.duration(140)}
          style={styles.typing}
          pointerEvents="none"
        >
          <TypingDots size={5} color={t.fg} />
        </Animated.View>
      )}
      <View>
        <Icon size={20} color={t.fg} strokeWidth={2.4} />
        <CountBadge count={badge} style={styles.badge} />
      </View>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
        style={[styles.label, { color: t.fg }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minHeight: 58,
    paddingHorizontal: 2,
    paddingVertical: 8,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  label: { fontSize: 12, fontWeight: '700' },
  badge: { top: -7, right: -12 },
  // Chat-bubble shape sitting on the tile's top edge.
  typing: {
    position: 'absolute',
    top: -12,
    alignSelf: 'center',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    borderBottomLeftRadius: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.line,
    shadowColor: '#0A1E3D',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
    zIndex: 2,
  },
});
