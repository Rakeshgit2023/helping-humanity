import { Redirect, useLocalSearchParams } from 'expo-router';

import { ROUTES } from '@/constants/routes';
import { ChatScreen } from '@/features/chat/screens/ChatScreen';

/** Chat between a requester and the volunteers who accepted their request. */
export default function RequestChatRoute() {
  const { requestId } = useLocalSearchParams<{ requestId: string }>();
  if (!requestId || typeof requestId !== 'string') return <Redirect href={ROUTES.activity} />;
  return <ChatScreen requestId={requestId} />;
}
