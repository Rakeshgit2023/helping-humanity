import { StyleSheet, Text, type ViewStyle } from 'react-native';
import Animated, { ZoomIn, ZoomOut } from 'react-native-reanimated';

import { brand } from '@/theme';

interface CountBadgeProps {
  count: number;
  /** Where it sits on its parent (absolute offsets). */
  style?: ViewStyle;
}

/**
 * Small red unread count. Pops in, and pops again on every new number, so a new
 * message is noticed even when the count was already showing. Hidden at 0.
 */
export function CountBadge({ count, style }: CountBadgeProps) {
  if (count <= 0) return null;
  return (
    <Animated.View
      // A new key per number remounts it, which replays the pop.
      key={count}
      entering={ZoomIn.springify().damping(11).stiffness(260)}
      exiting={ZoomOut.duration(120)}
      style={[styles.badge, style]}
      pointerEvents="none"
    >
      <Text style={styles.text}>{count > 99 ? '99+' : count}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    minWidth: 19,
    height: 19,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: brand.clay,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
});
