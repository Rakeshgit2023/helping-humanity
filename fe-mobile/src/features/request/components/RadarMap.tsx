import { Check, Clock } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeInDown,
  FadeOutUp,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
  ZoomOut,
} from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import { brand } from '@/theme';

import type { RadarDot } from '../hooks/useSearchState';

/** A ring that grows from the pin and fades out. `delay` staggers the three rings. */
function PulseRing({ size, color, delay }: { size: number; color: string; delay: number }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      delay,
      withRepeat(withTiming(1, { duration: 2400, easing: Easing.out(Easing.ease) }), -1, false),
    );
    return () => cancelAnimation(progress);
  }, [delay, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.9 * (1 - progress.value),
    transform: [{ scale: 0.15 + 1.1 * progress.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: color,
          backgroundColor: 'rgba(11,59,120,0.05)',
        },
        style,
      ]}
    />
  );
}

/** Slowly rotating translucent wedge — the "radar beam". */
function Sweep({ size, color }: { size: number; color: string }) {
  const angle = useSharedValue(0);

  useEffect(() => {
    angle.value = withRepeat(withTiming(360, { duration: 2800, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(angle);
  }, [angle]);

  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', width: size, height: size, opacity: 0.2 }, style]}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d="M50 50 L50 0 A50 50 0 0 0 6.7 25 Z" fill={color} />
      </Svg>
    </Animated.View>
  );
}

function LiveBadge() {
  const opacity = useSharedValue(1);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(withTiming(0.2, { duration: 500 }), withTiming(1, { duration: 500 })),
      -1,
    );
    return () => cancelAnimation(opacity);
  }, [opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <View className="flex-row items-center gap-1.5 rounded-full bg-white px-2.5 py-1">
      <Animated.View
        style={[{ width: 6, height: 6, borderRadius: 3, backgroundColor: brand.clay }, style]}
      />
      <Text className="text-xs font-bold text-ink">LIVE</Text>
    </View>
  );
}

function MapBackdrop() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{ position: 'absolute' }}
    >
      <Rect x="0" y="0" width="100" height="100" fill="#E8EEE6" />
      <Rect x="6" y="8" width="22" height="16" rx="2" fill="#DCE6D6" />
      <Rect x="66" y="72" width="26" height="20" rx="2" fill="#D3E4CC" />
      <Rect x="62" y="6" width="30" height="14" rx="2" fill="#E1E6EC" />
      <Rect x="18" y="80" width="20" height="14" rx="2" fill="#E1E6EC" />
      <Path d="M0 38 L100 30" stroke="#FFFFFF" strokeWidth="5" fill="none" />
      <Path d="M0 76 L100 68" stroke="#FFFFFF" strokeWidth="3" fill="none" />
      <Path d="M44 0 L52 100" stroke="#FFFFFF" strokeWidth="5" fill="none" />
      <Path d="M16 0 L10 100" stroke="#FFFFFF" strokeWidth="2.5" fill="none" />
      <Path d="M84 0 L90 100" stroke="#FFFFFF" strokeWidth="2.5" fill="none" />
      <Path d="M0 58 Q 30 50 60 56 T 100 50" stroke="#F6E7B5" strokeWidth="2" fill="none" />
    </Svg>
  );
}

/**
 * A volunteer on the radar.
 * Found (not accepted) → coloured disc with their name's first letter + distance underneath.
 * Accepted → green disc with their initial, check badge, and "Name · Accepted" underneath.
 * Declined / cancelled → removed from `dots`, so it zooms out.
 */
