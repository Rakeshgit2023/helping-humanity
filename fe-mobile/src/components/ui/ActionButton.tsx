import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { brand } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const VARIANTS = {
  /** Solid: the one thing to do next. */
  primary: { bg: brand.teal, fg: '#FFFFFF', border: brand.teal, raised: true },
  success: { bg: brand.leaf, fg: '#FFFFFF', border: brand.leaf, raised: true },
  danger: { bg: brand.clay, fg: '#FFFFFF', border: brand.clay, raised: true },
  /** Tinted: useful, but not the main step. */
  primarySoft: { bg: brand.tealSoft, fg: brand.teal, border: brand.tealSoft, raised: false },
  successSoft: { bg: brand.leafSoft, fg: brand.leaf, border: brand.leafSoft, raised: false },
  // Darker than brand.clay so the label stays readable on the pink tint.
  dangerSoft: { bg: '#FDEEED', fg: '#B81918', border: '#F8D3D1', raised: false },
  outline: { bg: '#FFFFFF', fg: brand.ink, border: brand.line, raised: false },
  ghost: { bg: 'transparent', fg: brand.inkSoft, border: 'transparent', raised: false },
} as const;

interface ActionButtonProps {
  label: string;
  onPress: () => void;
  variant?: keyof typeof VARIANTS;
  size?: 'md' | 'lg';
  icon?: LucideIcon;
  loading?: boolean;
  /** Shown next to the spinner, e.g. "Accepting…". */
  loadingLabel?: string;
  disabled?: boolean;
  /** Share of the width when placed in a row. Leave out to fill a column. */
  flex?: number;
}

/** Accept / Start / Complete / Cancel: the app's main action buttons. */
export function ActionButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading = false,
  loadingLabel,
  disabled = false,
  flex,
}: ActionButtonProps) {
  const v = VARIANTS[variant];
  const locked = disabled || loading;
  const faded = disabled && !loading;
  const large = size === 'lg';

  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const springTo = (value: number) => {
    scale.set(withSpring(value, { damping: 18, stiffness: 320 }));
  };

  const text = loading ? loadingLabel : label;

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={() => springTo(0.97)}
      onPressOut={() => springTo(1)}
      disabled={locked}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: locked, busy: loading }}
      style={[
        styles.base,
        {
          flex,
          minHeight: large ? 56 : 48,
          backgroundColor: v.bg,
          borderColor: v.border,
          opacity: faded ? 0.45 : 1,
        },
        v.raised && !faded && [styles.raised, { shadowColor: v.bg }],
        pressStyle,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={v.fg} />
      ) : (
        Icon && <Icon size={large ? 20 : 18} color={v.fg} strokeWidth={2.4} />
      )}
      {!!text && (
        <Text numberOfLines={1} style={[styles.label, { color: v.fg, fontSize: large ? 17 : 15 }]}>
          {text}
        </Text>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  raised: {
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  label: { fontWeight: '700', flexShrink: 1 },
});
