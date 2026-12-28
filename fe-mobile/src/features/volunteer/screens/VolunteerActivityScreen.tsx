import { router } from 'expo-router';
import { CheckCircle2, Clock, Home, MapPin, Navigation, Play, Star, Users, X } from 'lucide-react-native';
import { useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/ui/ActionButton';
import { Banner } from '@/components/ui/Banner';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { Header } from '@/components/layout/Header';
import { ROUTES } from '@/constants/routes';
import { ChatEntryCard } from '@/features/chat/components/ChatEntryCard';
import { CancelReasonSheet } from '@/features/request/components/CancelReasonSheet';
import { PriorityTag, StatusPill } from '@/features/request/components/Tags';
import { VOLUNTEER_CANCEL_REASONS, type CancelReason } from '@/features/request/constants/cancelReasons';
import { MyReportCard } from '@/features/review/components/MyReportCard';
import { useJobTeam, useRequestReports } from '@/features/review/hooks/useReviews';
import { teammatesLabel } from '@/features/review/utils/team';
import { useAuthStore } from '@/store/authStore';
import { brand } from '@/theme';

import { useVolunteerStore } from '../store/volunteerStore';
import { describeRequest, openDirections, requesterName } from '../utils/summary';

export function VolunteerActivityScreen() {
  // A job the requester cancels is cleared from here at once; JobEndedPopup tells the volunteer.
  const { job, busy, error, notice, start, dropOut, clearJob, clearMessages } = useVolunteerStore();
  /** Job the reason sheet is open for. An id, so it can never carry over to another job. */
  const [cancelFor, setCancelFor] = useState<string | null>(null);
  // Finished job: the report (and the requester's review) from the server — survives a restart
  // and catches a review that arrived while the socket was down.
  const done = job?.status === 'completed';
  const reports = useRequestReports(job?.request.id, done);
  const myId = useAuthStore((s) => s.user?.id);
  // Teammates on this job: one of us submits the work report for everyone.
  const team = useJobTeam(job?.request.id, !!job && !done);

  if (!job) {
    return (
      <Screen backgroundClassName="bg-paper">
        <Header title="Activity" />
        <EmptyState
          title="No accepted jobs yet"
          description="Accept a request from Home and it will appear here."
        />
      </Screen>
    );
  }

  const r = job.request;
  const { cat, emoji, priority, text, distance, photo } = describeRequest(r);
  const active = job.status === 'accepted' || job.status === 'in_progress';
  const isBusy = (a: string) => busy?.action === a;

  const openCancel = () => {
    clearMessages();
    setCancelFor(r.id);
  };
  const handleCancel = async (reason: CancelReason) => {
    if (await dropOut(reason)) setCancelFor(null);
  };
  // Completing needs proof: photos + a note, on their own screen.
  const askComplete = () => {
    clearMessages();
    router.push(ROUTES.completeJob);
  };
  const report = reports.data?.[0] ?? job.report ?? null;
  const who = requesterName(r, 'The requester');
  const teammates = teammatesLabel(team, myId);
  const findNew = () => {
    clearJob();
    router.navigate(ROUTES.home);
  };

  return (
    <Screen padded={false} backgroundClassName="bg-paper">
      <ScrollView contentContainerClassName="gap-3 px-5 pb-8">
        <Header title="Activity" />
        {!!notice && <Banner tone="info" text={notice} onDismiss={clearMessages} />}
        {!!error && <Banner tone="error" text={error} onDismiss={clearMessages} />}

        <View className="rounded-2xl border border-line bg-white p-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-bold" style={{ color: cat.accent }}>
              {cat.label}
            </Text>
            <View className="flex-row items-center gap-1.5">
              <PriorityTag priority={priority} />
              <StatusPill status={job.status} />
            </View>
          </View>

          <View
            className="mt-2 h-[120px] items-center justify-center overflow-hidden rounded-xl"
            style={{ backgroundColor: cat.soft }}
          >
            {photo ? (
              <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} />
            ) : (
              <Text className="text-4xl">{emoji}</Text>
            )}
          </View>

          <View className="mt-2 flex-row items-center gap-3 rounded-xl p-3" style={{ backgroundColor: cat.soft }}>
            <View className="h-10 w-10 items-center justify-center rounded-full bg-ink">
              <Text className="font-bold text-white">{requesterName(r, '?')[0]?.toUpperCase()}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-sm font-bold text-ink">{requesterName(r, 'Requester')}</Text>
              <Text className="text-xs text-ink-soft">{text}</Text>
            </View>
          </View>

          {(r.bloodGroupNeeded || r.hospitalName) && (
            <Text className="mt-2 text-xs font-bold text-clay">
              {[r.bloodGroupNeeded && `Blood group ${r.bloodGroupNeeded}`, r.hospitalName]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          )}
          <View className="mt-2 flex-row items-center gap-1">
            <MapPin size={13} color={brand.inkSoft} />
            <Text className="flex-1 text-xs text-ink-soft" numberOfLines={2}>
              {[r.address, distance].filter(Boolean).join(' · ') || 'Location shared on the map'}
            </Text>
          </View>

          {active && !!teammates && (
            <View className="mt-3 flex-row items-center gap-2 rounded-xl bg-teal-soft px-3 py-2.5">
              <Users size={14} color={brand.teal} />
              <Text className="flex-1 text-xs font-semibold text-teal">
                Team job with {teammates}. When the work is done, one of you submits the report for
                everyone.
              </Text>
            </View>
          )}

          {active && job.waitingForOthers && (
            <View className="mt-3 flex-row items-center gap-2 rounded-xl bg-marigold-soft px-3 py-2.5">
              <Clock size={14} color="#8a5c1e" />
              <Text className="flex-1 text-xs font-semibold" style={{ color: '#8a5c1e' }}>
                Waiting for more volunteers, or for {requesterName(r, 'the requester')} to confirm. You can start
                once it&apos;s confirmed.
              </Text>
            </View>
          )}

          {active && (
            <View className="mt-4 gap-2.5">
              {job.status === 'accepted' ? (
                <ActionButton
                  label="Start helping"
                  loadingLabel="Starting…"
                  icon={Play}
                  size="lg"
                  loading={isBusy('start')}
                  disabled={!!busy || job.waitingForOthers}
                  onPress={start}
                />
              ) : (
                <ActionButton
                  label="Mark as complete"
                  icon={CheckCircle2}
                  variant="success"
                  size="lg"
                  disabled={!!busy}
                  onPress={askComplete}
                />
              )}
              <View className="flex-row gap-2.5">
                <ActionButton
                  flex={1}
                  label="Navigate"
                  icon={Navigation}
                  variant="primarySoft"
                  onPress={() => openDirections(r)}
                />
                {job.status === 'accepted' && (
                  <ActionButton
                    flex={1}
                    label="Complete"
                    icon={CheckCircle2}
                    variant="successSoft"
                    disabled={!!busy || job.waitingForOthers}
                    onPress={askComplete}
                  />
                )}
              </View>
              {/* Once help has started, the volunteer can't back out. */}
              {job.status !== 'in_progress' && (
                <ActionButton
                  label="Cancel my help"
                  icon={X}
                  variant="dangerSoft"
                  disabled={!!busy}
                  onPress={openCancel}
                />
              )}
            </View>
          )}

          {job.status === 'completed' && (
            <Text className="mt-3 text-center text-sm font-semibold text-leaf">
              Thank you! You helped {requesterName(r, 'someone nearby')} 🎉
            </Text>
          )}
        </View>

        {done && report && <MyReportCard report={report} who={who} myId={myId} />}

        {done && (
          <View className="flex-row gap-2.5">
            <ActionButton flex={1} label="My reviews" icon={Star} variant="outline" onPress={() => router.navigate(ROUTES.impact)} />
            <ActionButton flex={1} label="New requests" icon={Home} variant="primary" onPress={findNew} />
          </View>
        )}

        <ChatEntryCard
          requestId={r.id}
          title={`Chat with ${requesterName(r, 'the requester')}`}
          hint="Let them know you're on the way"
          accent={brand.teal}
          readOnly={!active}
        />
      </ScrollView>

      <CancelReasonSheet
        visible={job.status === 'accepted' && cancelFor === r.id}
        title="Can’t help anymore?"
        description="That’s okay. Tell us why, and we’ll let the requester know you can’t make it."
        reasons={VOLUNTEER_CANCEL_REASONS}
        confirmLabel="Cancel my help"
        keepLabel="Keep helping"
        busy={isBusy('dropOut')}
        error={error}
        onClose={() => setCancelFor(null)}
        onConfirm={handleCancel}
      />
    </Screen>
  );
}
