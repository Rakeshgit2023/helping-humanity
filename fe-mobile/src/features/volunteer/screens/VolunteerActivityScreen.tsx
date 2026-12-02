import { CheckCircle2, Clock, MapPin, Navigation, Play } from 'lucide-react-native';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, Text, View } from 'react-native';

import { Banner } from '@/components/ui/Banner';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { Header } from '@/components/layout/Header';
import { PriorityTag, StatusPill } from '@/features/request/components/Tags';
import { brand } from '@/theme';

import { useVolunteerStore } from '../store/volunteerStore';
import { describeRequest, openDirections, requesterName } from '../utils/summary';

export function VolunteerActivityScreen() {
  const { job, busy, error, notice, start, complete, dropOut, clearJob, clearMessages } =
    useVolunteerStore();

  if (!job) {
    return (
      <Screen backgroundClassName="bg-paper">
        <Header title="Activity" />
        <EmptyState
          title="No accepted jobs yet"
          description="Accept a request from Home and it will appear here."
        />
      </Screen>
    );
  }

  const r = job.request;
  const { cat, emoji, priority, text, distance, photo } = describeRequest(r);
  const active = job.status === 'accepted' || job.status === 'in_progress';
  const isBusy = (a: string) => busy?.action === a;

  const confirmDropOut = () =>
    Alert.alert(
      'Drop out of this job?',
      `${requesterName(r)} will be told, and the request may be sent to other volunteers.`,
      [
        { text: 'Keep it', style: 'cancel' },
        { text: 'Drop out', style: 'destructive', onPress: () => dropOut() },
      ],
    );

  return (
    <Screen padded={false} backgroundClassName="bg-paper">
      <ScrollView contentContainerClassName="gap-3 px-5 pb-8">
        <Header title="Activity" />
        {!!notice && <Banner tone="info" text={notice} onDismiss={clearMessages} />}
        {!!error && <Banner tone="error" text={error} onDismiss={clearMessages} />}

        <View className="rounded-2xl border border-line bg-white p-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-bold" style={{ color: cat.accent }}>
              {cat.label}
            </Text>
            <View className="flex-row items-center gap-1.5">
              <PriorityTag priority={priority} />
              <StatusPill status={job.status} />
            </View>
          </View>

          <View
            className="mt-2 h-[120px] items-center justify-center overflow-hidden rounded-xl"
            style={{ backgroundColor: cat.soft }}
          >
            {photo ? (
              <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} />
            ) : (
              <Text className="text-4xl">{emoji}</Text>
            )}
          </View>

          <View className="mt-2 flex-row items-center gap-3 rounded-xl p-3" style={{ backgroundColor: cat.soft }}>
            <View className="h-10 w-10 items-center justify-center rounded-full bg-ink">
              <Text className="font-bold text-white">{requesterName(r, '?')[0]?.toUpperCase()}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-sm font-bold text-ink">{requesterName(r, 'Requester')}</Text>
              <Text className="text-xs text-ink-soft">{text}</Text>
            </View>
          </View>

          {(r.bloodGroupNeeded || r.hospitalName) && (
            <Text className="mt-2 text-xs font-bold text-clay">
              {[r.bloodGroupNeeded && `Blood group ${r.bloodGroupNeeded}`, r.hospitalName]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          )}
          <View className="mt-2 flex-row items-center gap-1">
            <MapPin size={13} color={brand.inkSoft} />
            <Text className="flex-1 text-xs text-ink-soft" numberOfLines={2}>
              {[r.address, distance].filter(Boolean).join(' · ') || 'Location shared on the map'}
            </Text>
          </View>

          {active && job.waitingForOthers && (
            <View className="mt-3 flex-row items-center gap-2 rounded-xl bg-marigold-soft px-3 py-2.5">
              <Clock size={14} color="#8a5c1e" />
              <Text className="flex-1 text-xs font-semibold" style={{ color: '#8a5c1e' }}>
                Waiting for more volunteers, or for {requesterName(r, 'the requester')} to confirm. You can start
                once it&apos;s confirmed.
              </Text>
            </View>
          )}

          {active && (
            <>
              <View className="mt-3 flex-row gap-2">
                <Pressable
                  onPress={() => openDirections(r)}
                  className="flex-1 flex-row items-center justify-center gap-1 rounded-xl bg-teal py-2.5"
                >
                  <Navigation size={14} color="#fff" />
                  <Text className="text-sm font-bold text-white">Navigate</Text>
                </Pressable>
                {job.status === 'accepted' && (
                  <ActionButton
                    label="Start"
                    icon={<Play size={14} color="#fff" />}
                    color={cat.accent}
                    loading={isBusy('start')}
                    disabled={!!busy || job.waitingForOthers}
                    onPress={start}
                  />
                )}
              </View>
              <Pressable
                onPress={complete}
                disabled={!!busy || job.waitingForOthers}
                className="mt-2 flex-row items-center justify-center gap-1 rounded-xl bg-leaf-soft py-2.5"
                style={{ opacity: busy || job.waitingForOthers ? 0.5 : 1 }}
              >
                {isBusy('complete') ? (
                  <ActivityIndicator size="small" color={brand.leaf} />
                ) : (
                  <>
                    <CheckCircle2 size={14} color={brand.leaf} />
                    <Text className="text-sm font-bold text-leaf">Mark complete</Text>
                  </>
                )}
              </Pressable>
              <Pressable onPress={confirmDropOut} disabled={!!busy} className="mt-1 items-center py-2.5">
                {isBusy('dropOut') ? (
                  <ActivityIndicator size="small" color={brand.clay} />
                ) : (
                  <Text className="text-sm font-semibold text-clay">Drop out</Text>
                )}
              </Pressable>
            </>
          )}

          {job.status === 'completed' && (
            <View className="mt-3 items-center gap-2">
              <Text className="text-center text-sm font-semibold text-leaf">
                Thank you! You helped {requesterName(r, 'someone nearby')} 🎉
              </Text>
              <DoneButton onPress={clearJob} />
            </View>
          )}
          {job.status === 'cancelled' && (
            <View className="mt-3 items-center gap-2">
              <Text className="text-center text-sm font-semibold text-clay">
                This request was cancelled.
              </Text>
              <DoneButton onPress={clearJob} />
            </View>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

function ActionButton({
  label,
  icon,
  color,
  loading,
  disabled,
  onPress,
}: {
  label: string;
  icon: React.ReactNode;
  color: string;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className="flex-1 flex-row items-center justify-center gap-1 rounded-xl py-2.5"
      style={{ backgroundColor: color, opacity: disabled && !loading ? 0.5 : 1 }}
    >
      {loading ? (
        <ActivityIndicator size="small" color="#fff" />
      ) : (
        <>
          {icon}
          <Text className="text-sm font-bold text-white">{label}</Text>
        </>
      )}
    </Pressable>
  );
}

function DoneButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} className="w-full items-center rounded-xl border border-line py-2.5">
      <Text className="text-sm font-bold text-ink">Done</Text>
    </Pressable>
  );
}
