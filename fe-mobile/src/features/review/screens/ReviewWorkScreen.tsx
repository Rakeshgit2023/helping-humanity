import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Quote,
  Send,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Users,
} from 'lucide-react-native';
import { type ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/ui/ActionButton';
import { Banner } from '@/components/ui/Banner';
import { Screen } from '@/components/ui/Screen';
import { ROUTES } from '@/constants/routes';
import { getCategory } from '@/features/request/constants/request.constants';
import { localCategoryId } from '@/features/request/utils/matchCategory';
import { brand } from '@/theme';
import { toAppError } from '@/utils/errorHandler';
import { timeAgo } from '@/utils/formatters';

import { FormSection } from '../components/FormSection';
import { PhotoGallery } from '../components/PhotoGallery';
import { ReviewSummary } from '../components/ReviewSummary';
import { StarRating } from '../components/StarRating';
import { TeamAvatars } from '../components/TeamAvatars';
import {
  HIGHLIGHTS,
  RATING_LABELS,
  REVIEW_COMMENT_MAX,
  REVIEW_COMMENT_MIN,
} from '../constants/review.constants';
import { usePendingReviews, useRequestReports, useSubmitReview } from '../hooks/useReviews';
import type { Review, ReviewHighlight } from '../types/review.types';
import { teamLabel } from '../utils/team';

const leave = () => (router.canGoBack() ? router.back() : router.replace(ROUTES.activity));

/**
 * Requester's full-screen review of a work report (same layout as the volunteer's form):
 * 1) check the proof, 2) satisfied or not, 3) stars, 4) what went well / what went wrong.
 * On a team job one review covers every volunteer on it.
 */
export function ReviewWorkScreen() {
  const insets = useSafeAreaInsets();
  const { reportId, requestId } = useLocalSearchParams<{ reportId: string; requestId?: string }>();
  const pending = usePendingReviews();
  const byRequest = useRequestReports(requestId);
  const report =
    pending.data?.find((r) => r.id === reportId) ?? byRequest.data?.find((r) => r.id === reportId);

  const [satisfied, setSatisfied] = useState<boolean | null>(null);
  const [rating, setRating] = useState(0);
  /** The user tapped a star themselves — stop suggesting a rating. */
  const [ratedByHand, setRatedByHand] = useState(false);
  const [highlights, setHighlights] = useState<ReviewHighlight[]>([]);
  const [comment, setComment] = useState('');
  /** What we just sent: shows the thank-you screen. */
  const [sent, setSent] = useState<{ review: Review; name: string; isTeam: boolean } | null>(null);
  const submit = useSubmitReview();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  // First: once sent, the report may drop out of the pending list on the next refetch.
  if (sent) return <ThankYou {...sent} />;

  if (!report) {
    const loading = pending.isLoading || byRequest.isLoading;
    return (
      <Screen padded={false} backgroundClassName="bg-paper">
        <Header title="Review the work" />
        <View className="flex-1 items-center justify-center gap-3 px-8">
          {loading ? (
            <ActivityIndicator color={brand.teal} />
          ) : (
            <>
              <Text className="text-center text-base font-bold text-ink">
                This work report isn’t available
              </Text>
              <Text className="text-center text-sm text-ink-soft">
                It may have been reviewed already, or the request was removed.
              </Text>
              <ActionButton label="Go back" variant="outline" onPress={leave} />
            </>
          )}
        </View>
      </Screen>
    );
  }

  const team = report.team?.length ? report.team : [report.volunteer];
  const isTeam = team.length > 1;
  const name = teamLabel(team, 'the volunteer');
  const cat = getCategory(localCategoryId(report.request.categoryName));
  const Icon = cat.icon;

  // Reviewed meanwhile (another phone): show what was said instead of a form that would fail.
  if (report.status !== 'pending_review') {
    return (
      <Screen padded={false} backgroundClassName="bg-paper">
        <Header title="Your review" />
        <ScrollView contentContainerClassName="gap-4 p-4">
          <Text className="text-sm text-ink-soft">
            You already reviewed {name}’s work on “{report.request.title}”.
          </Text>
          {report.review && <ReviewSummary review={report.review} />}
          <ActionButton label="Done" onPress={leave} />
        </ScrollView>
      </Screen>
    );
  }

  const trimmed = comment.trim();
  const needsReason = satisfied === false;
  const reasonShort = needsReason && trimmed.length < REVIEW_COMMENT_MIN;
  const canSend = satisfied != null && rating > 0 && !reasonShort && !submit.isPending;
  const blocker =
    satisfied == null
      ? 'Tell us if the work was done properly'
      : rating === 0
        ? 'Tap a star to rate'
        : reasonShort
          ? 'Tell them what went wrong'
          : null;

  const choose = (ok: boolean) => {
    setSatisfied(ok);
    // A sensible starting point the user can still change.
    if (!ratedByHand) setRating(ok ? 5 : 2);
    if (!ok) setHighlights([]);
  };

  const toggle = (id: ReviewHighlight) =>
    setHighlights((cur) => (cur.includes(id) ? cur.filter((h) => h !== id) : [...cur, id]));

  const send = () => {
    if (!canSend || satisfied == null) return;
    submit.mutate(
      {
        reportId: report.id,
        draft: { satisfied, rating, highlights, comment: trimmed || undefined },
      },
      { onSuccess: (res) => setSent({ review: res.review, name, isTeam }) },
    );
  };

  return (
    <Screen padded={false} backgroundClassName="bg-paper">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Header title="Review the work" disabled={submit.isPending} />

        <ScrollView
          ref={scroll}
          className="flex-1"
          contentContainerClassName="gap-5 p-4"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* What it was for */}
          <View
            className="flex-row items-center gap-3 rounded-2xl p-3"
            style={{ backgroundColor: cat.soft }}
          >
            <View className="h-10 w-10 items-center justify-center rounded-full bg-white">
              <Icon size={19} color={cat.accent} />
            </View>
            <View className="flex-1">
              <Text className="text-xs font-bold" style={{ color: cat.accent }}>
                {cat.label}
              </Text>
              <Text className="text-sm font-semibold text-ink" numberOfLines={2}>
                {report.request.title}
              </Text>
            </View>
          </View>

          {/* Who helped */}
          <View className="flex-row items-center gap-3 rounded-2xl border border-line bg-white p-3.5">
            <TeamAvatars team={team} />
            <View className="flex-1">
              <Text className="text-base font-extrabold text-ink" numberOfLines={1}>
                {name}
              </Text>
              <View className="mt-0.5 flex-row items-center gap-1">
                <Clock size={12} color={brand.inkSoft} />
                <Text className="flex-1 text-xs text-ink-soft" numberOfLines={1}>
                  {isTeam ? `Sent by ${report.volunteer.firstName} · ` : 'Finished '}
                  {timeAgo(report.submittedAt)}
                </Text>
              </View>
            </View>
          </View>

          {isTeam && (
            <View className="flex-row gap-3 rounded-2xl border-2 border-teal/30 bg-teal-soft p-3.5">
              <Users size={20} color={brand.teal} />
              <Text className="flex-1 text-xs leading-5 text-ink">
                <Text className="font-bold text-teal">One review for the whole team. </Text>
                {report.volunteer.firstName} sent the report for everyone, and your rating counts
                for each of them.
              </Text>
            </View>
          )}

          <FormSection
            step={1}
            title="Check the proof"
            done
            required={false}
            hint={`${report.photos.length} photo${report.photos.length === 1 ? '' : 's'}`}
          >
            <Text className="mb-2.5 text-xs text-ink-soft">Tap a photo to see it full screen.</Text>
            <PhotoGallery photos={report.photos} height={report.photos.length === 1 ? 200 : 130} />
            <View className="mt-3 flex-row gap-2.5 rounded-xl border border-line bg-white p-3">
              <Quote size={16} color={brand.inkSoft} />
              <View className="flex-1">
                <Text className="text-xs font-bold text-ink-soft">
                  What {isTeam ? 'the team' : report.volunteer.firstName} did
                </Text>
                <Text className="mt-0.5 text-sm leading-5 text-ink">{report.note}</Text>
              </View>
            </View>
          </FormSection>

          <FormSection step={2} title="Was the work done properly?" done={satisfied != null}>
            <View className="flex-row gap-2.5">
              <ChoiceCard
                label="Yes, satisfied"
                sub="It was done well"
                icon={ThumbsUp}
                color={brand.leaf}
                soft={brand.leafSoft}
                selected={satisfied === true}
                onPress={() => choose(true)}
              />
              <ChoiceCard
                label="Not satisfied"
                sub="Something was wrong"
                icon={ThumbsDown}
                color={brand.clay}
                soft={brand.claySoft}
                selected={satisfied === false}
                onPress={() => choose(false)}
              />
            </View>
          </FormSection>

          <FormSection step={3} title={`Rate ${name}`} done={rating > 0}>
            <View className="items-center gap-1.5 rounded-2xl border border-line bg-white py-4">
              <StarRating
                value={rating}
                onChange={(v) => {
                  setRating(v);
                  setRatedByHand(true);
                }}
                size={38}
                gap={10}
              />
              <Text className="text-base font-bold text-ink">
                {RATING_LABELS[rating] || 'Tap a star'}
              </Text>
            </View>
          </FormSection>

          {satisfied != null && (
            <Animated.View entering={FadeInDown.springify().damping(18)}>
              <FormSection
                step={4}
                title={needsReason ? 'What went wrong?' : 'What went well?'}
                done={needsReason ? !reasonShort : highlights.length > 0 || trimmed.length > 0}
                required={needsReason}
                hint={`${comment.length}/${REVIEW_COMMENT_MAX}`}
              >
                {satisfied && (
                  <Animated.View entering={FadeIn} className="mb-3 flex-row flex-wrap gap-2">
                    {HIGHLIGHTS.map((h) => {
                      const on = highlights.includes(h.id);
                      return (
                        <Pressable
                          key={h.id}
                          onPress={() => toggle(h.id)}
                          className="flex-row items-center gap-1.5 rounded-full border px-3 py-2 active:opacity-80"
                          style={{
                            backgroundColor: on ? brand.tealSoft : '#fff',
                            borderColor: on ? brand.teal : brand.line,
                          }}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: on }}
                        >
                          <Text className="text-sm">{h.emoji}</Text>
                          <Text
                            className="text-xs font-semibold"
                            style={{ color: on ? brand.teal : brand.ink }}
                          >
                            {h.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </Animated.View>
                )}
                <TextInput
                  value={comment}
                  onChangeText={setComment}
                  onFocus={() =>
                    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 250)
                  }
                  maxLength={REVIEW_COMMENT_MAX}
                  multiline
                  placeholder={
                    needsReason
                      ? 'Tell them what wasn’t done right, so they can do better next time'
                      : `Say thanks to ${name} — a few kind words go a long way`
                  }
                  placeholderTextColor={brand.inkSoft}
                  className="min-h-[100px] rounded-xl border bg-white px-3 py-2.5 text-sm text-ink"
                  style={{
                    textAlignVertical: 'top',
                    borderColor: reasonShort && trimmed ? brand.clay : brand.line,
                  }}
                />
                {reasonShort && (
                  <Text className="mt-1.5 text-xs text-ink-soft">
                    At least {REVIEW_COMMENT_MIN} characters (
                    {Math.max(0, REVIEW_COMMENT_MIN - trimmed.length)} more)
                  </Text>
                )}
              </FormSection>
            </Animated.View>
          )}

          <View className="flex-row gap-3 rounded-2xl border border-line bg-white p-3.5">
            <ShieldCheck size={20} color={brand.leaf} />
            <Text className="flex-1 text-xs leading-5 text-ink-soft">
              <Text className="font-bold text-ink">{name}</Text> will see your rating and comment.
              If you’re satisfied, the job counts as{' '}
              <Text className="font-bold text-leaf">verified complete</Text>
              {isTeam ? ' for every one of them' : ''}. Reviews can’t be changed later.
            </Text>
          </View>

          {submit.error && <Banner tone="error" text={toAppError(submit.error).message} />}
        </ScrollView>

        <View
          className="border-t border-line bg-white px-4 pt-3"
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
        >
          <ActionButton
            label="Submit review"
            loadingLabel="Sending…"
            icon={Send}
            variant={satisfied === false ? 'primary' : 'success'}
            size="lg"
            loading={submit.isPending}
            disabled={!canSend}
            onPress={send}
          />
          {!!blocker && !submit.isPending && (
            <Text className="mt-2 text-center text-xs text-ink-soft">{blocker} to submit</Text>
          )}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function Header({ title, disabled }: { title: string; disabled?: boolean }) {
  return (
    <View className="flex-row items-center gap-2 border-b border-line px-3 py-3">
      <Pressable onPress={leave} hitSlop={12} disabled={disabled} accessibilityLabel="Back">
        <ArrowLeft size={22} color={brand.ink} />
      </Pressable>
      <Text className="text-base font-bold text-ink">{title}</Text>
    </View>
  );
}

function ChoiceCard({
  label,
  sub,
  icon: Icon,
  color,
  soft,
  selected,
  onPress,
}: {
  label: string;
  sub: string;
  icon: typeof ThumbsUp;
  color: string;
  soft: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="flex-1 items-center gap-1.5 rounded-2xl border-2 px-2 py-4 active:opacity-85"
      style={{
        backgroundColor: selected ? soft : '#fff',
        borderColor: selected ? color : brand.line,
      }}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
    >
      <View
        className="h-12 w-12 items-center justify-center rounded-full"
        style={{ backgroundColor: selected ? color : soft }}
      >
        <Icon size={22} color={selected ? '#fff' : color} strokeWidth={2.4} />
      </View>
      <Text className="text-sm font-bold" style={{ color: selected ? color : brand.ink }}>
        {label}
      </Text>
      <Text className="text-center text-xs text-ink-soft">{sub}</Text>
    </Pressable>
  );
}

/** After sending: a clear "done" moment instead of silently going back. */
function ThankYou({ review, name, isTeam }: { review: Review; name: string; isTeam: boolean }) {
  const insets = useSafeAreaInsets();
  const ok = review.satisfied;
  return (
    <Screen padded={false} backgroundClassName="bg-paper">
      <View className="flex-1 items-center justify-center gap-4 px-8">
        <Animated.View
          entering={ZoomIn.springify().damping(12)}
          className="h-24 w-24 items-center justify-center rounded-full"
          style={{ backgroundColor: ok ? brand.leafSoft : brand.tealSoft }}
        >
          <CheckCircle2 size={52} color={ok ? brand.leaf : brand.teal} strokeWidth={2.2} />
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(150)} className="items-center gap-2">
          <Text className="text-2xl font-extrabold text-ink">
            {ok ? 'Thank you!' : 'Feedback sent'}
          </Text>
          <StarRating value={review.rating} size={24} gap={4} />
          <Text className="text-center text-sm leading-5 text-ink-soft">
            {ok
              ? `${name} ${isTeam ? 'have' : 'has'} been told. The job is now verified complete${isTeam ? ' for the whole team' : ''}.`
              : `${name} will see your feedback, so they can do better next time.`}
          </Text>
        </Animated.View>
      </View>
      <View className="px-4" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
        <ActionButton label="Done" size="lg" variant={ok ? 'success' : 'primary'} onPress={leave} />
      </View>
    </Screen>
  );
}
