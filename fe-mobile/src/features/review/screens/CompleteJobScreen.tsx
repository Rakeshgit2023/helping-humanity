import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ArrowLeft, CheckCircle2, ShieldCheck, Users } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/ui/ActionButton';
import { Banner } from '@/components/ui/Banner';
import { Screen } from '@/components/ui/Screen';
import type { RequestPhoto } from '@/features/request/types/request.types';
import { useVolunteerStore } from '@/features/volunteer/store/volunteerStore';
import { describeRequest, requesterName } from '@/features/volunteer/utils/summary';
import { useAuthStore } from '@/store/authStore';
import { brand } from '@/theme';

import { FormSection } from '../components/FormSection';
import { ProofPhotoPicker } from '../components/ProofPhotoPicker';
import { refreshReviews, useJobTeam } from '../hooks/useReviews';
import { teammatesLabel } from '../utils/team';
import { MAX_REPORT_PHOTOS, REPORT_NOTE_MAX, REPORT_NOTE_MIN } from '../constants/review.constants';

/** Quick starters for the note — tap to add, then edit. */
const NOTE_STARTERS = [
  'Reached the location',
  'Handed over safely',
  'Requester was present',
  'Situation resolved',
];

/**
 * Volunteer's "Mark as complete": proof photos + what they did. Sent to the requester,
 * who reviews it — the job only counts as verified once they're satisfied.
 */
