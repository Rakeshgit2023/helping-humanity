import { CheckCircle2, HeartHandshake, MapPin, ShieldCheck } from 'lucide-react-native';
import { Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';

import { brand } from '@/theme';

import { formatKm, initialOf } from '../hooks/useSearchState';
import type { AcceptedVolunteer, HelpRequest } from '../types/request.types';

const STATE: Record<AcceptedVolunteer['state'], { text: string; color: string; soft: string }> = {
  accepted: { text: 'Accepted', color: brand.leaf, soft: brand.leafSoft },
  started: { text: 'Helping now', color: brand.marigold, soft: brand.marigoldSoft },
  done: { text: 'Done', color: brand.leaf, soft: brand.leafSoft },
};

const layout = LinearTransition.springify().damping(18);

function Avatar({ initial, color, size }: { initial: string; color: string; size: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.42 }}>{initial}</Text>
    </View>
  );
}

/**
 * Requester's view of who is helping:
 * Only volunteers who accepted (full name, distance, live state). Everyone else who was
 * alerted is shown on the radar as an icon, not as a list.
 */
export function VolunteerList({ request }: { request: HelpRequest }) {
  const searching = request.status === 'broadcasted';
  const byId = new Map(request.volunteers.map((v) => [v.volunteerId, v]));
  const needed = request.totalVolunteersNeeded;
  const count = request.accepted.length;

  // Nobody yet: the radar already shows who was alerted — no list of names.
  if (count === 0) return null;

  return (
    <View className="mt-4">
      <View className="flex-row items-center justify-between">
        <Text className="text-base font-extrabold text-ink">Volunteers</Text>
        <View
          className="flex-row items-center gap-1 rounded-full px-2.5 py-1"
          style={{ backgroundColor: count > 0 ? brand.leafSoft : brand.paper }}
        >
          <HeartHandshake size={12} color={count > 0 ? brand.leaf : brand.inkSoft} />
          <Text
            className="text-xs font-bold"
            style={{ color: count > 0 ? brand.leaf : brand.inkSoft }}
          >
            {count} of {needed} accepted
          </Text>
        </View>
      </View>

      {needed > 1 && (
        <View className="mt-2 flex-row gap-1">
          {Array.from({ length: needed }, (_, i) => (
            <View
              key={i}
              className="h-1.5 flex-1 rounded-full"
              style={{ backgroundColor: i < count ? brand.leaf : brand.line }}
            />
          ))}
        </View>
      )}

      {count > 0 && (
        <View className="mt-3 gap-2">
          {request.accepted.map((a) => {
            const st = STATE[a.state];
            // After the requester proceeds, an accepted volunteer is heading over.
            const label = a.state === 'accepted' && !searching ? 'On the way' : st.text;
            const near = byId.get(a.id);
            return (
              <Animated.View
                key={a.id}
                entering={FadeInDown.springify().damping(16)}
                exiting={FadeOut.duration(200)}
                layout={layout}
                className="flex-row items-center gap-3 rounded-2xl border p-3"
                style={{ backgroundColor: st.soft, borderColor: `${st.color}33` }}
              >
                <View>
                  <Avatar initial={initialOf(a.name)} color={st.color} size={44} />
                  <View className="absolute -bottom-0.5 -right-0.5 rounded-full bg-white p-0.5">
                    <CheckCircle2 size={14} color={st.color} strokeWidth={3} />
                  </View>
                </View>
                <View className="flex-1">
                  <View className="flex-row items-center gap-1">
                    <Text className="shrink text-base font-bold text-ink" numberOfLines={1}>
                      {a.name}
                    </Text>
                    <ShieldCheck size={14} color={brand.leaf} />
                  </View>
                  <View className="mt-0.5 flex-row items-center gap-1">
                    <MapPin size={11} color={brand.inkSoft} />
                    <Text className="text-xs text-ink-soft">
                      {near ? `${formatKm(near.distanceKm)} away` : 'Verified volunteer'}
                    </Text>
                  </View>
                </View>
                <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: st.color }}>
                  <Text className="text-xs font-bold text-white">{label}</Text>
                </View>
              </Animated.View>
            );
          })}
        </View>
      )}

    </View>
  );
}
