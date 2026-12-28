import { router } from 'expo-router';
import { Modal, Pressable, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { ActionButton } from '@/components/ui/ActionButton';
import { ROUTES } from '@/constants/routes';
import { useVolunteerStore } from '@/features/volunteer/store/volunteerStore';
import { brand } from '@/theme';

import { highlightOf, RATING_LABELS } from '../constants/review.constants';
import { StarRating } from './StarRating';

/** Volunteer: pops over any tab the moment a requester reviews their work. */
export function ReviewReceivedPopup() {
  const e = useVolunteerStore((s) => s.newReview);
  const dismiss = useVolunteerStore((s) => s.dismissNewReview);
  const endedJob = useVolunteerStore((s) => s.endedJob);
  const incomingOpen = useVolunteerStore((s) => !!s.popupId);

  // Never stack two modals: the "cancelled" / "new request" pop-ups go first, this waits.
  if (!e || endedJob || incomingOpen) return null;

  const ok = e.review.satisfied;
  const who = e.reviewer.firstName || 'The requester';

  const seeAll = () => {
    dismiss();
    router.navigate(ROUTES.impact);
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={dismiss}>
      <Pressable className="flex-1 items-center justify-center bg-black/50 px-6" onPress={dismiss}>
        <Pressable
          className="w-full max-w-sm items-center rounded-3xl bg-white p-5"
          onPress={() => {}}
          accessibilityViewIsModal
        >
          <Animated.View
            entering={ZoomIn.springify().damping(12)}
            className="h-16 w-16 items-center justify-center rounded-full"
            style={{ backgroundColor: ok ? brand.leafSoft : brand.marigoldSoft }}
          >
            <Text className="text-3xl">{ok ? '🎉' : '💡'}</Text>
          </Animated.View>
          <Text
            className="mt-3 text-center text-lg font-extrabold text-ink"
            accessibilityRole="header"
          >
            {ok ? `${who} confirmed your work!` : `${who} left feedback`}
          </Text>
          <Text className="mt-0.5 text-center text-xs text-ink-soft" numberOfLines={1}>
            {e.requestTitle}
          </Text>

          <View className="mt-3 items-center gap-1">
            <StarRating value={e.review.rating} size={28} gap={6} />
            <Text className="text-sm font-bold text-ink">{RATING_LABELS[e.review.rating]}</Text>
          </View>

          {e.review.highlights.length > 0 && (
            <View className="mt-3 flex-row flex-wrap justify-center gap-1.5">
              {e.review.highlights.map((id) => {
                const h = highlightOf(id);
                return h ? (
                  <View key={id} className="rounded-full bg-paper px-2.5 py-1">
                    <Text className="text-xs font-semibold text-ink">
                      {h.emoji} {h.label}
                    </Text>
                  </View>
                ) : null;
              })}
            </View>
          )}

          {!!e.review.comment && (
            <Text className="mt-3 text-center text-sm italic text-ink">“{e.review.comment}”</Text>
          )}

          <View className="mt-4 w-full flex-row items-center justify-center gap-1.5 rounded-xl bg-paper py-2">
            <Text className="text-xs text-ink-soft">Your rating is now</Text>
            <Text className="text-xs font-extrabold text-ink">
              ★ {e.ratingAvg.toFixed(1)} ({e.ratingCount})
            </Text>
          </View>

          <View className="mt-4 w-full flex-row gap-2.5">
            <ActionButton flex={1} label="All reviews" variant="outline" onPress={seeAll} />
            <ActionButton
              flex={1}
              label={ok ? 'Awesome' : 'Got it'}
              variant={ok ? 'success' : 'primary'}
              onPress={dismiss}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
