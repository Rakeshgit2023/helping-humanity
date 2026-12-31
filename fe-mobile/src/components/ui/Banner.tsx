import { CircleAlert, Info, TriangleAlert, X, type LucideIcon } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { brand } from '@/theme';

const TONES: Record<'error' | 'info' | 'warn', { bg: string; fg: string; icon: LucideIcon }> = {
  error: { bg: brand.claySoft, fg: '#B81918', icon: CircleAlert },
  info: { bg: brand.tealSoft, fg: brand.teal, icon: Info },
  warn: { bg: brand.marigoldSoft, fg: '#8a5c1e', icon: TriangleAlert },
};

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
  const { bg, fg, icon: Icon } = TONES[tone];
  return (
    <View
      className="flex-row items-center gap-2.5 rounded-2xl px-3.5 py-3"
      style={{ backgroundColor: bg }}
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
    >
      <Icon size={18} color={fg} />
      <Text className="flex-1 text-[13px] font-semibold leading-[18px]" style={{ color: fg }}>
        {text}
      </Text>
      {action && (
        <Pressable onPress={action.onPress} hitSlop={8}>
          <Text className="text-[13px] font-bold underline" style={{ color: fg }}>
            {action.label}
          </Text>
        </Pressable>
      )}
      {onDismiss && (
        <Pressable onPress={onDismiss} hitSlop={12} accessibilityRole="button" accessibilityLabel="Dismiss">
          <X size={16} color={fg} />
        </Pressable>
      )}
    </View>
  );
}
