import { Hourglass } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { ErrorView } from '@/components/ui/ErrorView';
import { Screen } from '@/components/ui/Screen';
import { Header } from '@/components/layout/Header';
import { getCategory } from '@/features/request/constants/request.constants';
import { localCategoryId } from '@/features/request/utils/matchCategory';
import { brand } from '@/theme';
import { timeAgo } from '@/utils/formatters';

import { PhotoGallery } from '../components/PhotoGallery';
import { ReviewSummary } from '../components/ReviewSummary';
import { VolunteerStatsCard } from '../components/VolunteerStatsCard';
import { useMyWork } from '../hooks/useReviews';
import { teammatesLabel } from '../utils/team';
import { useAuthStore } from '@/store/authStore';
import type { MyWork } from '../types/review.types';

type Filter = 'all' | 'reviewed' | 'pending';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'reviewed', label: 'Reviewed' },
  { id: 'pending', label: 'Awaiting review' },
];

/** Volunteer dashboard: reputation + every job they reported, with the requester's review. */
export function VolunteerImpactScreen() {
  const { data, isLoading, isError, refetch, isRefetching } = useMyWork();
  const [filter, setFilter] = useState<Filter>('all');

  const reports = useMemo(() => {
    const all = data?.reports ?? [];
    if (filter === 'reviewed') return all.filter((r) => r.status !== 'pending_review');
    if (filter === 'pending') return all.filter((r) => r.status === 'pending_review');
    return all;
  }, [data, filter]);

  if (isError && !data) {
    return (
      <Screen backgroundClassName="bg-paper">
        <Header title="My impact" />
        <ErrorView onRetry={() => void refetch()} />
      </Screen>
    );
  }

  return (
    <Screen padded={false} backgroundClassName="bg-paper">
      <ScrollView
        contentContainerClassName="gap-4 px-5 pb-10"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={brand.teal}
            colors={[brand.teal]}
          />
        }
      >
        <Header title="My impact" />
        <VolunteerStatsCard data={data} loading={isLoading} />

        <View className="flex-row gap-2">
          {FILTERS.map((f) => {
            const on = filter === f.id;
            const n =
              f.id === 'pending'
                ? data?.stats.pendingReview
                : f.id === 'reviewed'
                  ? data?.stats.reviewed
                  : undefined;
            return (
              <Pressable
                key={f.id}
                onPress={() => setFilter(f.id)}
                className="rounded-full border px-3.5 py-1.5 active:opacity-80"
                style={{
                  backgroundColor: on ? brand.ink : '#fff',
                  borderColor: on ? brand.ink : brand.line,
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text className="text-xs font-bold" style={{ color: on ? '#fff' : brand.ink }}>
                  {f.label}
                  {n ? ` · ${n}` : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {isLoading ? (
          <ActivityIndicator color={brand.teal} className="mt-6" />
        ) : reports.length === 0 ? (
          <View className="items-center gap-2 rounded-2xl border border-line bg-white px-6 py-8">
            <Text className="text-3xl">{filter === 'pending' ? '⏳' : '🌱'}</Text>
            <Text className="text-center text-sm font-semibold text-ink">
              {filter === 'pending'
                ? 'Nothing waiting for review'
                : filter === 'reviewed'
                  ? 'No reviews yet'
                  : 'Your completed jobs will show up here'}
            </Text>
            <Text className="text-center text-xs text-ink-soft">
              Finish a job with proof photos, and the requester’s rating lands right here.
            </Text>
          </View>
        ) : (
          reports.map((r, i) => <ReportItem key={r.id} report={r} index={i} />)
        )}
      </ScrollView>
    </Screen>
  );
}

function ReportItem({ report, index }: { report: MyWork['reports'][number]; index: number }) {
  const cat = getCategory(localCategoryId(report.request.categoryName));
  const Icon = cat.icon;
  const who = report.requesterFirstName || 'The requester';
  const myId = useAuthStore((s) => s.user?.id);
  const teammates = teammatesLabel(report.team ?? [], myId);

  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(index, 6) * 50)
        .springify()
        .damping(18)}
      className="gap-3 rounded-2xl border border-line bg-white p-4"
    >
      <View className="flex-row items-center gap-3">
        <View
          className="h-9 w-9 items-center justify-center rounded-full"
          style={{ backgroundColor: cat.soft }}
        >
          <Icon size={17} color={cat.accent} />
        </View>
        <View className="flex-1">
          <Text className="text-sm font-bold text-ink" numberOfLines={1}>
            {report.request.title}
          </Text>
          <Text className="text-xs text-ink-soft">
            For {who} · {timeAgo(report.submittedAt)}
            {teammates ? ` · with ${teammates}` : ''}
          </Text>
        </View>
      </View>

      {report.review ? (
        <ReviewSummary review={report.review} by={who} />
      ) : (
        <View className="flex-row items-center gap-2 rounded-xl bg-marigold-soft px-3 py-2.5">
          <Hourglass size={14} color="#8a5c1e" />
          <Text className="flex-1 text-xs font-semibold" style={{ color: '#8a5c1e' }}>
            Waiting for {who} to confirm your work
          </Text>
        </View>
      )}

      <PhotoGallery photos={report.photos} height={64} />
    </Animated.View>
  );
}
