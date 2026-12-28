import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { Header } from '@/components/layout/Header';
import { VolunteerImpactScreen } from '@/features/review/screens/VolunteerImpactScreen';
import { useAuthStore } from '@/store/authStore';

/** Volunteers: their rating, verified jobs and every review. Users: community stories (soon). */
export default function ImpactScreen() {
  const role = useAuthStore((s) => s.user?.role);
  if (role === 'volunteer') return <VolunteerImpactScreen />;

  return (
    <Screen backgroundClassName="bg-paper">
      <Header title="Community Impact" />
      <EmptyState title="Coming soon" description="Stories from volunteers will show up here." />
    </Screen>
  );
}
