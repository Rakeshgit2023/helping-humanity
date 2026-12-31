import { Redirect, Stack } from 'expo-router';

import { Loading } from '@/components/ui/Loading';
import { useChatNotifications } from '@/features/chat/hooks/useChatNotifications';
import { useLocationSharing } from '@/features/location/hooks/useLocationSharing';
import { useRequestEvents } from '@/features/request/hooks/useRequestEvents';
import { useRequestStatusPoll } from '@/features/request/hooks/useRequestStatusPoll';
import { IncomingRequestPopup } from '@/features/volunteer/components/IncomingRequestPopup';
import { JobEndedPopup } from '@/features/volunteer/components/JobEndedPopup';
import { useIncomingFeed } from '@/features/volunteer/hooks/useIncomingFeed';
import { useOpenRequestFromNotification } from '@/features/volunteer/hooks/useOpenRequestFromNotification';
import { useOpenRouteFromNotification } from '@/hooks/useOpenRouteFromNotification';
import { useAuthStore } from '@/store/authStore';
import { brand } from '@/theme';

/**
 * Signed-in area. A Stack so the raise flow opens *on top of* the tabs and closes
 * cleanly — as hidden tab screens they stayed mounted and could bounce back to Home.
 */
export default function ProtectedLayout() {
  const status = useAuthStore((state) => state.status);
  const isVolunteer = useAuthStore((state) => state.user?.role === 'volunteer');

  useLocationSharing();
  useRequestEvents();
  useIncomingFeed();
  useRequestStatusPoll();
  useChatNotifications();
  useOpenRequestFromNotification(status === 'authenticated' && isVolunteer);
  useOpenRouteFromNotification(status === 'authenticated');

  if (status === 'idle' || status === 'loading') {
    return <Loading />;
  }

  if (status !== 'authenticated') {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: brand.paper }, // no white flash between screens
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="request/form" />
        {/* Search keeps running in the background, so no swipe-back away from it by accident */}
        <Stack.Screen name="request/flow" options={{ gestureEnabled: false }} />
        <Stack.Screen name="chat/[requestId]" />
      </Stack>
      {/* Volunteers: "new request nearby" / "request cancelled" pop over whatever tab is open */}
      {isVolunteer && <IncomingRequestPopup />}
      {isVolunteer && <JobEndedPopup />}
      {/* Everyone: chat messages, request updates and action results drop in from the top */}
    </>
  );
}