export function CompleteJobScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const job = useVolunteerStore((s) => s.job);
  const busy = useVolunteerStore((s) => s.busy?.action === 'complete');
  const error = useVolunteerStore((s) => s.error);
  const complete = useVolunteerStore((s) => s.complete);
  const clearMessages = useVolunteerStore((s) => s.clearMessages);
  const myId = useAuthStore((s) => s.user?.id);
  const team = useJobTeam(job?.request.id);

  const [photos, setPhotos] = useState<RequestPhoto[]>([]);
  const [note, setNote] = useState('');

  const active = job && (job.status === 'accepted' || job.status === 'in_progress');

  // Submitted (job → completed), or the job ended meanwhile (requester cancelled): go back.
  // The only exit after a successful submit — submit() itself doesn't navigate.
  useEffect(() => {
    if (!active && !busy) router.back();
  }, [active, busy]);

  // Leaving: drop a stale error, but keep notices ("Vikram submitted for your team") for Activity.
  useEffect(() => () => useVolunteerStore.setState({ error: null }), []);

  if (!job) return null;

  const r = job.request;
  const { cat, text } = describeRequest(r);
  const Icon = cat.icon;
  const who = requesterName(r, 'The requester');
  const trimmed = note.trim();
  const noteOk = trimmed.length >= REPORT_NOTE_MIN;
  const canSend = photos.length > 0 && noteOk && !busy;
  const teammates = teammatesLabel(team, myId);

  const addStarter = (s: string) =>
    setNote((cur) => {
      if (cur.includes(s)) return cur;
      const base = cur.trim();
      return (base ? `${base.replace(/[.\s]*$/, '')}. ${s}` : s).slice(0, REPORT_NOTE_MAX);
    });

  const submit = async () => {
    if (!canSend) return;
    // On failure the error banner explains why. On success the effect above goes back.
    if (await complete({ note: trimmed, photos })) void refreshReviews(queryClient); // dashboard counts
  };

  return (
    <Screen padded={false} backgroundClassName="bg-paper">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View className="flex-row items-center gap-2 border-b border-line px-3 py-3">
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            disabled={busy}
            accessibilityLabel="Back"
          >
            <ArrowLeft size={22} color={brand.ink} />
          </Pressable>
          <Text className="text-base font-bold text-ink">Complete this job</Text>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerClassName="gap-5 p-4"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View
            className="flex-row items-center gap-3 rounded-2xl p-3"
            style={{ backgroundColor: cat.soft }}
          >
            <View className="h-10 w-10 items-center justify-center rounded-full bg-white">
              <Icon size={19} color={cat.accent} />
            </View>
            <View className="flex-1">
              <Text className="text-xs font-bold" style={{ color: cat.accent }}>
                {cat.label} · for {requesterName(r, 'the requester')}
              </Text>
              <Text className="text-sm text-ink" numberOfLines={2}>
                {text}
              </Text>
            </View>
          </View>

          {teammates && (
            <View className="flex-row gap-3 rounded-2xl border-2 border-teal/30 bg-teal-soft p-3.5">
              <Users size={20} color={brand.teal} />
              <View className="flex-1">
                <Text className="text-sm font-extrabold text-teal">
                  You’re submitting for the whole team
                </Text>
                <Text className="mt-0.5 text-xs leading-5 text-ink">
                  One report covers you and <Text className="font-bold">{teammates}</Text>. Their
                  job completes too, and {who}’s rating counts for all of you — so only one of you
                  needs to send it.
                </Text>
              </View>
            </View>
          )}

          <FormSection
            step={1}
            title="Proof photos"
            done={photos.length > 0}
            hint={`${photos.length}/${MAX_REPORT_PHOTOS}`}
          >
            <Text className="mb-2.5 text-xs text-ink-soft">
              Show the finished work — the delivered items, the rescued animal, the donation
              receipt.
            </Text>
            <ProofPhotoPicker
              photos={photos}
              onChange={setPhotos}
              accent={cat.accent}
              soft={cat.soft}
            />
          </FormSection>

          <FormSection
            step={2}
            title="What did you do?"
            done={noteOk}
            hint={`${note.length}/${REPORT_NOTE_MAX}`}
          >
            <TextInput
              value={note}
              onChangeText={setNote}
              maxLength={REPORT_NOTE_MAX}
              multiline
              placeholder="e.g. Picked up the food from the hotel and delivered it to the shelter on MG Road."
              placeholderTextColor={brand.inkSoft}
              className="min-h-[110px] rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink"
              style={{ textAlignVertical: 'top' }}
            />
            <View className="mt-2 flex-row flex-wrap gap-1.5">
              {NOTE_STARTERS.map((s) => (
                <Pressable
                  key={s}
                  onPress={() => addStarter(s)}
                  className="rounded-full border border-line bg-white px-2.5 py-1 active:opacity-70"
                >
                  <Text className="text-xs font-semibold text-ink-soft">+ {s}</Text>
                </Pressable>
              ))}
            </View>
            {!noteOk && trimmed.length > 0 && (
              <Text className="mt-1.5 text-xs text-ink-soft">
                {REPORT_NOTE_MIN - trimmed.length} more character
                {REPORT_NOTE_MIN - trimmed.length === 1 ? '' : 's'}
              </Text>
            )}
          </FormSection>

          <View className="flex-row gap-3 rounded-2xl border border-line bg-white p-3.5">
            <ShieldCheck size={20} color={brand.leaf} />
            <Text className="flex-1 text-xs leading-5 text-ink-soft">
              <Text className="font-bold text-ink">{who}</Text> will check your photos and rate{' '}
              {teammates ? 'your team' : 'your help'}. The job counts as{' '}
              <Text className="font-bold text-leaf">verified complete</Text> once they confirm it
              {teammates ? ' — for every one of you' : ''}. You’re free to take new requests right
              after you submit.
            </Text>
          </View>

          {!!error && <Banner tone="error" text={error} onDismiss={clearMessages} />}
        </ScrollView>

        <View
          className="border-t border-line bg-white px-4 pt-3"
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
        >
          <ActionButton
            label="Submit for review"
            loadingLabel="Uploading proof…"
            icon={CheckCircle2}
            variant="success"
            size="lg"
            loading={busy}
            disabled={!canSend}
            onPress={submit}
          />
          {!canSend && !busy && (
            <Text className="mt-2 text-center text-xs text-ink-soft">
              {photos.length === 0 ? 'Add at least one photo' : 'Describe what you did'} to submit
            </Text>
          )}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
