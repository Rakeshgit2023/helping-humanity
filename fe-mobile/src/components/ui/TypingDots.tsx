import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { brand } from '@/theme';

function Dot({ delay, size, color }: { delay: number; size: number; color: string }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(
      withDelay(
        delay,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 260 }),
            withTiming(0, { duration: 260 }),
            withTiming(0, { duration: 420 }),
          ),
          -1,
        ),
      ),
    );
    return () => cancelAnimation(t);
  }, [t, delay]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.get(), [0, 1], [0.35, 1]),
    transform: [{ translateY: interpolate(t.get(), [0, 1], [0, -size * 0.6]) }],
  }));

  return (
    <Animated.View
      style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]}
    />
  );
}

/** Three bouncing dots: "someone is typing". */
export function TypingDots({ size = 6, color = brand.inkSoft }: { size?: number; color?: string }) {
  return (
    <View style={[styles.row, { gap: size * 0.6, paddingTop: size * 0.6 }]} accessible={false}>
      {[0, 150, 300].map((d) => (
        <Dot key={d} delay={d} size={size} color={color} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
});
