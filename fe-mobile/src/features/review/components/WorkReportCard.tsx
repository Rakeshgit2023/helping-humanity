import { router } from 'expo-router';
import { ClipboardCheck, ShieldCheck, Star } from 'lucide-react-native';
import { Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { ActionButton } from '@/components/ui/ActionButton';
import { reviewWorkRoute } from '@/constants/routes';
import { brand } from '@/theme';
import { timeAgo } from '@/utils/formatters';

import type { WorkReport } from '../types/review.types';
import { teamLabel } from '../utils/team';
import { PhotoGallery } from './PhotoGallery';
import { ReviewSummary } from './ReviewSummary';
import { TeamAvatars } from './TeamAvatars';

interface WorkReportCardProps {
  report: WorkReport;
  /** Show which request it belongs to (when listed outside that request). */
  showRequest?: boolean;
}

/**
 * Requester's view of a volunteer's proof of work. Pending → a preview and a button into the
 * full-screen review form; reviewed → what they said.
 */
export function WorkReportCard({ report, showRequest }: WorkReportCardProps) {
  const team = report.team?.length ? report.team : [report.volunteer];
  const isTeam = team.length > 1;
  const names = isTeam
    ? teamLabel(team)
    : [report.volunteer.firstName, report.volunteer.lastName].filter(Boolean).join(' ');
  const pending = report.status === 'pending_review';

  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18)}
      className="overflow-hidden rounded-2xl border bg-white"
      style={{ borderColor: pending ? `${brand.marigold}88` : brand.line }}
    >
      {pending && (
        <View className="flex-row items-center gap-2 bg-marigold-soft px-4 py-2.5">
          <ClipboardCheck size={15} color="#8a5c1e" />
          <Text className="flex-1 text-xs font-bold" style={{ color: '#8a5c1e' }}>
            {isTeam ? 'Your volunteers' : report.volunteer.firstName} finished the work — waiting
            for your review
          </Text>
        </View>
      )}

      <View className="gap-3 p-4">
        <View className="flex-row items-center gap-3">
          <TeamAvatars team={team} />
          <View className="flex-1">
            <View className="flex-row items-center gap-1">
              <Text className="shrink text-base font-bold text-ink" numberOfLines={1}>
                {names}
              </Text>
              <ShieldCheck size={14} color={brand.leaf} />
            </View>
            <Text className="text-xs text-ink-soft" numberOfLines={1}>
              {showRequest ? `${report.request.title} · ` : ''}
              {isTeam ? `Team of ${team.length} · ` : ''}
              {timeAgo(report.submittedAt)}
            </Text>
          </View>
        </View>

        <PhotoGallery photos={report.photos} height={report.photos.length === 1 ? 160 : 100} />

        <View className="rounded-xl bg-paper px-3 py-2.5">
          <Text className="text-xs font-bold text-ink-soft">
            {isTeam ? 'What the team did' : `What ${report.volunteer.firstName} did`}
          </Text>
          <Text
            className="mt-0.5 text-sm leading-5 text-ink"
            numberOfLines={pending ? 3 : undefined}
          >
            {report.note}
          </Text>
        </View>

        {pending ? (
          <ActionButton
            label="Review the work"
            icon={Star}
            variant="success"
            size="lg"
            onPress={() => router.push(reviewWorkRoute(report))}
          />
        ) : (
          report.review && (
            <View>
              <View className="mb-3 h-px bg-line" />
              <Text className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-soft">
                Your review
              </Text>
              <ReviewSummary review={report.review} />
            </View>
          )
        )}
      </View>
    </Animated.View>
  );
}
