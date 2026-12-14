import { XCircle } from 'lucide-react-native';
import { Modal, Pressable, Text, View } from 'react-native';

import { ActionButton } from '@/components/ui/ActionButton';
import { brand } from '@/theme';

import { useVolunteerStore, type EndedJob } from '../store/volunteerStore';

const HEADLINE: Record<EndedJob['kind'], string> = {
  cancelled: 'Request cancelled',
  expired: 'Request expired',
  removed: 'Request no longer available',
};

function message(e: EndedJob) {
  if (e.kind === 'cancelled') return `${e.who} cancelled this request`;
  if (e.kind === 'expired') return 'This request expired';
  return 'You are no longer assigned to this request';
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
          <Text className="mt-1.5 text-center text-sm text-ink-soft">
            {message(ended)}{' '}
            <Text className="font-bold text-ink">
              [{ended.title} - #{ended.shortId}]
            </Text>
          </Text>
          <View className="mt-5 w-full">
            <ActionButton label="OK" size="lg" onPress={dismiss} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
