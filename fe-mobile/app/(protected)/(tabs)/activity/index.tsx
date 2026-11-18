import { UserActivityScreen } from '@/features/request/screens/UserActivityScreen';
import { VolunteerActivityScreen } from '@/features/volunteer/screens/VolunteerActivityScreen';
import { useAuthStore } from '@/store/authStore';

/** Volunteers see the job they accepted; users see the request they raised. */
export default function ActivityScreen() {
  const role = useAuthStore((s) => s.user?.role);
  return role === 'volunteer' ? <VolunteerActivityScreen /> : <UserActivityScreen />;
}
