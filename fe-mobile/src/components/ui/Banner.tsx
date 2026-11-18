import { X } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { brand } from '@/theme';

const TONES = {
  error: { bg: brand.claySoft, fg: brand.clay },
  info: { bg: brand.tealSoft, fg: brand.teal },
  warn: { bg: brand.marigoldSoft, fg: '#8a5c1e' },
} as const;

/** Inline message strip, optionally dismissible. */
export function Banner({
  tone,
  text,
  onDismiss,
  action,
}: {
  tone: keyof typeof TONES;
  text: string;
  onDismiss?: () => void;
  action?: { label: string; onPress: () => void };
}) {
  const { bg, fg } = TONES[tone];
  return (
    <View className="flex-row items-center gap-2 rounded-xl px-3 py-2.5" style={{ backgroundColor: bg }}>
      <Text className="flex-1 text-xs font-semibold" style={{ color: fg }}>
        {text}
      </Text>
      {action && (
        <Pressable onPress={action.onPress} hitSlop={8}>
          <Text className="text-xs font-bold underline" style={{ color: fg }}>
            {action.label}
          </Text>
        </Pressable>
      )}
      {onDismiss && (
        <Pressable onPress={onDismiss} hitSlop={10} accessibilityLabel="Dismiss">
          <X size={14} color={fg} />
        </Pressable>
      )}
    </View>
  );
}
