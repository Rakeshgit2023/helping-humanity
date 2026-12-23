import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { brand } from '@/theme';

function Dot({ delay }: { delay: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.set(
      withDelay(
        delay,
        withRepeat(
          withSequence(withTiming(-4, { duration: 280 }), withTiming(0, { duration: 280 })),
          -1,
        ),
      ),
    );
  }, [delay, y]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }],
    opacity: 0.45 + (-y.value / 4) * 0.55,
  }));
  return (
    <Animated.View
      style={[{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: brand.inkSoft }, style]}
    />
  );
}

/** "• • •" bubble at the bottom of the chat while someone else is typing. */
export function TypingBubble({ names, showName }: { names: string[]; showName: boolean }) {
  const label =
    names.length === 1
      ? `${names[0]} is typing`
      : names.length === 2
        ? `${names[0]} and ${names[1]} are typing`
        : `${names.length} people are typing`;

  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18)}
      exiting={FadeOut.duration(150)}
      accessibilityLiveRegion="polite"
      accessibilityLabel={label}
      style={{ paddingHorizontal: 12, marginTop: 10, alignItems: 'flex-start' }}
    >
      {showName && (
        <Text className="mb-1 ml-1 text-[11px] font-semibold" style={{ color: brand.inkSoft }}>
          {label}…
        </Text>
      )}
      <View
        style={{
          flexDirection: 'row',
          gap: 5,
          paddingHorizontal: 16,
          paddingVertical: 13,
          borderRadius: 20,
          borderBottomLeftRadius: 4,
          backgroundColor: '#FFFFFF',
          borderWidth: 1,
          borderColor: brand.line,
        }}
      >
        <Dot delay={0} />
        <Dot delay={140} />
        <Dot delay={280} />
      </View>
    </Animated.View>
  );
}
