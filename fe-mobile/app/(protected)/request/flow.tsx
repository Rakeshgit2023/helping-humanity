import { router } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Screen } from '@/components/ui/Screen';
import { ROUTES, requestFormRoute } from '@/constants/routes';
import { RaisedStage } from '@/features/request/components/RaisedStage';
import { RaisingStage } from '@/features/request/components/RaisingStage';
import { SearchingStage } from '@/features/request/components/SearchingStage';
import type { CancelReason } from '@/features/request/constants/cancelReasons';
import { useRequestStore } from '@/features/request/store/requestStore';

/** One screen, three stages: raising → raised → searching. The store says which. */
export default function RequestFlowScreen() {
  const {
    request,
    draft,
    error,
    actionError,
    busy,
    stage,
    setStage,
    startSearch,
    proceed,
    cancel,
    retry,
    clearActionError,
  } = useRequestStore();

  // raising → raised: wait until the server replied AND the animation had time to play.
  useEffect(() => {
    if (stage !== 'raising' || !request) return;
    const t = setTimeout(() => setStage('raised'), 1700);
    return () => clearTimeout(t);
  }, [stage, request, setStage]);

  // This screen sits on top of the tabs: close it and land on the given tab.
  // Several things can ask to close at once (e.g. Cancel clears the request, which also
  // trips the "empty" effect). Only the first one may pop, or the second POP_TO_TOP
  // reaches a stack that has nothing left to pop.
  const closing = useRef(false);
  const closeTo = useCallback((href: typeof ROUTES.home | typeof ROUTES.activity) => {
    if (closing.current) return;
    closing.current = true;
    setStage(null);
    if (router.canDismiss()) router.dismissAll(); // pop back to the tabs…
    router.navigate(href); // …then switch to the right tab
  }, [setStage]);

  const handleMinimize = useCallback(() => closeTo(ROUTES.activity), [closeTo]);

  const handleCancel = useCallback(async (reason?: CancelReason) => {
    // On failure the store keeps the request and exposes actionError on the screen.
    if (await cancel(reason)) closeTo(ROUTES.home);
  }, [cancel, closeTo]);

  const handleProceed = useCallback(async () => {
    if (await proceed()) closeTo(ROUTES.activity);
  }, [proceed, closeTo]);

  // Search is over (all slots filled, or the request closed): show the result on Activity.
  const status = request?.status;
  useEffect(() => {
    if (stage === 'searching' && status && status !== 'broadcasted') closeTo(ROUTES.activity);
  }, [stage, status, closeTo]);

  // Nothing to show (e.g. opened after the request was cleared): go back to Home.
  const empty = !request && !draft;
  useEffect(() => {
    if (empty) closeTo(ROUTES.home);
  }, [empty, closeTo]);
  if (empty) return null;

  // The upload failed: keep what the user typed and let them retry or edit.
  if (error && draft) {
    return (
      <Screen backgroundClassName="bg-paper">
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-xl font-extrabold text-ink">Couldn&apos;t raise your request</Text>
          <Text className="mt-2 text-center text-sm text-ink-soft">{error}</Text>
          <Pressable
            onPress={() => retry()}
            className="mt-6 w-full items-center rounded-xl bg-teal py-3.5 active:opacity-90"
          >
            <Text className="text-base font-bold text-white">Try again</Text>
          </Pressable>
          <Pressable
            onPress={() => router.replace(requestFormRoute(draft.categoryId))}
            className="mt-2 w-full items-center rounded-xl border border-line py-3.5 active:opacity-80"
          >
            <Text className="text-base font-bold text-ink">Edit request</Text>
          </Pressable>
          <Pressable onPress={() => handleCancel()} className="mt-2 py-3">
            <Text className="text-sm font-semibold text-clay">Discard</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false} backgroundClassName={stage === 'searching' ? 'bg-white' : 'bg-paper'}>
      <View className="flex-1">
        {stage === 'raising' && <RaisingStage categoryId={(request ?? draft)!.categoryId} />}
        {stage === 'raised' && request && <RaisedStage request={request} onFind={startSearch} />}
        {stage === 'searching' && request && (
          <SearchingStage
            request={request}
            onMinimize={handleMinimize}
            onCancel={handleCancel}
            onCancelOpen={clearActionError}
            onProceed={handleProceed}
            busy={busy}
            error={actionError}
          />
        )}
      </View>
    </Screen>
  );
}
