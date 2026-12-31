import { router } from 'expo-router';
import { Search, XCircle } from 'lucide-react-native';
import { Modal, Pressable, Text, View } from 'react-native';

import { ActionButton } from '@/components/ui/ActionButton';
import { ROUTES } from '@/constants/routes';
import { brand } from '@/theme';

import { useVolunteerStore, type EndedJob } from '../store/volunteerStore';

const HEADLINE: Record<EndedJob['kind'], string> = {
  cancelled: 'Request cancelled',
  expired: 'This request expired',
  removed: 'You’re no longer on this request',
};

function message(e: EndedJob) {
  if (e.kind === 'cancelled') return `${e.who} cancelled it, so there’s no need to go. Thanks for being ready to help.`;
  if (e.kind === 'expired') return 'It ran out of time before help could start. No need to go.';
  return 'This request doesn’t need you any more, so there’s no need to go.';
}

/**
 * Shown over any tab when the volunteer's accepted / started job ends without them
 * (the requester cancelled it, it expired, or they were removed). The job is already
 * cleared from Activity — this pop-up is the only place the volunteer hears about it.
 */
export function JobEndedPopup() {
  const ended = useVolunteerStore((s) => s.endedJob);
  const dismiss = useVolunteerStore((s) => s.dismissEndedJob);

  if (!ended) return null;

  const findOthers = () => {
    dismiss();
    router.navigate(ROUTES.home);
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={dismiss}>
      <Pressable className="flex-1 items-center justify-center bg-black/50 px-6" onPress={dismiss}>
        {/* Swallow taps on the card so they don't close the dialog. */}
        <Pressable
          className="w-full max-w-sm items-center rounded-3xl bg-white p-5"
          onPress={() => {}}
          accessibilityViewIsModal
        >
          <View className="h-12 w-12 items-center justify-center rounded-full bg-clay-soft">
            <XCircle size={26} color={brand.clay} />
          </View>
          <Text className="mt-3 text-center text-lg font-extrabold text-ink" accessibilityRole="header">
            {HEADLINE[ended.kind]}
          </Text>
          <Text className="mt-1.5 text-center text-sm leading-5 text-ink-soft">{message(ended)}</Text>

          {/* Which request, so a volunteer with a busy day isn't left guessing. */}
          <View className="mt-4 w-full flex-row items-center gap-2 rounded-2xl bg-paper px-3 py-2.5">
            <Text className="flex-1 text-sm font-semibold text-ink" numberOfLines={2}>
              {ended.title}
            </Text>
            <Text className="text-xs font-bold text-ink-soft">#{ended.shortId}</Text>
          </View>

          <View className="mt-5 w-full gap-1">
            <ActionButton label="Find others to help" icon={Search} size="lg" onPress={findOthers} />
            <ActionButton label="Close" variant="ghost" onPress={dismiss} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
