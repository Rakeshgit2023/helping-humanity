import { router } from 'expo-router';
import { Bell, Clock, MapPin, User } from 'lucide-react-native';
import { useEffect } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { ROUTES } from '@/constants/routes';
import { PriorityTag } from '@/features/request/components/Tags';
import { brand } from '@/theme';
import { timeAgo } from '@/utils/formatters';

import { setupRequestAlerts, startRequestAlert, stopRequestAlert } from '../services/requestAlert';
import { useVolunteerStore } from '../store/volunteerStore';
import { describeRequest } from '../utils/summary';

/** Bell that rings (wiggles) while the pop-up is open. */
function RingingBell({ color }: { color: string }) {
  const angle = useSharedValue(0);
  useEffect(() => {
    angle.value = withRepeat(
      withSequence(
        withTiming(-14, { duration: 90 }),
        withTiming(14, { duration: 90 }),
        withTiming(-10, { duration: 90 }),
        withTiming(0, { duration: 90 }),
        withTiming(0, { duration: 900 }),
      ),
      -1,
    );
    return () => cancelAnimation(angle);
  }, [angle]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  return (
    <Animated.View style={style}>
      <Bell size={18} color={color} />
    </Animated.View>
  );
}

/**
 * "New request nearby" pop-up for volunteers. Shown over any tab when a request
 * arrives (socket "request:new", or the catch-up after reconnect). Accept / Decline call the API directly;
 * "Later" closes it and the request stays in the Home list.
 */
export function IncomingRequestPopup() {
  const popupId = useVolunteerStore((s) => s.popupId);
  const request = useVolunteerStore((s) => s.incoming.find((r) => r.id === s.popupId) ?? null);
  const busy = useVolunteerStore((s) => s.busy);
  const error = useVolunteerStore((s) => s.error);
  const { accept, decline, closePopup } = useVolunteerStore.getState();

  // Notification permission + Android channel, once per volunteer session.
  useEffect(() => {
    void setupRequestAlerts();
  }, []);

  // Ring + vibrate while the pop-up is open; stops on Accept / Decline / Later / close.
  const title = request?.title;
  const address = request?.address;
  useEffect(() => {
    if (!popupId || !title) return;
    startRequestAlert({ id: popupId, title, address });
    return stopRequestAlert;
  }, [popupId, title, address]);

  if (!request) return null;

  const { cat, emoji, priority, text, distance, photo } = describeRequest(request);
  const accepting = busy?.action === 'accept' && busy.requestId === request.id;
  const declining = busy?.action === 'decline' && busy.requestId === request.id;
  const locked = !!busy;

  const handleAccept = async () => {
    if (await accept(request.id)) router.navigate(ROUTES.activity);
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={closePopup} statusBarTranslucent>
      <View className="flex-1 justify-end">
        <Pressable className="absolute inset-0 bg-black/50" onPress={closePopup} accessibilityLabel="Later" />

        <View className="w-full max-w-xl self-center overflow-hidden rounded-t-3xl bg-white pb-8">
          {/* coloured header */}
          <View className="flex-row items-center justify-between px-4 py-3" style={{ backgroundColor: cat.soft }}>
            <View className="flex-row items-center gap-2">
              <RingingBell color={cat.accent} />
              <Text className="text-base font-extrabold" style={{ color: cat.accent }}>
                New request nearby
              </Text>
            </View>
            <PriorityTag priority={priority} />
          </View>

          <View
            className="h-44 items-center justify-center"
            style={{ backgroundColor: cat.soft }}
          >
            {photo ? (
              <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
            ) : (
              <Text style={{ fontSize: 56 }}>{emoji}</Text>
            )}
          </View>

          <View className="gap-2 px-4 pt-3">
            <Text className="text-xs font-bold" style={{ color: cat.accent }}>
              {cat.label}
            </Text>
            <Text className="text-base font-semibold text-ink">{text}</Text>

            {(request.bloodGroupNeeded || request.hospitalName) && (
              <Text className="text-sm font-bold text-clay">
                {[request.bloodGroupNeeded && `Blood group ${request.bloodGroupNeeded}`, request.hospitalName]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            )}

            <View className="mt-1 flex-row flex-wrap gap-x-4 gap-y-1.5">
              <Meta icon={<MapPin size={13} color={brand.inkSoft} />} text={distance ?? 'Near you'} />
              <Meta
                icon={<Clock size={13} color={brand.inkSoft} />}
                text={timeAgo(request.notifiedAt ?? request.createdAt)}
              />
              {request.requesterFirstName && (
                <Meta icon={<User size={13} color={brand.inkSoft} />} text={`by ${request.requesterFirstName}`} />
              )}
            </View>
            {request.address && (
              <Text className="text-xs text-ink-soft" numberOfLines={2}>
                {request.address}
              </Text>
            )}

            {!!error && <Text className="text-xs font-semibold text-clay">{error}</Text>}

            <View className="mt-3 flex-row gap-2">
              <Pressable
                onPress={() => decline(request.id)}
                disabled={locked}
                className="flex-1 items-center rounded-xl border border-line py-3.5"
                style={{ opacity: locked && !declining ? 0.5 : 1 }}
              >
                {declining ? (
                  <ActivityIndicator size="small" color={brand.ink} />
                ) : (
                  <Text className="text-base font-bold text-ink">Decline</Text>
                )}
              </Pressable>
              <Pressable
                onPress={handleAccept}
                disabled={locked}
                className="flex-[2] items-center rounded-xl py-3.5"
                style={{ backgroundColor: cat.accent, opacity: locked && !accepting ? 0.5 : 1 }}
              >
                {accepting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text className="text-base font-bold text-white">Accept & help</Text>
                )}
              </Pressable>
            </View>
            <Pressable onPress={closePopup} disabled={locked} className="items-center py-2">
              <Text className="text-sm font-semibold text-ink-soft">Later — keep it in my list</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Meta({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <View className="flex-row items-center gap-1">
      {icon}
      <Text className="text-xs text-ink-soft">{text}</Text>
    </View>
  );
}
