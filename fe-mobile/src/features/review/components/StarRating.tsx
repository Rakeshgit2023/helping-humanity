import { Star } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';

import { brand } from '@/theme';

const GOLD = '#F5A623';

interface StarRatingProps {
  value: number;
  /** Leave out for a read-only rating. */
  onChange?: (value: number) => void;
  size?: number;
  gap?: number;
}

/** 1–5 stars. Tappable when `onChange` is given (each star pops when picked). */
export function StarRating({ value, onChange, size = 18, gap = 2 }: StarRatingProps) {
  return (
    <View
      className="flex-row items-center"
      style={{ gap }}
      accessibilityRole={onChange ? 'adjustable' : 'text'}
      accessibilityLabel={`${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <StarButton key={n} index={n} filled={n <= value} size={size} onPress={onChange} />
      ))}
    </View>
  );
}

function StarButton({
  index,
  filled,
  size,
  onPress,
}: {
  index: number;
  filled: boolean;
  size: number;
  onPress?: (value: number) => void;
}) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const star = (
    <Animated.View style={style}>
      <Star
        size={size}
        color={filled ? GOLD : brand.line}
        fill={filled ? GOLD : 'transparent'}
        strokeWidth={filled ? 1.5 : 2}
      />
    </Animated.View>
  );

  if (!onPress) return star;

  return (
    <Pressable
      hitSlop={6}
      accessibilityLabel={`${index} star${index === 1 ? '' : 's'}`}
      onPress={() => {
        scale.set(withSequence(withSpring(1.35, { damping: 8 }), withSpring(1, { damping: 10 })));
        onPress(index);
      }}
    >
      {star}
    </Pressable>
  );
}

/** "★ 4.8 (12)" — compact average for cards. */
export function RatingBadge({
  avg,
  count,
  size = 14,
}: {
  avg: number;
  count?: number;
  size?: number;
}) {
  return (
    <View className="flex-row items-center gap-1">
      <Star size={size} color={GOLD} fill={GOLD} />
      <Text className="font-extrabold text-ink" style={{ fontSize: size + 1 }}>
        {avg > 0 ? avg.toFixed(1) : '—'}
      </Text>
      {count != null && (
        <Text className="text-ink-soft" style={{ fontSize: size - 1 }}>
          ({count})
        </Text>
      )}
    </View>
  );
}
