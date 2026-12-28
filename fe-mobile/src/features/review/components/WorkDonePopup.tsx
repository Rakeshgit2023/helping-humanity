import { router, usePathname } from 'expo-router';
import { ClipboardCheck } from 'lucide-react-native';
import { useEffect } from 'react';
import { Image, Modal, Pressable, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { create } from 'zustand';

import { ActionButton } from '@/components/ui/ActionButton';
import { reviewWorkRoute } from '@/constants/routes';

import { usePendingReviews } from '../hooks/useReviews';
import { hasOrHave, teamLabel } from '../utils/team';

/** Reports this popup was already shown for in this app session (so it pops once each). */
const useSeen = create<{ ids: string[]; see: (id: string) => void }>((set) => ({
  ids: [],
  see: (id) => set((s) => (s.ids.includes(id) ? s : { ids: [...s.ids, id] })),
}));

/**
 * Requester: "Vikram has completed the work" — pops over any tab for each work report that
 * still needs their review (live, after reconnecting, or on opening the app). Not shown when
 * they're already on Activity, where the review card is.
 */
export function WorkDonePopup() {
  const { owed } = usePendingReviews();
  const seen = useSeen((s) => s.ids);
  const see = useSeen((s) => s.see);
  const pathname = usePathname();
  // On Activity (the review cards) or already in the review form: don't pop over it.
  const onActivity = pathname.includes('activity') || pathname.includes('job/review');

  const next = owed.find((r) => !seen.includes(r.id));
  const owedIds = owed.map((r) => r.id).join(',');

  // Already looking at the review cards: count them as seen.
  useEffect(() => {
    if (onActivity && owedIds) owedIds.split(',').forEach(see);
  }, [onActivity, owedIds, see]);

  if (!next || onActivity) return null;

  const more = owed.filter((r) => !seen.includes(r.id)).length - 1;
  const later = () => owed.forEach((r) => see(r.id));
  const reviewNow = () => {
    later();
    router.push(reviewWorkRoute(next));
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={later}>
      <Pressable className="flex-1 items-center justify-center bg-black/50 px-6" onPress={later}>
        <Pressable
          className="w-full max-w-sm overflow-hidden rounded-3xl bg-white"
          onPress={() => {}}
          accessibilityViewIsModal
        >
          {next.photos[0] ? (
            <Image source={{ uri: next.photos[0] }} style={{ width: '100%', height: 170 }} />
          ) : (
            <View className="h-24 items-center justify-center bg-leaf-soft">
              <Text className="text-4xl">✅</Text>
            </View>
          )}
          <View className="items-center p-5">
            <Animated.View
              entering={ZoomIn.springify().damping(12)}
              className="-mt-11 h-12 w-12 items-center justify-center rounded-full border-4 border-white bg-leaf"
            >
              <ClipboardCheck size={20} color="#fff" />
            </Animated.View>
            <Text
              className="mt-2 text-center text-lg font-extrabold text-ink"
              accessibilityRole="header"
            >
              {teamLabel(next.team?.length ? next.team : [next.volunteer])}{' '}
              {hasOrHave(next.team ?? [])} completed the work
            </Text>
            <Text className="mt-0.5 text-center text-xs text-ink-soft" numberOfLines={1}>
              {next.request.title}
            </Text>
            <Text className="mt-3 text-center text-sm text-ink" numberOfLines={3}>
              “{next.note}”
            </Text>
            <Text className="mt-3 text-center text-xs text-ink-soft">
              Please check the {next.photos.length} proof photo{next.photos.length === 1 ? '' : 's'}{' '}
              and confirm it was done properly.
              {more > 0 ? ` ${more} more waiting.` : ''}
            </Text>
            <View className="mt-4 w-full flex-row gap-2.5">
              <ActionButton flex={1} label="Later" variant="outline" onPress={later} />
              <ActionButton flex={1} label="Review now" variant="success" onPress={reviewNow} />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
