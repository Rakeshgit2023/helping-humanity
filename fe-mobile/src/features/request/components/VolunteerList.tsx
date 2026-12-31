import { CheckCircle2, Clock, HeartHandshake, MapPinCheck, Navigation, type LucideIcon } from 'lucide-react-native';
import { Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';

import { brand } from '@/theme';

import { getCategory } from '../constants/request.constants';
import { formatKm } from '../hooks/useSearchState';
import type { AcceptedVolunteer, HelpRequest } from '../types/request.types';
import { maskName } from '../utils/maskName';
import { PersonRow } from './ActivityParts';
import { STATUS } from './Tags';

const layout = LinearTransition.springify().damping(18);

/** What this volunteer is doing right now: words, stage colour and icon. */
function stateLine(
  a: AcceptedVolunteer,
  request: HelpRequest,
  away: string | null,
): { text: string; color: string; icon: LucideIcon } {
  if (a.state === 'done' || request.status === 'completed') {
    return { text: 'Completed ✓', color: STATUS.completed.color, icon: CheckCircle2 };
  }
  if (a.state === 'arrived') return { text: 'Arrived · at your location', color: STATUS.arrived.color, icon: MapPinCheck };
  if (a.state === 'started') return { text: 'On the way to you', color: STATUS.in_progress.color, icon: Navigation };
  const where = away ? ` · ${away}` : '';
  return {
    text: request.status === 'broadcasted' ? `Accepted${where}` : `Getting ready${where}`,
    color: STATUS.accepted.color,
    icon: Clock,
  };
}

/**
 * Requester's view of who is helping: only volunteers who accepted. Everyone else who
 * was alerted shows on the radar as an icon, not as a list.
 */
export function VolunteerList({ request }: { request: HelpRequest }) {
  const cat = getCategory(request.categoryId);
  const byId = new Map(request.volunteers.map((v) => [v.volunteerId, v]));
  const needed = request.totalVolunteersNeeded;
  const count = request.accepted.length;

  if (count === 0) return null;

  return (
    <View className="mt-3 gap-2">
      {/* Team requests: how many of the places are filled. */}
      {needed > 1 && (
        <View className="flex-row items-center gap-2">
          <HeartHandshake size={13} color={brand.leaf} />
          <Text className="text-xs font-bold text-leaf">
            {count} of {needed} volunteers accepted
          </Text>
          <View className="flex-1 flex-row gap-1">
            {Array.from({ length: needed }, (_, i) => (
              <View
                key={i}
                className="h-1 flex-1 rounded-full"
                style={{ backgroundColor: i < count ? brand.leaf : brand.line }}
              />
            ))}
          </View>
        </View>
      )}

      {request.accepted.map((a) => {
        const near = byId.get(a.id);
        const away = near ? `${formatKm(near.distanceKm)} away` : null;
        const state = stateLine(a, request, away);
        // Private until this volunteer has finished: then the requester sees who helped.
        const revealed = a.state === 'done' || request.status === 'completed';
        return (
          <Animated.View
            key={a.id}
            entering={FadeInDown.springify().damping(16)}
            exiting={FadeOut.duration(200)}
            layout={layout}
          >
            <PersonRow
              name={revealed ? a.name : maskName(a.name, 'Volunteer')}
              initial={a.name}
              line={state.text}
              lineColor={state.color}
              stageColor={state.color}
              stageIcon={state.icon}
              color={cat.accent}
              soft={cat.soft}
              verified
            />
          </Animated.View>
        );
      })}
    </View>
  );
}
