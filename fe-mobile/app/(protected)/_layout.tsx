import { Redirect, Stack } from 'expo-router';

import { Loading } from '@/components/ui/Loading';
import { useChatEvents } from '@/features/chat/hooks/useChatEvents';
import { useLocationSharing } from '@/features/location/hooks/useLocationSharing';
import { useRequestEvents } from '@/features/request/hooks/useRequestEvents';
import { useRequestStatusPoll } from '@/features/request/hooks/useRequestStatusPoll';
import { IncomingRequestPopup } from '@/features/volunteer/components/IncomingRequestPopup';
import { ReviewReceivedPopup } from '@/features/review/components/ReviewReceivedPopup';
import { WorkDonePopup } from '@/features/review/components/WorkDonePopup';
import { JobEndedPopup } from '@/features/volunteer/components/JobEndedPopup';
import { useIncomingFeed } from '@/features/volunteer/hooks/useIncomingFeed';
import { useOpenRequestFromNotification } from '@/features/volunteer/hooks/useOpenRequestFromNotification';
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
  useChatEvents();
  useIncomingFeed();
  useRequestStatusPoll();
  useOpenRequestFromNotification(status === 'authenticated' && isVolunteer);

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
        {/* Uploading proof: no swipe-back halfway through */}
        <Stack.Screen
          name="job/complete"
          options={{ gestureEnabled: false, animation: 'slide_from_bottom' }}
        />
        {/* Review form: no accidental swipe-back that loses what they wrote */}
        <Stack.Screen
          name="job/review"
          options={{ gestureEnabled: false, animation: 'slide_from_bottom' }}
        />
      </Stack>
      {/* Volunteers: "new request nearby" / "request cancelled" pop over whatever tab is open */}
      {isVolunteer && <IncomingRequestPopup />}
      {isVolunteer && <JobEndedPopup />}
      {isVolunteer && <ReviewReceivedPopup />}
      {/* Requesters: "your volunteer has completed the work — review it" */}
      {!isVolunteer && status === 'authenticated' && <WorkDonePopup />}
    </>
  );
}
