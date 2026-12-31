import { router } from 'expo-router';
import { Check, MessageCircle, RotateCcw, Users, X } from 'lucide-react-native';
import { useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/ui/ActionButton';
import { Banner } from '@/components/ui/Banner';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen, TAB_EDGES } from '@/components/ui/Screen';
import { Header } from '@/components/layout/Header';
import { ROUTES, chatRoute } from '@/constants/routes';
import { useTypingNames, useUnread } from '@/features/chat/store/chatStore';
import { brand } from '@/theme';

import { TextLink } from '../components/ActivityParts';
import { CancelReasonSheet } from '../components/CancelReasonSheet';
import { SearchingCompact } from '../components/SearchingCompact';
import { PriorityTag, StatusPill } from '../components/Tags';
import { VolunteerList } from '../components/VolunteerList';
import { requesterCancelReasons, type CancelReason } from '../constants/cancelReasons';
import { CATEGORY_DEFAULTS, getCategory } from '../constants/request.constants';
import { useRequestStore } from '../store/requestStore';

export function UserActivityScreen() {
  const { request, setStage, proceed, cancel, finish, busy, actionError, clearActionError } =
    useRequestStore();
  /** Request the reason sheet is open for. An id, so it can never carry over to another request. */
  const [cancelFor, setCancelFor] = useState<string | null>(null);
  const unread = useUnread(request?.id);
  const typingNames = useTypingNames(request?.id);

  if (!request) {
    return (
      <Screen backgroundClassName="bg-paper" edges={TAB_EDGES}>
        <Header title="Activity" />
        <EmptyState
          title="No active requests yet"
          description="Raise one from Home. You can follow it live here: who accepted, when they set off, and chat."
          actionLabel="Ask for help"
          onAction={() => router.navigate(ROUTES.home)}
        />
      </Screen>
    );
  }

  const cat = getCategory(request.categoryId);
  const searching = request.status === 'broadcasted';
  const active = searching || request.status === 'accepted' || request.status === 'in_progress';
  const completed = request.status === 'completed';
  // Once a volunteer has started helping, the requester can't cancel any more.
  const canCancel = searching || request.status === 'accepted';
  const n = request.accepted.length;
  const team = n > 1 || request.totalVolunteersNeeded > 1;
  // Same privacy as the volunteer card: the name shows only once that volunteer is done.
  const only = request.accepted[0];
  const firstName =
    only && (only.state === 'done' || request.status === 'completed') ? only.name.split(' ')[0] : 'your volunteer';

  const expand = () => {
    setStage('searching');
    router.push(ROUTES.requestFlow);
  };
  const openCancel = () => {
    clearActionError();
    setCancelFor(request.id);
  };
  const cancelOpen = canCancel && cancelFor === request.id;

  // Chat opens as soon as someone accepts, and stays readable after the request ends.
  const canChat = n > 0;
  const openChat = () => router.push(chatRoute(request.id, request.title));
  const chatLabel =
    typingNames.length > 0
      ? `${team ? 'A volunteer' : 'Your volunteer'} is typing…`
      : unread > 0
        ? `${unread} new message${unread > 1 ? 's' : ''}`
        : team
          ? 'Open team chat'
          : `Chat with ${firstName}`;
  const canConfirm = searching && n > 0;

  const handleProceed = () => void proceed();
  const handleCancel = (reason: CancelReason) => void cancel(reason);
  const startOver = () => {
    finish();
    router.navigate(ROUTES.home);
  };

  return (
    <Screen padded={false} backgroundClassName="bg-paper" edges={TAB_EDGES}>
      <ScrollView contentContainerClassName="gap-2 px-4 pb-8" showsVerticalScrollIndicator={false}>
        <Header title="Activity" />
        {!!actionError && <Banner tone="error" text={actionError} onDismiss={clearActionError} />}

        <View className="rounded-2xl border border-line bg-white p-3">
          {/* Wraps the tags under the category on narrow phones instead of cutting text off. */}
          <View className="flex-row flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <Text className="text-sm font-bold" style={{ color: cat.accent }}>
              {request.photos[0] ? '' : `${CATEGORY_DEFAULTS[request.categoryId]?.emoji ?? '📍'} `}
              {cat.label}
            </Text>
            <View className="flex-row items-center gap-1.5">
              <PriorityTag priority={request.priority} />
              <StatusPill
              status={
                request.status === 'in_progress' && request.accepted.some((a) => a.state === 'arrived')
                  ? 'arrived'
                  : request.status
              }
            />
            </View>
          </View>

          {/* Only a real photo gets space; without one the emoji sits by the category. */}
          {!!request.photos[0] && (
            <View className="relative mt-2 h-[100px] overflow-hidden rounded-xl" style={{ backgroundColor: cat.soft }}>
              <Image source={{ uri: request.photos[0].uri }} style={{ width: '100%', height: '100%' }} />
              {request.photos.length > 1 && (
                <View className="absolute bottom-1.5 right-1.5 rounded-full bg-white/90 px-1.5 py-0.5">
                  <Text className="text-[10px] font-bold text-ink">+{request.photos.length - 1} photo</Text>
                </View>
              )}
            </View>
          )}

          <Text className="mt-2 text-sm text-ink">{request.description || request.title}</Text>
          {request.bloodGroup && (
            <Text className="mt-1 text-xs font-bold text-clay">Blood group: {request.bloodGroup}</Text>
          )}

          <VolunteerList request={request} />

          {/* What happens next, in one line, only when the chips don't say it already. */}
          {canConfirm && (
            <Text className="mt-3 text-xs text-ink-soft">Go ahead with who has accepted, or wait for more.</Text>
          )}
          {request.status === 'cancelled' && (
            <Text className="mt-3 text-xs text-ink-soft">This request was cancelled. You can ask again any time.</Text>
          )}
          {request.status === 'expired' && (
            <Text className="mt-3 text-xs text-ink-soft">
              Nobody was free in time. Try again, maybe with a wider area.
            </Text>
          )}
          {completed && (
            <Text className="mt-3 text-center text-sm font-semibold text-leaf">
              All done 🎉 We hope everything went well.
            </Text>
          )}

          {(canConfirm || (canChat && active) || !active) && (
            <View className="mt-3 gap-2">
              {canConfirm && (
                <ActionButton
                  pill
                  label={`Confirm ${n} volunteer${n === 1 ? '' : 's'}`}
                  loadingLabel="Confirming…"
                  icon={Users}
                  variant="success"
                  loading={busy && !cancelOpen}
                  disabled={busy}
                  onPress={handleProceed}
                />
              )}
              {canChat && active && (
                <ActionButton
                  pill
                  label={chatLabel}
                  icon={MessageCircle}
                  variant={canConfirm ? 'primarySoft' : 'primary'}
                  badge={unread}
                  onPress={openChat}
                />
              )}
              {!active && (
                <ActionButton
                  pill
                  label={completed ? 'Done' : 'Ask for help again'}
                  icon={completed ? Check : RotateCcw}
                  variant={completed ? 'success' : 'primary'}
                  onPress={startOver}
                />
              )}
            </View>
          )}
          {!active && canChat && (
            <TextLink label="View chat" icon={MessageCircle} onPress={openChat} />
          )}

          {searching && request.searchStartedAt && <SearchingCompact request={request} onExpand={expand} />}
        </View>

        {canCancel && (
          <TextLink label="Cancel request" icon={X} color={brand.clay} disabled={busy} onPress={openCancel} />
        )}
      </ScrollView>

      <CancelReasonSheet
        visible={cancelOpen}
        title="Cancel this request?"
        description={
          n > 0
            ? 'Volunteers who accepted will be released. Please tell us why.'
            : 'Volunteers will stop seeing it. Please tell us why.'
        }
        reasons={requesterCancelReasons(n > 0)}
        confirmLabel="Cancel request"
        keepLabel="Keep my request"
        busy={busy}
        error={actionError}
        onClose={() => setCancelFor(null)}
        onConfirm={handleCancel}
      />
    </Screen>
  );
}
