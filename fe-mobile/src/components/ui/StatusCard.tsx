import { Check } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { brand } from '@/theme';

interface StatusCardProps {
  /** Step names, left to right, e.g. Accepted · Confirmed · Helping · Done. */
  steps: string[];
  /** How many steps are finished. The next one is "current". */
  done: number;
  /** The current step is happening right now (pulses), not just next. */
  live?: boolean;
  /** Where things stand, in a few words. */
  title: string;
  /** What happens next / what to do. */
  subtitle?: string;
  accent?: string;
}

/**
 * "Where am I, and what happens next?" at the top of a request: a step tracker plus a
 * plain-language line. People should never have to guess the state of their request.
 */
export function StatusCard({ steps, done, live = false, title, subtitle, accent = brand.teal }: StatusCardProps) {
  return (
    <View style={styles.card} accessibilityRole="summary">
      <View
        style={styles.steps}
        accessibilityLabel={`Step ${Math.min(done + 1, steps.length)} of ${steps.length}: ${
          steps[Math.min(done, steps.length - 1)]
        }`}
      >
        {steps.map((label, i) => {
          const state = i < done ? 'done' : i === done ? 'current' : 'todo';
          return (
            <View key={label} style={styles.step}>
              <View style={styles.dotRow}>
                {/* line to the left (none for the first step) */}
                <View style={[styles.line, i === 0 && styles.hidden, { backgroundColor: i <= done ? accent : brand.line }]} />
                <Dot state={state} live={live && state === 'current'} accent={accent} />
                <View
                  style={[
                    styles.line,
                    i === steps.length - 1 && styles.hidden,
                    { backgroundColor: i < done ? accent : brand.line },
                  ]}
                />
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  { color: state === 'todo' ? brand.inkSoft : brand.ink },
                  state === 'current' && { fontWeight: '800', color: accent },
                ]}
              >
                {label}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={styles.copy}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
    </View>
  );
}

function Dot({ state, live, accent }: { state: 'done' | 'current' | 'todo'; live: boolean; accent: string }) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (!live) return;
    pulse.set(withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), -1));
    return () => cancelAnimation(pulse);
  }, [live, pulse]);
  const ring = useAnimatedStyle(() => ({
    opacity: 0.45 * (1 - pulse.get()),
    transform: [{ scale: 1 + pulse.get() * 1.1 }],
  }));

  if (state === 'done') {
    return (
      <View style={[styles.dot, { backgroundColor: accent, borderColor: accent }]}>
        <Check size={12} color="#fff" strokeWidth={3.5} />
      </View>
    );
  }
  if (state === 'current') {
    return (
      <View style={[styles.dot, { borderColor: accent, backgroundColor: '#fff' }]}>
        {live && <Animated.View style={[styles.ring, { backgroundColor: accent }, ring]} />}
        <View style={[styles.core, { backgroundColor: accent }]} />
      </View>
    );
  }
  return <View style={[styles.dot, { borderColor: brand.line, backgroundColor: '#fff' }]} />;
}

const DOT = 22;

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: brand.line,
  },
  steps: { flexDirection: 'row' },
  step: { flex: 1, alignItems: 'center', gap: 6 },
  dotRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  line: { flex: 1, height: 2.5, borderRadius: 2 },
  hidden: { opacity: 0 },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: { position: 'absolute', width: DOT, height: DOT, borderRadius: DOT / 2 },
  core: { width: 9, height: 9, borderRadius: 5 },
  label: { fontSize: 11, fontWeight: '600', paddingHorizontal: 2 },
  copy: { gap: 3 },
  title: { fontSize: 17, fontWeight: '800', color: brand.ink },
  subtitle: { fontSize: 13, lineHeight: 19, color: brand.inkSoft },
});
