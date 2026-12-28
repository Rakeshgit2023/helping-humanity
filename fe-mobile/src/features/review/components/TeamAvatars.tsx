import { Text, View } from 'react-native';

import { initialOf } from '@/features/request/hooks/useSearchState';
import { brand } from '@/theme';

import type { TeamMember } from '../utils/team';

const COLORS = [brand.teal, brand.leaf, brand.purple, brand.marigold];

/** One avatar for a solo volunteer, overlapping avatars (+N) for a team. */
export function TeamAvatars({ team, size = 44 }: { team: TeamMember[]; size?: number }) {
  const shown = team.slice(0, 3);
  const extra = team.length - shown.length;
  const circle = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View className="flex-row">
      {shown.map((m, i) => (
        <View
          key={m.id}
          className="items-center justify-center border-2 border-white"
          style={{
            ...circle,
            backgroundColor: COLORS[i % COLORS.length],
            marginLeft: i ? -size / 3 : 0,
          }}
        >
          <Text className="font-extrabold text-white" style={{ fontSize: size * 0.38 }}>
            {initialOf(m.firstName)}
          </Text>
        </View>
      ))}
      {extra > 0 && (
        <View
          className="items-center justify-center border-2 border-white bg-ink"
          style={{ ...circle, marginLeft: -size / 3 }}
        >
          <Text className="text-xs font-extrabold text-white">+{extra}</Text>
        </View>
      )}
    </View>
  );
}
