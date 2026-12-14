import { router } from 'expo-router';
import { ChevronRight, Power, RefreshCw } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Banner } from '@/components/ui/Banner';
import { Screen } from '@/components/ui/Screen';
import type { HelpCategory } from '@/constants/categories';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { ImpactCard } from '@/features/home/components/ImpactCard';
import { useHome } from '@/features/home/hooks/useHome';
import { useLocationStore } from '@/store/locationStore';
import { brand } from '@/theme';
import { timeAgo } from '@/utils/formatters';

import { AvailabilityToggle } from '../components/AvailabilityToggle';
import { IncomingRequestCard } from '../components/IncomingRequestCard';
import { NearbyRequestRow } from '../components/NearbyRequestRow';
import { useVolunteerStore } from '../store/volunteerStore';
import { describeRequest, groupByCategory, requesterName } from '../utils/summary';

/** Re-render every `ms` so "updated 20s ago" / "3 min ago" labels stay current. */
function useTick(ms: number) {
  const [, setN] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setN((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
}

export function VolunteerHomeScreen() {
  useTick(15_000);
  const { user } = useAuth();
  const { data } = useHome();
  const {
    available,
    incoming,
    job,
    busy,
    error,
    notice,
    syncing,
    lastSyncedAt,
    feedUnavailable,
    setAvailable,
    accept,
    decline,
    sync,
    openPopup,
    clearMessages,
  } = useVolunteerStore();
  const permission = useLocationStore((s) => s.permission);
  const backgroundEnabled = useLocationStore((s) => s.backgroundEnabled);
  const [pulling, setPulling] = useState(false);

  const activeJob = job && (job.status === 'accepted' || job.status === 'in_progress') ? job : null;
  const [featured, ...others] = incoming;

  const handleAccept = async (id: string) => {
    if (await accept(id)) router.navigate(ROUTES.activity);
  };

  const onPull = async () => {
    setPulling(true);
    await sync();
    setPulling(false);
  };

  return (
    <Screen padded={false} backgroundClassName="bg-paper">
      <ScrollView
        contentContainerClassName="gap-4 px-5 pb-8"
        showsVerticalScrollIndicator={false}
        refreshControl={
          available && !activeJob ? (
            <RefreshControl refreshing={pulling} onRefresh={onPull} tintColor={brand.teal} colors={[brand.teal]} />
          ) : undefined
        }
      >
        <View className="flex-row items-center justify-between py-3">
          <View>
            <Text className="text-sm text-ink-soft">Namaste 👋</Text>
            <Text className="text-xl font-bold text-ink">{user?.firstName ?? 'Volunteer'}</Text>
          </View>
          <AvailabilityToggle available={available} onToggle={() => setAvailable(!available)} />
        </View>

        {available && permission === 'denied' && (
          <Banner
            tone="warn"
            text="Location is off, so no requests can reach you."
            action={{ label: 'Settings', onPress: () => Linking.openSettings() }}
          />
        )}
        {available && permission === 'granted' && !backgroundEnabled && (
          <Banner
            tone="warn"
            text='Allow location "All the time" so requests reach you when the app is closed.'
            action={{ label: 'Settings', onPress: () => Linking.openSettings() }}
          />
        )}
        {!!notice && <Banner tone="info" text={notice} onDismiss={clearMessages} />}
        {!!error && <Banner tone="error" text={error} onDismiss={clearMessages} />}

        {activeJob ? (
          <ActiveJobBanner
            accent={describeRequest(activeJob.request).cat.accent}
            requester={requesterName(activeJob.request, 'someone nearby')}
            text={describeRequest(activeJob.request).text}
          />
        ) : !available ? (
          <View className="items-center gap-2 rounded-2xl border border-line bg-white px-6 py-6">
            <Power size={22} color={brand.inkSoft} />
            <Text className="text-center text-sm text-ink-soft">
              You&apos;re offline — go available to see requests near you.
            </Text>
            <Pressable onPress={() => setAvailable(true)} className="mt-1 rounded-full bg-leaf px-4 py-2">
              <Text className="text-sm font-bold text-white">Go available</Text>
            </Pressable>
          </View>
        ) : (
          <View className="gap-3">
            {/* section header: count + freshness + manual refresh */}
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <Text className="text-base font-bold text-ink">Requests near you</Text>
                {incoming.length > 0 && (
                  <View className="rounded-full bg-clay px-2 py-0.5">
                    <Text className="text-xs font-bold text-white">{incoming.length}</Text>
                  </View>
                )}
              </View>
              <Pressable
                onPress={() => sync()}
                disabled={syncing || feedUnavailable}
                hitSlop={10}
                className="flex-row items-center gap-1"
                accessibilityLabel="Refresh requests"
              >
                {syncing ? (
                  <ActivityIndicator size="small" color={brand.inkSoft} />
                ) : (
                  <RefreshCw size={13} color={brand.inkSoft} />
                )}
                <Text className="text-xs text-ink-soft">
                  {feedUnavailable
                    ? 'Live updates only'
                    : lastSyncedAt
                      ? `Updated ${timeAgo(lastSyncedAt)}`
                      : 'Checking…'}
                </Text>
              </Pressable>
            </View>

            {featured ? (
              <>
                <IncomingRequestCard
                  request={featured}
                  onAccept={() => handleAccept(featured.id)}
                  onDecline={() => decline(featured.id)}
                  onPress={() => openPopup(featured.id)}
                  accepting={busy?.action === 'accept' && busy.requestId === featured.id}
                  declining={busy?.action === 'decline' && busy.requestId === featured.id}
                  disabled={!!busy}
                />
                {groupByCategory(others).map(({ cat, items }) => (
                  <CategorySection key={cat.id} cat={cat} count={items.length}>
                    {items.map((r, i) => (
                      <NearbyRequestRow key={r.id} request={r} index={i} onPress={() => openPopup(r.id)} />
                    ))}
                  </CategorySection>
                ))}
              </>
            ) : (
              <ListeningCard />
            )}
          </View>
        )}

        {data && (
          <ImpactCard
            items={data.impact}
            livesTouched={data.stats.livesTouchedToday}
            onSeeAll={() => router.navigate(ROUTES.impact)}
          />
        )}
      </ScrollView>
    </Screen>
  );
}

/** Category heading (icon + name + count) with that category's requests under it. */
function CategorySection({
  cat,
  count,
  children,
}: {
  cat: HelpCategory;
  count: number;
  children: React.ReactNode;
}) {
  const Icon = cat.icon;
  return (
    <View className="gap-2">
      <View className="mt-1 flex-row items-center gap-2">
        <View className="h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: cat.soft }}>
          <Icon size={13} color={cat.accent} />
        </View>
        <Text className="text-sm font-bold" style={{ color: cat.accent }}>
          {cat.label}
        </Text>
        <View className="rounded-full px-1.5 py-0.5" style={{ backgroundColor: cat.soft }}>
          <Text className="text-[11px] font-bold" style={{ color: cat.accent }}>
            {count}
          </Text>
        </View>
      </View>
      {children}
    </View>
  );
}

/** Empty state while available: pulsing radar so it's clear the app is actively listening. */
function ListeningCard() {
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.ease) }), -1, false);
    return () => cancelAnimation(pulse);
  }, [pulse]);
  const ring = useAnimatedStyle(() => ({
    opacity: 0.6 * (1 - pulse.value),
    transform: [{ scale: 0.6 + pulse.value * 1.2 }],
  }));

  return (
    <View className="items-center gap-3 rounded-2xl border border-line bg-white px-6 py-7">
      <View className="h-14 w-14 items-center justify-center">
        <Animated.View
          style={[
            { position: 'absolute', width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: brand.teal },
            ring,
          ]}
        />
        <View className="h-4 w-4 rounded-full bg-teal" />
      </View>
      <Text className="text-sm font-semibold text-ink">Listening for nearby requests…</Text>
      <Text className="text-center text-xs text-ink-soft">
        You&apos;ll get a pop-up as soon as someone near you needs help. Pull down to check now.
      </Text>
    </View>
  );
}

function ActiveJobBanner({ accent, requester, text }: { accent: string; requester: string; text: string }) {
  return (
    <Pressable
      onPress={() => router.navigate(ROUTES.activity)}
      className="rounded-2xl p-4 active:opacity-90"
      style={{ backgroundColor: accent }}
    >
      <Text className="text-base font-bold text-white">Active job: {requester}</Text>
      <Text className="mt-1 text-sm text-white/80" numberOfLines={1}>
        {text}
      </Text>
      <View className="mt-2 flex-row items-center gap-1">
        <Text className="text-sm font-semibold text-white">Go to activity</Text>
        <ChevronRight size={14} color="#fff" />
      </View>
    </Pressable>
  );
}
