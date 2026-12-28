import { ChevronRight, LogOut, MapPin, ShieldCheck } from 'lucide-react-native';
import { router } from 'expo-router';
import { Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native';

import { Screen } from '@/components/ui/Screen';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { VolunteerStatsCard } from '@/features/review/components/VolunteerStatsCard';
import { useMyWork } from '@/features/review/hooks/useReviews';
import { AvailabilityToggle } from '@/features/volunteer/components/AvailabilityToggle';
import { useVolunteerStore } from '@/features/volunteer/store/volunteerStore';
import { useLocationStore } from '@/store/locationStore';
import { brand } from '@/theme';

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const isVolunteer = user?.role === 'volunteer';
  // Volunteer's rating & reviews live here for now (moved off the Home screen).
  const work = useMyWork(isVolunteer);
  const available = useVolunteerStore((s) => s.available);
  const setAvailable = useVolunteerStore((s) => s.setAvailable);
  const permission = useLocationStore((s) => s.permission);
  const backgroundEnabled = useLocationStore((s) => s.backgroundEnabled);

  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Friend';

  const locationStatus =
    permission === 'denied'
      ? 'Off — turn it on in Settings'
      : isVolunteer
        ? !available
          ? 'Paused while you are offline'
          : backgroundEnabled
            ? 'Shared even when the app is closed'
            : 'Only while the app is open'
        : 'Only while the app is open';

  const confirmLogout = () =>
    Alert.alert('Log out of Helping Humanity?', 'You’ll need to log in again to raise or accept requests.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => logout() },
    ]);

  return (
    <Screen padded={false} backgroundClassName="bg-paper">
      <ScrollView contentContainerClassName="px-5 pb-8">
        <View className="flex-row items-center gap-3 pb-4 pt-5">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-teal">
            <Text className="text-xl font-bold text-white">{name[0]?.toUpperCase()}</Text>
          </View>
          <View className="flex-1">
            <View className="flex-row items-center gap-1">
              <Text className="text-lg font-bold text-ink">{name}</Text>
              {isVolunteer && <ShieldCheck size={15} color={brand.leaf} />}
            </View>
            <Text className="text-sm text-ink-soft">{user?.email}</Text>
            <Text className="text-xs font-semibold text-teal">{isVolunteer ? 'Volunteer' : 'User'}</Text>
          </View>
          {isVolunteer && (
            <AvailabilityToggle available={available} onToggle={() => setAvailable(!available)} />
          )}
        </View>

        {isVolunteer && (
          <View className="mb-4">
            <VolunteerStatsCard
              data={work.data}
              loading={work.isLoading}
              onPress={() => router.navigate(ROUTES.impact)}
            />
          </View>
        )}

        <Text className="mb-2 mt-2 text-sm font-bold text-ink">Settings</Text>
        <View className="overflow-hidden rounded-xl border border-line bg-white">
          <Pressable
            onPress={() => Linking.openSettings()}
            className="flex-row items-center gap-3 px-4 py-3"
          >
            <MapPin size={16} color={brand.inkSoft} />
            <View className="flex-1">
              <Text className="text-sm font-semibold text-ink">Location sharing</Text>
              <Text className="text-xs text-ink-soft">{locationStatus}</Text>
            </View>
            <ChevronRight size={16} color={brand.inkSoft} />
          </Pressable>
          <Pressable
            onPress={confirmLogout}
            className="flex-row items-center gap-3 border-t border-line px-4 py-3"
          >
            <LogOut size={16} color={brand.clay} />
            <Text className="text-sm font-semibold text-clay">Log out</Text>
          </Pressable>
        </View>
      </ScrollView>
    </Screen>
  );
}
