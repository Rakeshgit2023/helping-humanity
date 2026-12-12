import { ChevronDown, Search, Users, X } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { ActionButton } from '@/components/ui/ActionButton';
import { brand } from '@/theme';

import { requesterCancelReasons, type CancelReason } from '../constants/cancelReasons';
import { CATEGORY_DEFAULTS, getCategory } from '../constants/request.constants';
import { useElapsed } from '../hooks/useElapsed';
import { formatClock, getSearchState, volunteersFoundLabel } from '../hooks/useSearchState';
import type { HelpRequest } from '../types/request.types';
import { AnimatedDots } from './AnimatedDots';
import { CancelReasonSheet } from './CancelReasonSheet';
import { RadarMap, SearchProgressBar } from './RadarMap';

interface SearchingStageProps {
  request: HelpRequest;
  onMinimize: () => void;
  onCancel: (reason: CancelReason) => void;
  /** The reason sheet is opening: drop any earlier error so it starts clean. */
  onCancelOpen: () => void;
  onProceed: () => void;
  /** A proceed/cancel call is in flight. */
  busy: boolean;
  /** Last API error (search/proceed/cancel), shown inline. */
  error: string | null;
}

export function SearchingStage({
  request,
  onMinimize,
  onCancel,
  onCancelOpen,
  onProceed,
  busy,
  error,
}: SearchingStageProps) {
  const cat = getCategory(request.categoryId);
  const emoji = CATEGORY_DEFAULTS[request.categoryId]?.emoji ?? '📍';
  const elapsed = useElapsed(request.searchStartedAt);
  const { step, stepIndex, stepCount, radius, dots, nearby, notified, closest } =
    getSearchState(request);
  const [cancelOpen, setCancelOpen] = useState(false);

  const stats = [
    { v: String(notified), l: 'Notified' },
    { v: String(nearby), l: 'Nearby' },
    { v: closest, l: 'Closest' },
  ];

  return (
    <View className="flex-1 bg-white">
      <View>
        <RadarMap
          accent={cat.accent}
          emoji={emoji}
          clock={formatClock(elapsed)}
          dots={dots}
          height={300}
          big
        />
        <Pressable
          onPress={onMinimize}
          accessibilityLabel="Minimise"
          className="absolute bottom-6 left-3 h-9 w-9 items-center justify-center rounded-full bg-white"
        >
          <ChevronDown size={18} color={brand.ink} />
        </Pressable>
        <View className="absolute bottom-6 right-3 rounded-full bg-ink px-2.5 py-1">
          <Text className="text-xs font-bold text-white">Radius {radius}</Text>
        </View>
      </View>
      <SearchProgressBar accent={cat.accent} />

      <ScrollView
        className="-mt-3 flex-1 rounded-t-3xl bg-white px-4 pt-3"
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="mb-3 h-1 w-10 self-center rounded-full bg-line" />

        <View className="mb-3 flex-row items-center justify-center gap-2 rounded-xl bg-paper py-2.5">
          {nearby === 0 ? (
            <ActivityIndicator size="small" color={brand.inkSoft} />
          ) : (
            <Users size={16} color={cat.accent} />
          )}
          <Animated.Text
            key={nearby}
            entering={FadeIn.duration(250)}
            className="text-base font-extrabold text-ink"
          >
            {volunteersFoundLabel(nearby)}
          </Animated.Text>
        </View>

        <Animated.View key={step.text} entering={FadeIn.duration(250)}>
          <Text className="text-lg font-extrabold text-ink">
            {step.text}
            <AnimatedDots />
          </Text>
        </Animated.View>
        <Text className="mt-0.5 text-sm text-ink-soft">{step.sub}</Text>

        <View className="mt-3 flex-row gap-1.5">
          {Array.from({ length: stepCount }, (_, i) => (
            <View key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
              <View
                className="h-full rounded-full"
                style={{ width: i <= stepIndex ? '100%' : '0%', backgroundColor: cat.accent }}
              />
            </View>
          ))}
        </View>

        <View className="mt-4 flex-row gap-2">
          {stats.map((s) => (
            <View key={s.l} className="flex-1 items-center rounded-xl bg-paper py-2">
              <Text className="text-base font-extrabold text-ink">{s.v}</Text>
              <Text className="text-xs text-ink-soft">{s.l}</Text>
            </View>
          ))}
        </View>

        <View
          className="mt-4 flex-row items-center gap-2 rounded-xl px-3 py-2.5"
          style={{ backgroundColor: cat.soft }}
        >
          <Text className="text-lg">{emoji}</Text>
          <Text className="flex-1 text-xs text-ink">
            <Text className="font-bold">#{request.shortId}</Text> · {cat.label} ·{' '}
            <Text className="text-ink-soft">{request.description}</Text>
          </Text>
        </View>

        {!!error && (
          <Text className="mt-3 text-center text-xs font-semibold text-clay">{error}</Text>
        )}

        {request.accepted.length > 0 && (
          <Text className="mt-4 text-center text-xs text-ink-soft">
            {request.accepted.length} of {request.totalVolunteersNeeded} volunteers accepted
          </Text>
        )}
        <View className="mt-4 gap-2.5">
          {request.accepted.length > 0 ? (
            <ActionButton
              label="Proceed with volunteers"
              loadingLabel="Confirming…"
              icon={Users}
              variant="success"
              size="lg"
              loading={busy && !cancelOpen}
              disabled={busy}
              onPress={onProceed}
            />
          ) : null}
          <ActionButton
            label="Keep searching"
            icon={Search}
            variant={request.accepted.length > 0 ? 'primarySoft' : 'primary'}
            size={request.accepted.length > 0 ? 'md' : 'lg'}
            onPress={onMinimize}
          />
          <ActionButton
            label="Cancel request"
            icon={X}
            variant="dangerSoft"
            disabled={busy}
            onPress={() => {
              onCancelOpen();
              setCancelOpen(true);
            }}
          />
        </View>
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
        error={error}
        onClose={() => setCancelOpen(false)}
        onConfirm={onCancel}
      />
    </View>
  );
}
