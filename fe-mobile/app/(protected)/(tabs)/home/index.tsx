import { Heart, Users } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';

import { Loading } from '@/components/ui/Loading';
import { ErrorView } from '@/components/ui/ErrorView';
import { Screen } from '@/components/ui/Screen';
import { CategoryGrid } from '@/features/home/components/CategoryGrid';
import { GreetingHeader } from '@/features/home/components/GreetingHeader';
import { ImpactCard } from '@/features/home/components/ImpactCard';
import { NearbyBanner } from '@/features/home/components/NearbyBanner';
import { StatTile } from '@/features/home/components/StatTile';
import { VolunteerStrip } from '@/features/home/components/VolunteerStrip';
import { useHome } from '@/features/home/hooks/useHome';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { ROUTES, requestFormRoute, reviewWorkRoute } from '@/constants/routes';
import { ActiveRequestCard } from '@/features/request/components/ActiveRequestCard';
import { NewRequestSheet } from '@/features/request/components/NewRequestSheet';
import { useRequestStore } from '@/features/request/store/requestStore';
import { PendingReviewBanner } from '@/features/review/components/PendingReviewBanner';
import { usePendingReviews } from '@/features/review/hooks/useReviews';
import { VolunteerHomeScreen } from '@/features/volunteer/screens/VolunteerHomeScreen';
import { useAuthStore } from '@/store/authStore';
import { brand } from '@/theme';

/** Volunteers get their own home (incoming requests, availability); users get the raise flow. */
export default function HomeScreen() {
  const role = useAuthStore((s) => s.user?.role);
  return role === 'volunteer' ? <VolunteerHomeScreen /> : <UserHomeScreen />;
}

function UserHomeScreen() {
  const { user } = useAuth();
  const { data, isLoading, isError, refetch } = useHome();
  const request = useRequestStore((s) => s.request);
  const [sheetOpen, setSheetOpen] = useState(false);
  const pendingReviews = usePendingReviews();

  // A request that's over (completed / cancelled / expired) must not block raising a new one.
  // (Not cleared here — Activity still shows its result until the user taps Done.)
  const live =
    request &&
    (request.status === 'broadcasted' ||
      request.status === 'accepted' ||
      request.status === 'in_progress')
      ? request
      : null;

  const openForm = (categoryId: string) => router.push(requestFormRoute(categoryId));

  // From the sheet: let the modal finish closing first — navigating while a Modal is
  // still dismissing gets swallowed on iOS, so the form never opens.
  const openFormFromSheet = (categoryId: string) => {
    setSheetOpen(false);
    setTimeout(() => openForm(categoryId), 350);
  };

  if (isLoading) return <Loading />;
  if (isError || !data) return <ErrorView onRetry={refetch} />;

  return (
    <Screen padded={false} backgroundClassName="bg-paper">
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerClassName="gap-4 px-5 pb-8" showsVerticalScrollIndicator={false}>
        <GreetingHeader
          name={user?.firstName ?? 'Friend'}
          hasUnread
          onPressBell={() => {}} // TODO: notifications screen
        />
        <View className="flex-row gap-2">
          <StatTile
            icon={Heart}
            label="Lives touched today"
            value={String(data.stats.livesTouchedToday)}
            accent={brand.clay}
          />
          <StatTile
            icon={Users}
            label="Volunteers online"
            value={data.stats.volunteersOnline.toLocaleString()}
            accent={brand.teal}
          />
        </View>
        <PendingReviewBanner
          reports={pendingReviews.owed}
          // One to review: straight into the form. Several: the list on Activity.
          onPress={() =>
            pendingReviews.owed.length === 1
              ? router.push(reviewWorkRoute(pendingReviews.owed[0]))
              : router.push(ROUTES.activity)
          }
        />
        {live ? (
          <ActiveRequestCard request={live} onPress={() => router.push(ROUTES.activity)} />
        ) : (
          <NearbyBanner radiusKm={data.nearbyRadiusKm} onRaiseRequest={() => setSheetOpen(true)} />
        )}
        <VolunteerStrip volunteers={data.volunteers} extra={data.volunteersExtra} />
        <ImpactCard
          items={data.impact}
          livesTouched={data.stats.livesTouchedToday}
          onSeeAll={() => router.push(ROUTES.impact)}
        />
        {live && (
          <Text className="-mb-2 text-xs text-ink-soft">
            You have a request in progress. Finish or cancel it from Activity to raise a new one.
          </Text>
        )}
        <CategoryGrid onSelect={(c) => openForm(c.id)} disabled={!!live} />
      </ScrollView>
      <NewRequestSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onSelect={openFormFromSheet}
      />
    </Screen>
  );
}
