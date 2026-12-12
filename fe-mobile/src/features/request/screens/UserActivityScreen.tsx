import { router } from 'expo-router';
import { Check, ShieldCheck, Users, X } from 'lucide-react-native';
import { useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/ui/ActionButton';
import { Banner } from '@/components/ui/Banner';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { Header } from '@/components/layout/Header';
import { ROUTES } from '@/constants/routes';
import { brand } from '@/theme';

import { CancelReasonSheet } from '../components/CancelReasonSheet';
import { SearchingCompact } from '../components/SearchingCompact';
import { PriorityTag, StatusPill } from '../components/Tags';
import { requesterCancelReasons } from '../constants/cancelReasons';
import { CATEGORY_DEFAULTS, getCategory } from '../constants/request.constants';
import { useRequestStore } from '../store/requestStore';
import type { AcceptedVolunteer, HelpRequest } from '../types/request.types';

const STATUS_LINE: Partial<Record<HelpRequest['status'], string>> = {
  accepted: 'Your volunteer is on the way.',
  in_progress: 'Help is in progress.',
  completed: 'Completed — thank you for using Helping Humanity 🎉',
  cancelled: 'This request was cancelled.',
  expired: 'This request expired before anyone could help.',
};

const VOLUNTEER_STATE: Record<AcceptedVolunteer['state'], { text: string; color: string }> = {
  accepted: { text: 'On the way', color: brand.teal },
  started: { text: 'Helping now', color: brand.marigold },
  done: { text: 'Done', color: brand.leaf },
};

export function UserActivityScreen() {
  const { request, setStage, proceed, cancel, finish, busy, actionError, clearActionError } =
    useRequestStore();
  /** Request the reason sheet is open for. An id, so it can never carry over to another request. */
  const [cancelFor, setCancelFor] = useState<string | null>(null);

  if (!request) {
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

  const cat = getCategory(request.categoryId);
  const searching = request.status === 'broadcasted';
  const active = searching || request.status === 'accepted' || request.status === 'in_progress';
  const over = !active;

  const expand = () => {
    setStage('searching');
    router.push(ROUTES.requestFlow);
  };

  const openCancel = () => {
    clearActionError();
    setCancelFor(request.id);
  };
  const cancelOpen = active && cancelFor === request.id;

  return (
    <Screen padded={false} backgroundClassName="bg-paper">
      <ScrollView contentContainerClassName="gap-3 px-5 pb-8">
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
          {STATUS_LINE[request.status] && (
            <Text className="mt-2 text-sm font-semibold" style={{ color: over ? brand.leaf : brand.ink }}>
              {STATUS_LINE[request.status]}
            </Text>
          )}

          {request.accepted.length > 0 && (
            <View className="mt-3 gap-2">
              {request.accepted.map((v) => {
                const st = VOLUNTEER_STATE[v.state];
                return (
                  <View
                    key={v.id}
                    className="flex-row items-center gap-3 rounded-xl p-3"
                    style={{ backgroundColor: cat.soft }}
                  >
                    <View
                      className="h-10 w-10 items-center justify-center rounded-full"
                      style={{ backgroundColor: cat.accent }}
                    >
                      <Text className="font-bold text-white">{v.name[0]?.toUpperCase()}</Text>
                    </View>
                    <View className="flex-1 flex-row items-center gap-1">
                      <Text className="text-sm font-bold text-ink">{v.name}</Text>
                      <ShieldCheck size={13} color={brand.leaf} />
                    </View>
                    <Text className="text-xs font-bold" style={{ color: st.color }}>
                      {st.text}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {searching && request.accepted.length > 0 && (
            <>
              <Text className="mt-2 text-xs text-ink-soft">
                {request.accepted.length} of {request.totalVolunteersNeeded} volunteers accepted.
                Go ahead now, or wait for more.
              </Text>
              <View className="mt-3">
                <ActionButton
                  label="Proceed with volunteers"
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

        {active && (
          <ActionButton
            label="Cancel request"
            icon={X}
            variant="dangerSoft"
            disabled={busy}
            onPress={openCancel}
          />
        )}
        {over && (
          <ActionButton label="Done" icon={Check} size="lg" onPress={finish} />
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
