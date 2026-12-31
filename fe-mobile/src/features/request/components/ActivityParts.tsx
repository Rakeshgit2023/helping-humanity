import type { LucideIcon } from 'lucide-react-native';
import { MapPin, ShieldCheck } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { brand } from '@/theme';

/** Thin segmented progress: one bar per step, filled up to `current`, in the stage's colour. */
export function StepBar({
  steps,
  current,
  done,
  color,
}: {
  steps: string[];
  current: number;
  done?: boolean;
  /** Colour of the current stage (e.g. orange "On the way", green "Arrived"). */
  color?: string;
}) {
  const fill = color ?? (done ? brand.leaf : brand.teal);
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={`Step ${current + 1} of ${steps.length}: ${steps[current]}`}>
      <View className="flex-row gap-1">
        {steps.map((s, i) => (
          <View key={s} className="h-1 flex-1 rounded-full" style={{ backgroundColor: i <= current ? fill : brand.line }} />
        ))}
      </View>
      <View className="mt-1.5 flex-row">
        {steps.map((s, i) => (
          <Text
            key={s}
            className="flex-1 text-[11px] font-semibold"
            style={{
              color: i === current ? fill : brand.inkSoft,
              textAlign: i === 0 ? 'left' : i === steps.length - 1 ? 'right' : 'center',
            }}
          >
            {s}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** Round initial avatar. */
export function Avatar({ name, color, size = 40 }: { name: string; color: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.4 }}>
        {(name.trim()[0] ?? '?').toUpperCase()}
      </Text>
    </View>
  );
}

/**
 * "Who is on the other side" row. With `stageColor` the whole card takes the stage's
 * colour (blue accepted, orange on the way, green arrived / done) and shows its icon.
 */
export function PersonRow({
  name,
  line,
  color,
  soft,
  verified,
  right,
  lineColor,
  stageColor,
  stageIcon: StageIcon,
  initial,
}: {
  name: string;
  line: string;
  color: string;
  soft: string;
  verified?: boolean;
  right?: React.ReactNode;
  /** Colour the line as a status (e.g. orange "On the way", green "Arrived"). */
  lineColor?: string;
  /** Tints the card, its border and the avatar with the stage colour. */
  stageColor?: string;
  stageIcon?: LucideIcon;
  /** Letter for the avatar (defaults to the name's first letter). */
  initial?: string;
}) {
  const tint = stageColor;
  return (
    <View
      className="flex-row items-center gap-3 rounded-2xl p-3"
      style={{
        backgroundColor: tint ? `${tint}14` : soft,
        borderWidth: tint ? 1 : 0,
        borderColor: tint ? `${tint}40` : 'transparent',
      }}
    >
      <Avatar name={initial ?? name} color={tint ?? color} />
      <View className="flex-1">
        <View className="flex-row items-center gap-1">
          <Text className="shrink text-[15px] font-bold tracking-wide text-ink" numberOfLines={1}>
            {name}
          </Text>
          {verified && <ShieldCheck size={14} color={brand.leaf} />}
        </View>
        <Text
          className={`mt-0.5 text-xs ${lineColor ? 'font-bold' : 'text-ink-soft'}`}
          style={lineColor ? { color: lineColor } : undefined}
          numberOfLines={2}
        >
          {line}
        </Text>
      </View>
      {right}
      {tint && StageIcon && (
        <View
          className="h-9 w-9 items-center justify-center rounded-full"
          style={{ backgroundColor: `${tint}22` }}
        >
          <StageIcon size={17} color={tint} strokeWidth={2.4} />
        </View>
      )}
    </View>
  );
}

/** Where the volunteer has to go. */
export function AddressBlock({ who, address, detail }: { who: string; address: string; detail?: string | null }) {
  return (
    <View className="flex-row items-start gap-3 rounded-xl border border-line p-3">
      <View className="h-10 w-10 items-center justify-center rounded-full bg-clay-soft">
        <MapPin size={18} color={brand.clay} />
      </View>
      <View className="flex-1">
        <Text className="text-[11px] text-ink-soft">Go to {who}</Text>
        <Text className="text-sm font-bold leading-5 text-ink">{address}</Text>
        {!!detail && <Text className="mt-0.5 text-xs text-ink-soft">{detail}</Text>}
      </View>
    </View>
  );
}

/** Quiet text button for secondary actions (cancel, view chat). */
export function TextLink({
  label,
  onPress,
  icon: Icon,
  color = brand.teal,
  disabled,
}: {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  color?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      hitSlop={6}
      className="h-11 flex-row items-center justify-center gap-1.5 self-center px-4 active:opacity-60"
      style={{ opacity: disabled ? 0.45 : 1 }}
    >
      {Icon && <Icon size={15} color={color} strokeWidth={2.4} />}
      <Text className="text-sm font-bold" style={{ color }}>
        {label}
      </Text>
    </Pressable>
  );
}
