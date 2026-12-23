import { CheckCircle2, Clock, MapPin, Navigation, Play, X } from 'lucide-react-native';
import { useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/ui/ActionButton';
import { Banner } from '@/components/ui/Banner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { Header } from '@/components/layout/Header';
import { ChatEntryCard } from '@/features/chat/components/ChatEntryCard';
import { CancelReasonSheet } from '@/features/request/components/CancelReasonSheet';
import { PriorityTag, StatusPill } from '@/features/request/components/Tags';
import { VOLUNTEER_CANCEL_REASONS, type CancelReason } from '@/features/request/constants/cancelReasons';
import { brand } from '@/theme';

import { useVolunteerStore } from '../store/volunteerStore';
import { describeRequest, openDirections, requesterName } from '../utils/summary';

export function VolunteerActivityScreen() {
  // A job the requester cancels is cleared from here at once; JobEndedPopup tells the volunteer.
  const { job, busy, error, notice, start, complete, dropOut, clearMessages } = useVolunteerStore();
  /** Job the reason sheet is open for. An id, so it can never carry over to another job. */
  const [cancelFor, setCancelFor] = useState<string | null>(null);
  /** Job the "complete?" confirmation is open for (same reason as above: an id, not a boolean). */
  const [completeFor, setCompleteFor] = useState<string | null>(null);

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
  const askComplete = () => {
    clearMessages();
    setCompleteFor(r.id);
  };
  const handleComplete = async () => {
    await complete();
    // Close either way: on failure the error banner explains what went wrong.
    setCompleteFor(null);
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
                  loadingLabel="Completing…"
                  icon={CheckCircle2}
                  variant="success"
                  size="lg"
                  loading={isBusy('complete')}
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
                    loading={isBusy('complete')}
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
            <View className="mt-4 gap-3">
              <Text className="text-center text-sm font-semibold text-leaf">
                Thank you! You helped {requesterName(r, 'someone nearby')} 🎉
              </Text>
            </View>
          )}
        </View>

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

      <ConfirmDialog
        visible={active && completeFor === r.id}
        title="Complete this request?"
        message="Are you sure you want to complete the request?"
        confirmLabel="Yes"
        cancelLabel="No"
        variant="success"
        busy={isBusy('complete')}
        onCancel={() => setCompleteFor(null)}
        onConfirm={handleComplete}
      />
    </Screen>
  );
}
