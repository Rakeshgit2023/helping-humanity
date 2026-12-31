import { router } from 'expo-router';
import {
  CheckCircle2,
  Clock,
  Home,
  MapPinCheck,
  MessageCircle,
  Navigation,
  Play,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/ui/ActionButton';
import { Banner } from '@/components/ui/Banner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen, TAB_EDGES } from '@/components/ui/Screen';
import { Header } from '@/components/layout/Header';
import { ROUTES, chatRoute } from '@/constants/routes';
import { useTypingNames, useUnread } from '@/features/chat/store/chatStore';
import { AddressBlock, PersonRow, StepBar, TextLink } from '@/features/request/components/ActivityParts';
import { CancelReasonSheet } from '@/features/request/components/CancelReasonSheet';
import { PriorityTag, STATUS, StatusPill, type ShownStatus } from '@/features/request/components/Tags';
import { VOLUNTEER_CANCEL_REASONS, type CancelReason } from '@/features/request/constants/cancelReasons';
import { brand } from '@/theme';

import { useVolunteerStore, type VolunteerJob } from '../store/volunteerStore';
import { maskName } from '@/features/request/utils/maskName';

import { describeRequest, openDirections } from '../utils/summary';

const STEPS = ['Accepted', 'On the way', 'Arrived', 'Done'];

/** Where the job is, as shown: blue accepted → orange on the way → green arrived / done. */
function stageOf(job: VolunteerJob, arrived: boolean): ShownStatus {
  if (job.status === 'completed') return 'completed';
  if (job.status === 'in_progress') return arrived ? 'arrived' : 'in_progress';
  return 'accepted';
}
const STEP_INDEX: Partial<Record<ShownStatus, number>> = { accepted: 0, in_progress: 1, arrived: 2, completed: 3 };
const STAGE_ICON: Partial<Record<ShownStatus, LucideIcon>> = {
  accepted: Clock,
  in_progress: Navigation,
  arrived: MapPinCheck,
  completed: CheckCircle2,
};

export function VolunteerActivityScreen() {
  // A job the requester cancels is cleared from here at once; JobEndedPopup tells the volunteer.
  const { job, busy, error, notice, start, complete, dropOut, clearJob, clearMessages, markArrived } =
    useVolunteerStore();
  const arrived = useVolunteerStore((s) => !!s.job && s.arrivedIds.includes(s.job.request.id));
  const unread = useUnread(job?.request.id);
  const typing = useTypingNames(job?.request.id).length > 0;
  /** Job the reason sheet is open for. An id, so it can never carry over to another job. */
  const [cancelFor, setCancelFor] = useState<string | null>(null);
  /** Job the "complete?" confirmation is open for (same reason as above: an id, not a boolean). */
  const [completeFor, setCompleteFor] = useState<string | null>(null);

  if (!job) {
    return (
      <Screen backgroundClassName="bg-paper" edges={TAB_EDGES}>
        <Header title="Activity" />
        <EmptyState
          title="No accepted jobs yet"
          description="Accept a request from Home. Its details, directions and chat show up here."
          actionLabel="See requests near me"
          onAction={() => router.navigate(ROUTES.home)}
        />
      </Screen>
    );
  }

  const r = job.request;
  const { cat, emoji, priority, text, distance, photo } = describeRequest(r);
  const active = job.status === 'accepted' || job.status === 'in_progress';
  const stage = stageOf(job, arrived);
  const isBusy = (a: string) => busy?.action === a;
  // Names stay private during the job: only first + last letter ("A•••a").
  const them = 'the requester';
  const name = maskName(r.requesterFirstName, 'Requester');
  const openChat = () => router.push(chatRoute(r.id, r.title));

  const handleStart = async () => {
    clearMessages();
    // Only starts the job. Once started, an "Open map" button appears for directions.
    await start();
  };
  const openCancel = () => {
    clearMessages();
    setCancelFor(r.id);
  };
  const handleCancel = async (reason: CancelReason) => {
    if (await dropOut(reason)) setCancelFor(null);
  };
  const askComplete = () => {
    clearMessages();
    setCompleteFor(r.id);
  };
  const handleComplete = async () => {
    await complete();
    // Close either way: on failure the error banner explains what went wrong.
    setCompleteFor(null);
  };
  const findMore = () => {
    clearJob();
    router.navigate(ROUTES.home);
  };

  return (
    <Screen padded={false} backgroundClassName="bg-paper" edges={TAB_EDGES}>
      <ScrollView contentContainerClassName="gap-2 px-4 pb-8" showsVerticalScrollIndicator={false}>
        <Header title="Activity" />
        {!!notice && <Banner tone="info" text={notice} onDismiss={clearMessages} />}
        {!!error && <Banner tone="error" text={error} onDismiss={clearMessages} />}

        <View className="rounded-2xl border border-line bg-white p-3">
          <View className="flex-row flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <Text className="text-sm font-bold" style={{ color: cat.accent }}>
              {photo ? '' : `${emoji} `}
              {cat.label}
            </Text>
            <View className="flex-row items-center gap-1.5">
              <PriorityTag priority={priority} />
              <StatusPill status={stage} />
            </View>
          </View>

          {/* Only a real photo gets space; without one the emoji sits by the category, so the
              main button stays on screen on small phones. */}
          {!!photo && (
            <View className="mt-2 h-[100px] overflow-hidden rounded-xl" style={{ backgroundColor: cat.soft }}>
              <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} />
            </View>
          )}

          <View className="mt-2">
            <PersonRow
              name={name}
              initial={r.requesterFirstName ?? 'R'}
              line={text}
              color={brand.ink}
              soft={cat.soft}
              stageColor={STATUS[stage].color}
              stageIcon={STAGE_ICON[stage]}
            />
          </View>

          {(r.bloodGroupNeeded || r.hospitalName) && (
            <Text className="mt-2 text-xs font-bold text-clay">
              {[r.bloodGroupNeeded && `Blood group ${r.bloodGroupNeeded}`, r.hospitalName].filter(Boolean).join(' · ')}
            </Text>
          )}

          {active ? (
            <>
              <View className="mt-3">
                <AddressBlock who="the requester" address={r.address || 'Location shared on the map'} detail={distance} />
              </View>

              <View className="mt-3">
                <StepBar steps={STEPS} current={STEP_INDEX[stage] ?? 0} color={STATUS[stage].color} />
              </View>

              <View className="mt-3 flex-row items-center gap-2">
                {job.status === 'accepted' ? (
                  <ActionButton
                    pill
                    flex={1}
                    label={job.waitingForOthers ? 'Waiting for confirmation' : 'Start helping'}
                    loadingLabel="Starting…"
                    icon={job.waitingForOthers ? Clock : Play}
                    loading={isBusy('start')}
                    disabled={!!busy || job.waitingForOthers}
                    onPress={handleStart}
                  />
                ) : !arrived ? (
                  // On the way: getting there is the job now, so the map is the big button.
                  <ActionButton pill flex={1} label="Open map" icon={Navigation} onPress={() => openDirections(r)} />
                ) : (
                  <ActionButton
                    pill
                    flex={1}
                    label="Complete"
                    loadingLabel="Completing…"
                    icon={CheckCircle2}
                    variant="success"
                    loading={isBusy('complete')}
                    disabled={!!busy}
                    onPress={askComplete}
                  />
                )}
                <ActionButton
                  pill
                  iconOnly
                  label="Chat with the requester"
                  icon={MessageCircle}
                  variant="primarySoft"
                  badge={unread}
                  onPress={openChat}
                />
              </View>

              {job.status === 'in_progress' && !arrived && (
                <View className="mt-2">
                  <ActionButton pill label="I’ve arrived" icon={MapPinCheck} variant="warning" onPress={markArrived} />
                </View>
              )}

              {/* What's happening now, in the stage's colour. */}
              {job.status === 'in_progress' && (
                <Text className="mt-2 text-center text-xs font-bold" style={{ color: STATUS[stage].color }}>
                  {arrived
                    ? `Arrived · ${them} has been told. Tap Complete when you’re done.`
                    : `On the way · ${them} can see you’ve started.`}
                </Text>
              )}
              {arrived && (
                <TextLink label="Directions again" icon={Navigation} onPress={() => openDirections(r)} />
              )}

              {job.status === 'accepted' && job.waitingForOthers ? (
                <Text className="mt-2 text-center text-xs text-ink-soft">
                  The requester may wait for more volunteers. We’ll notify you the moment you can start.
                </Text>
              ) : typing ? (
                <Text className="mt-2 text-center text-xs font-semibold text-leaf">The requester is typing…</Text>
              ) : null}
            </>
          ) : (
            <View className="mt-3 gap-1">
              <Text className="text-center text-sm font-semibold text-leaf">
                You made a difference 🎉 Thank you for helping {them}.
              </Text>
              <TextLink label="View chat" icon={MessageCircle} onPress={openChat} />
              <ActionButton pill label="Find more people to help" icon={Home} onPress={findMore} />
            </View>
          )}
        </View>

        {/* Once help has started, the volunteer can't back out. */}
        {job.status === 'accepted' && (
          <TextLink label="Can’t make it?" icon={X} color={brand.clay} disabled={!!busy} onPress={openCancel} />
        )}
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

      <ConfirmDialog
        visible={active && completeFor === r.id}
        title="Is the help done?"
        message={`We’ll let ${them} know and close this request.`}
        confirmLabel="Yes, it’s done"
        cancelLabel="Not yet"
        variant="success"
        busy={isBusy('complete')}
        onCancel={() => setCompleteFor(null)}
        onConfirm={handleComplete}
      />
    </Screen>
  );
}
