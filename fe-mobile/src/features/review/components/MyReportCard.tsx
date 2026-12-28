import { BadgeCheck, Hourglass, ThumbsDown, Users } from 'lucide-react-native';
import { Text, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useEffect } from 'react';

import { brand } from '@/theme';
import { timeAgo } from '@/utils/formatters';

import type { Review, ReportStatus } from '../types/review.types';
import { teammatesLabel, type TeamMember } from '../utils/team';
import { PhotoGallery } from './PhotoGallery';
import { ReviewSummary } from './ReviewSummary';

interface MyReportCardProps {
  report: {
    status: ReportStatus;
    note: string;
    photos: string[];
    submittedAt: string;
    review: Review | null;
    volunteer?: TeamMember;
    team?: TeamMember[];
  };
  /** My user id: tells "I submitted" from "a teammate submitted for us". */
  myId?: string | null;
  /** Requester's first name. */
  who: string;
}

const LOOK: Record<ReportStatus, { color: string; soft: string; fg: string }> = {
  pending_review: { color: brand.marigold, soft: brand.marigoldSoft, fg: '#8a5c1e' },
  satisfied: { color: brand.leaf, soft: brand.leafSoft, fg: brand.leaf },
  not_satisfied: { color: brand.clay, soft: brand.claySoft, fg: brand.clay },
};

/** Volunteer's own work report after completing: waiting for review → the verdict. */
export function MyReportCard({ report, who, myId }: MyReportCardProps) {
  const look = LOOK[report.status];
  const team = report.team ?? [];
  const teammates = teammatesLabel(team, myId);
  const submitter =
    report.volunteer && report.volunteer.id !== myId ? report.volunteer.firstName : null;
  const isTeam = !!teammates;
  const headline =
    report.status === 'pending_review'
      ? `Waiting for ${who}'s review`
      : report.status === 'satisfied'
        ? 'Verified complete'
        : `${who} wasn't satisfied`;
  const sub =
    report.status === 'pending_review'
      ? isTeam
        ? 'Your team’s job counts as completed for all of you once they confirm it.'
        : 'Your job counts as completed once they confirm the work.'
      : report.status === 'satisfied'
        ? `${who} confirmed ${isTeam ? 'your team' : 'you'} did the work well. Thank you!`
        : 'Read their feedback below — it helps you do even better next time.';

  return (
    <Animated.View
      entering={FadeIn}
      className="overflow-hidden rounded-2xl border border-line bg-white"
    >
      <View
        className="flex-row items-center gap-3 px-4 py-3"
        style={{ backgroundColor: look.soft }}
      >
        <StatusIcon status={report.status} color={look.color} />
        <View className="flex-1">
          <Text className="text-sm font-extrabold" style={{ color: look.fg }}>
            {headline}
          </Text>
          <Text className="text-xs" style={{ color: look.fg }}>
            {sub}
          </Text>
        </View>
      </View>

      <View className="gap-3 p-4">
        {isTeam && (
          <View className="flex-row items-center gap-2 rounded-xl bg-teal-soft px-3 py-2">
            <Users size={14} color={brand.teal} />
            <Text className="flex-1 text-xs font-semibold text-teal">
              Team job with {teammates}
              {submitter ? ` · submitted by ${submitter}` : ' · you submitted for everyone'}
            </Text>
          </View>
        )}
        {report.review && <ReviewSummary review={report.review} by={who} />}
        {report.review && <View className="h-px bg-line" />}

        <View>
          <Text className="mb-1.5 text-xs font-bold uppercase tracking-wide text-ink-soft">
            {isTeam ? 'Team report' : 'Your report'} · {timeAgo(report.submittedAt)}
          </Text>
          <PhotoGallery photos={report.photos} height={84} />
          <Text className="mt-2 text-sm text-ink">{report.note}</Text>
        </View>
      </View>
    </Animated.View>
  );
}

function StatusIcon({ status, color }: { status: ReportStatus; color: string }) {
  const turn = useSharedValue(0);
  useEffect(() => {
    if (status === 'pending_review')
      turn.value = withRepeat(withTiming(1, { duration: 2400 }), -1, false);
  }, [status, turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 360}deg` }] }));

  const Icon =
    status === 'pending_review' ? Hourglass : status === 'satisfied' ? BadgeCheck : ThumbsDown;
  return (
    <View
      className="h-10 w-10 items-center justify-center rounded-full"
      style={{ backgroundColor: color }}
    >
      <Animated.View style={status === 'pending_review' ? spin : undefined}>
        <Icon size={20} color="#fff" strokeWidth={2.4} />
      </Animated.View>
    </View>
  );
}