/** Ring around a marker: pings once when the volunteer is alerted, pulses while accepted. */
function MarkerPing({
  size,
  color,
  loop,
  delay,
}: {
  size: number;
  color: string;
  loop: boolean;
  delay: number;
}) {
  const p = useSharedValue(0);

  useEffect(() => {
    const once = withTiming(1, { duration: 1100, easing: Easing.out(Easing.ease) });
    p.value = 0;
    p.value = withDelay(delay, loop ? withRepeat(once, -1, false) : once);
    return () => cancelAnimation(p);
  }, [delay, loop, p]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.7 * (1 - p.value),
    transform: [{ scale: 1 + 1.3 * p.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          top: 0,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

function VolunteerMarker({
  dot,
  compact,
  delay,
}: {
  dot: RadarDot;
  compact: boolean;
  /** Stagger so volunteers "appear" on the radar one by one as they're alerted. */
  delay: number;
}) {
  const size = compact ? 28 : 34;
  const color = dot.accepted ? brand.leaf : dot.accent;
  // Wide enough for the pill under the disc; the disc stays centred on the volunteer's position.
  const boxW = dot.accepted ? 110 : 64;

  return (
    <Animated.View
      entering={ZoomIn.delay(delay).springify().damping(13)}
      exiting={ZoomOut.duration(250)}
      accessibilityLabel={`${dot.label}, ${dot.distance} away${dot.accepted ? ', accepted' : ''}`}
      style={{
        position: 'absolute',
        left: `${dot.x}%`,
        top: `${dot.y}%`,
        width: boxW,
        marginLeft: -boxW / 2,
        marginTop: -size / 2,
        alignItems: 'center',
        zIndex: dot.accepted ? 2 : 1,
      }}
    >
      <MarkerPing
        key={dot.accepted ? 'accepted' : 'alerted'}
        size={size}
        color={color}
        loop={dot.accepted}
        delay={dot.accepted ? 0 : delay + 200}
      />
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          borderWidth: 2.5,
          borderColor: '#fff',
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#0A1E3D',
          shadowOpacity: 0.25,
          shadowRadius: 4,
          shadowOffset: { width: 0, height: 2 },
          elevation: 4,
        }}
      >
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: compact ? 12 : 15 }}>
          {dot.initial}
        </Text>
        {dot.accepted && (
          <View
            style={{
              position: 'absolute',
              top: -5,
              right: -6,
              width: 16,
              height: 16,
              borderRadius: 8,
              backgroundColor: '#fff',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View
              style={{
                width: 12,
                height: 12,
                borderRadius: 6,
                backgroundColor: brand.leaf,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Check size={8} color="#fff" strokeWidth={4} />
            </View>
          </View>
        )}
      </View>
      <View
        style={{
          marginTop: 3,
          paddingHorizontal: 6,
          paddingVertical: 1.5,
          borderRadius: 999,
          backgroundColor: dot.accepted ? brand.leaf : 'rgba(255,255,255,0.95)',
          shadowColor: '#0A1E3D',
          shadowOpacity: 0.12,
          shadowRadius: 2,
          shadowOffset: { width: 0, height: 1 },
          elevation: 2,
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            fontSize: compact ? 9 : 10,
            fontWeight: '700',
            color: dot.accepted ? '#fff' : brand.ink,
            fontVariant: ['tabular-nums'],
          }}
        >
          {dot.accepted ? `${dot.label} · Accepted` : dot.distance}
        </Text>
      </View>
    </Animated.View>
  );
}

const TOAST_MS = 4000;

/**
 * "Rohit accepted your request" — slides in on the map whenever a new volunteer accepts.
 * Volunteers who had already accepted when the map mounted don't re-trigger it.
 */
function AcceptedToast({
  accepted,
  compact,
}: {
  accepted: { id: string; name: string }[];
  compact: boolean;
}) {
  const seen = useRef<Set<string> | null>(null);
  const [toast, setToast] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    if (!seen.current) {
      seen.current = new Set(accepted.map((a) => a.id));
      return;
    }
    const known = seen.current;
    const fresh = accepted.filter((a) => !known.has(a.id));
    fresh.forEach((a) => known.add(a.id));
    const latest = fresh[fresh.length - 1];
    if (latest) setToast(latest);
  }, [accepted]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [toast]);

  if (!toast) return null;
  const first = toast.name.split(' ')[0] || toast.name;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: compact ? 42 : 48,
        left: 0,
        right: 0,
        alignItems: 'center',
        zIndex: 5,
      }}
    >
      <Animated.View
        key={toast.id}
        entering={FadeInDown.springify().damping(15)}
        exiting={FadeOutUp.duration(250)}
        accessibilityLiveRegion="polite"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingLeft: 4,
          paddingRight: 12,
          paddingVertical: 4,
          borderRadius: 999,
          backgroundColor: brand.leaf,
          shadowColor: '#0A1E3D',
          shadowOpacity: 0.25,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 3 },
          elevation: 6,
        }}
      >
        <View
          style={{
            width: 26,
            height: 26,
            borderRadius: 13,
            backgroundColor: '#fff',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: brand.leaf, fontWeight: '800', fontSize: 13 }}>
            {first[0]?.toUpperCase()}
          </Text>
        </View>
        <Text style={{ color: '#fff', fontWeight: '700', fontSize: compact ? 12 : 13 }}>
          {first} accepted your request
        </Text>
        <Check size={14} color="#fff" strokeWidth={3} />
      </Animated.View>
    </View>
  );
}

