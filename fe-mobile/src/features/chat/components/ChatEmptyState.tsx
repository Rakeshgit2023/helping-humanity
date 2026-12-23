import { MessageCircleHeart, ShieldCheck } from 'lucide-react-native';
import { Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { brand } from '@/theme';

export function ChatEmptyState({
  peerName,
  accent,
  soft,
  role,
}: {
  peerName: string;
  accent: string;
  soft: string;
  role: 'requester' | 'volunteer';
}) {
  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18)}
      className="flex-1 items-center justify-center px-8"
    >
      <View className="h-20 w-20 items-center justify-center rounded-full" style={{ backgroundColor: soft }}>
        <MessageCircleHeart size={38} color={accent} />
      </View>
      <Text className="mt-4 text-center text-lg font-extrabold text-ink">Say hello to {peerName}</Text>
      <Text className="mt-1.5 text-center text-sm" style={{ color: brand.inkSoft }}>
        {role === 'volunteer'
          ? 'Let them know you’re on the way, and ask for a landmark if the spot is hard to find.'
          : 'Share a landmark or any detail that helps your volunteer reach you faster.'}
      </Text>

      <View
        className="mt-6 flex-row items-start gap-2.5 rounded-2xl border bg-white p-3.5"
        style={{ borderColor: brand.line }}
      >
        <ShieldCheck size={18} color={brand.leaf} />
        <Text className="flex-1 text-xs leading-[18px]" style={{ color: brand.inkSoft }}>
          <Text className="font-bold text-ink">Your number stays private. </Text>
          Keep the conversation about this request. Never share OTPs or bank details.
        </Text>
      </View>
    </Animated.View>
  );
}
