import { router } from 'expo-router';
import { Users, X } from 'lucide-react-native';
import { useState } from 'react';
import { Image, RefreshControl, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/ui/ActionButton';
import { Banner } from '@/components/ui/Banner';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { Header } from '@/components/layout/Header';
import { ROUTES } from '@/constants/routes';
import { ChatEntryCard } from '@/features/chat/components/ChatEntryCard';
import { chatWithTitle } from '@/features/chat/utils/chatRows';
import { WorkReportCard } from '@/features/review/components/WorkReportCard';
import { usePendingReviews, useRequestReports } from '@/features/review/hooks/useReviews';
import type { WorkReport } from '@/features/review/types/review.types';
import { brand } from '@/theme';

import { CancelReasonSheet } from '../components/CancelReasonSheet';
import { SearchingCompact } from '../components/SearchingCompact';
import { VolunteerList } from '../components/VolunteerList';
import { PriorityTag, StatusPill } from '../components/Tags';
import { requesterCancelReasons } from '../constants/cancelReasons';
import { CATEGORY_DEFAULTS, getCategory } from '../constants/request.constants';
import { useRequestStore } from '../store/requestStore';
import type { HelpRequest } from '../types/request.types';

const STATUS_LINE: Partial<Record<HelpRequest['status'], string>> = {
  accepted: 'Your volunteer is on the way.',
  in_progress: 'Help is in progress.',
  completed: 'Completed — thank you for using Helping Humanity 🎉',
  cancelled: 'This request was cancelled.',
  expired: 'This request expired before anyone could help.',
};

export function UserActivityScreen() {
  const { request, setStage, proceed, cancel, busy, actionError, clearActionError } =
    useRequestStore();
  /** Request the reason sheet is open for. An id, so it can never carry over to another request. */
  const [cancelFor, setCancelFor] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);

  // Volunteers' proof of work. Reports only exist once someone has completed.
  const reportsOn = request?.status === 'in_progress' || request?.status === 'completed';
  const reports = useRequestReports(request?.id, reportsOn);
  // Reviews still owed on any request (also older ones, and after an app restart).
  const pending = usePendingReviews();
  const otherPending = (pending.data ?? []).filter((r) => r.requestId !== request?.id);

  const onPull = async () => {
    setPulling(true);
    await Promise.all([pending.refetch(), reportsOn ? reports.refetch() : null]);
    setPulling(false);
  };
  const refresh = (
    <RefreshControl refreshing={pulling} onRefresh={onPull} tintColor={brand.teal} colors={[brand.teal]} />
  );

  if (!request) {
    if (otherPending.length > 0) {
      return (
        <Screen padded={false} backgroundClassName="bg-paper">
          <ScrollView
            contentContainerClassName="gap-3 px-5 pb-8"
            refreshControl={refresh}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
          >
            <Header title="Activity" />
            <ReviewsSection title={reviewsTitle(otherPending)} reports={otherPending} showRequest />
          </ScrollView>
        </Screen>
      );
    }
    return (
      <Screen backgroundClassName="bg-paper">
        <Header title="Activity" />
        <EmptyState
          title="No active requests"
          description="Raise one from Home and it will appear here."
        />
      </Screen>
    );
  }

  const myReports = reports.data ?? [];
  const reviewsOwed = myReports.filter((r) => r.status === 'pending_review').length;

  const cat = getCategory(request.categoryId);
  const searching = request.status === 'broadcasted';
  const active = searching || request.status === 'accepted' || request.status === 'in_progress';
  const over = !active;
  // Once a volunteer has started helping, the requester can't cancel any more.
  const canCancel = searching || request.status === 'accepted';

  const expand = () => {
    setStage('searching');
    router.push(ROUTES.requestFlow);
  };

  const openCancel = () => {
    clearActionError();
    setCancelFor(request.id);
  };
  const cancelOpen = canCancel && cancelFor === request.id;

  // Chat opens once someone has accepted; after the request ends it stays readable.
  // The status decides, not just `accepted`: that list only fills from live socket events,
  // so after a reconnect / app restart it can be empty while a volunteer is already helping.
  const helpers = request.accepted;
  const volunteerAssigned =
    request.status === 'accepted' ||
    request.status === 'in_progress' ||
    request.status === 'completed';
  const showChat = helpers.length > 0 || volunteerAssigned;
  const chatTitle =
    helpers.length > 0 ? chatWithTitle(helpers.map((h) => h.name.split(' ')[0]), '') : undefined;

  return (
    <Screen padded={false} backgroundClassName="bg-paper">
      {/* The review form has a comment box: keep it above the keyboard, and let the first tap on
          "Submit review" submit instead of only closing the keyboard. */}
      <ScrollView
        contentContainerClassName="gap-3 px-5 pb-8"
        refreshControl={refresh}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Header title="Activity" />
        {!!actionError && <Banner tone="error" text={actionError} onDismiss={clearActionError} />}

        <View className="rounded-2xl border border-line bg-white p-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-bold" style={{ color: cat.accent }}>
              {cat.label}
            </Text>
            <View className="flex-row items-center gap-1.5">
              <PriorityTag priority={request.priority} />
              <StatusPill status={request.status} />
            </View>
          </View>

          <View
            className="relative mt-2 h-[100px] items-center justify-center overflow-hidden rounded-xl"
            style={{ backgroundColor: cat.soft }}
          >
            {request.photos[0] ? (
              <Image source={{ uri: request.photos[0].uri }} style={{ width: '100%', height: '100%' }} />
            ) : (
              <Text className="text-4xl">{CATEGORY_DEFAULTS[request.categoryId]?.emoji}</Text>
            )}
            {request.photos.length > 1 && (
              <View className="absolute bottom-1.5 right-1.5 rounded-full bg-white/90 px-1.5 py-0.5">
                <Text className="text-[10px] font-bold text-ink">+{request.photos.length - 1} photo</Text>
              </View>
            )}
          </View>

          <Text className="mt-2 text-sm text-ink">{request.description || request.title}</Text>
          {request.bloodGroup && (
            <Text className="mt-1 text-xs font-bold text-clay">Blood group: {request.bloodGroup}</Text>
          )}
          {(reviewsOwed > 0 || STATUS_LINE[request.status]) && (
            <Text className="mt-2 text-sm font-semibold" style={{ color: over ? brand.leaf : brand.ink }}>
              {reviewsOwed > 0
                ? `Work done! Check the proof below and rate your volunteer${reviewsOwed > 1 ? 's' : ''}.`
                : STATUS_LINE[request.status]}
            </Text>
          )}

          <VolunteerList request={request} />

          {searching && request.accepted.length > 0 && (
            <>
              <Text className="mt-3 text-xs text-ink-soft">
                Go ahead with who has accepted, or wait for more.
              </Text>
              <View className="mt-3">
                <ActionButton
                  label={`Confirm ${request.accepted.length} volunteer${request.accepted.length === 1 ? '' : 's'}`}
                  loadingLabel="Confirming…"
                  icon={Users}
                  variant="success"
                  size="lg"
                  loading={busy && !cancelOpen}
                  disabled={busy}
                  onPress={() => proceed()}
                />
              </View>
            </>
          )}

          {searching && request.searchStartedAt && (
            <SearchingCompact request={request} onExpand={expand} />
          )}
        </View>

        {myReports.length > 0 && (
          <ReviewsSection
            title={reviewsOwed > 0 ? 'Review the work' : 'Work done'}
            reports={myReports}
          />
        )}

        {showChat && (
          <ChatEntryCard
            requestId={request.id}
            title={chatTitle}
            fallbackTitle="Chat with your volunteer"
            hint="Share a landmark or anything that helps them reach you"
            accent={brand.teal}
            readOnly={over}
          />
        )}

        {canCancel && (
          <ActionButton
            label="Cancel request"
            icon={X}
            variant="dangerSoft"
            disabled={busy}
            onPress={openCancel}
          />
        )}

        {otherPending.length > 0 && (
          <ReviewsSection
            title={reviewsTitle(otherPending, 'Earlier requests to review')}
            reports={otherPending}
            showRequest
          />
        )}
      </ScrollView>

      <CancelReasonSheet
        visible={cancelOpen}
        title="Cancel this request?"
        description={
          request.accepted.length > 0
            ? 'Volunteers who accepted will be released. Please tell us why.'
            : 'Volunteers will stop seeing it. Please tell us why.'
        }
        reasons={requesterCancelReasons(request.accepted.length > 0)}
        confirmLabel="Cancel request"
        keepLabel="Keep my request"
        busy={busy}
        error={actionError}
        onClose={() => setCancelFor(null)}
        onConfirm={(reason) => cancel(reason)}
      />
    </Screen>
  );
}

/** Section heading that stops asking once everything in it is reviewed. */
function reviewsTitle(reports: WorkReport[], owedTitle = 'Waiting for your review') {
  return reports.some((r) => r.status === 'pending_review') ? owedTitle : 'Thanks for your review';
}

function ReviewsSection({
  title,
  reports,
  showRequest,
}: {
  title: string;
  reports: WorkReport[];
  showRequest?: boolean;
}) {
  return (
    <View className="mt-1 gap-3">
      <Text className="text-base font-extrabold text-ink">{title}</Text>
      {reports.map((r) => (
        <WorkReportCard key={r.id} report={r} showRequest={showRequest} />
      ))}
    </View>
  );
}