interface RadarMapProps {
  accent: string;
  emoji: string;
  /** mm:ss since the search started. */
  clock: string;
  /** Real volunteers, already positioned around the request pin. */
  dots: RadarDot[];
  height?: number;
  /** Big = full-screen version: larger rings and pin. */
  big?: boolean;
  /** Volunteers who accepted — a new one pops an "… accepted" alert on the map. */
  accepted?: { id: string; name: string }[];
}

export function RadarMap({
  accent,
  emoji,
  clock,
  dots,
  height = 210,
  big = false,
  accepted = [],
}: RadarMapProps) {
  const ring = big ? 300 : 220;
  const pin = big ? 52 : 44;

  return (
    <View style={{ height, backgroundColor: '#E8EEE6', overflow: 'hidden' }}>
      <MapBackdrop />

      {/* centred layer: beam + rings + pin all share the map's centre */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Sweep size={ring * 1.2} color={accent} />
        {[0, 800, 1600].map((d) => (
          <PulseRing key={d} size={ring} color={accent} delay={d} />
        ))}
        <View style={{ alignItems: 'center', marginTop: -(pin + 8) / 2 }}>
          <View
            style={{
              width: pin,
              height: pin,
              borderRadius: pin / 2,
              backgroundColor: '#fff',
              borderWidth: 3,
              borderColor: accent,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: big ? 24 : 20 }}>{emoji}</Text>
          </View>
          <View
            style={{
              width: 0,
              height: 0,
              borderLeftWidth: 6,
              borderRightWidth: 6,
              borderTopWidth: 8,
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              borderTopColor: accent,
              marginTop: -1,
            }}
          />
        </View>
      </View>

      {dots.map((d, i) => (
        <VolunteerMarker key={d.id} dot={d} compact={!big} delay={Math.min(i, 8) * 350} />
      ))}

      <AcceptedToast accepted={accepted} compact={!big} />

      <View style={{ position: 'absolute', top: 12, left: 12 }}>
        <LiveBadge />
      </View>
      <View
        className="flex-row items-center gap-1 rounded-full bg-white px-2.5 py-1"
        style={{ position: 'absolute', top: 12, right: 12 }}
      >
        <Clock size={12} color={brand.ink} />
        <Text className="text-xs font-bold text-ink" style={{ fontVariant: ['tabular-nums'] }}>
          {clock}
        </Text>
      </View>
    </View>
  );
}

/** Thin bar with a block sliding left → right forever. */
export function SearchProgressBar({ accent }: { accent: string }) {
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);

  useEffect(() => {
    if (!width) return;
    x.value = -width * 0.4;
    x.value = withRepeat(
      withTiming(width, { duration: 1300, easing: Easing.inOut(Easing.ease) }),
      -1,
      false,
    );
    return () => cancelAnimation(x);
  }, [width, x]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: 4, overflow: 'hidden', backgroundColor: 'rgba(11,59,120,0.1)' }}
    >
      <Animated.View style={[{ height: 4, width: '40%', backgroundColor: accent }, style]} />
    </View>
  );
}
