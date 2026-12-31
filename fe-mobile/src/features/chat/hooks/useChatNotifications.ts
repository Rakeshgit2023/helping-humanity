import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { chatRoute } from '@/constants/routes';
import { useRequestStore } from '@/features/request/store/requestStore';
import { useVolunteerStore } from '@/features/volunteer/store/volunteerStore';
import { clearNotificationTap, useNotificationTap } from '@/hooks/useNotificationTap';
import { socketClient } from '@/services/socket/socket.client';
import { useAuthStore } from '@/store/authStore';

import { notifyChatMessage, setupChatAlerts } from '../services/chatAlert';
import { useChatStore } from '../store/chatStore';
import type { ChatMessage } from '../types/chat.types';
import { chatLabel } from '../utils/format';

interface TypingEvent {
  requestId: string;
  userId: string;
  firstName: string | null;
  typing: boolean;
}

/** The request's title, from whichever side of it this user is on. */
function titleFor(requestId: string) {
  const job = useVolunteerStore.getState().job;
  if (job?.request.id === requestId) return job.request.title;
  const mine = useRequestStore.getState().request;
  if (mine?.id === requestId) return mine.title || mine.description;
  return 'Request chat';
}

/** How the sender shows in a notification: same privacy rule as inside the chat. */
function senderLabelFor(m: ChatMessage, myId: string) {
  const job = useVolunteerStore.getState().job;
  if (job?.request.id === m.requestId) {
    const team = job.request.totalVolunteersNeeded > 1;
    return chatLabel({ myId, myRole: 'volunteer', requesterId: job.request.requesterId, revealedIds: [], team }, m);
  }
  const mine = useRequestStore.getState().request;
  const revealedIds =
    mine?.id === m.requestId
      ? mine.accepted.filter((a) => mine.status === 'completed' || a.state === 'done').map((a) => a.id)
      : [];
  return chatLabel({ myId, myRole: 'requester', requesterId: null, revealedIds, team: true }, m);
}

/**
 * New chat messages for the requester and every volunteer, wherever they are in the app:
 * - chat open on screen → nothing (they're reading it)
 * - app open elsewhere  → unread badges only (no pop-up)
 * - app in background   → phone notification; tapping it opens the chat
 * Mounted once in the protected layout.
 */
export function useChatNotifications() {
  const status = useAuthStore((s) => s.status);
  const myId = useAuthStore((s) => s.user?.id);

  useEffect(() => {
    if (status !== 'authenticated' || !myId) return;
    void setupChatAlerts();

    // "Is typing…" for every chat this user is in: feeds the chat header, the typing
    // bubble and the "…" on the Chat button.
    const offTyping = socketClient.on<TypingEvent>('chat:typing', (e) => {
      if (!e?.requestId || !e.userId || e.userId === myId) return;
      useChatStore.getState().setTyping(e.requestId, e.userId, e.typing ? e.firstName || 'Someone' : null);
    });

    const off = socketClient.on<ChatMessage>('chat:message', (m) => {
      if (!m?.requestId || m.senderId === myId) return;
      const chat = useChatStore.getState();
      // Their message is here: they're done typing it.
      if (m.senderId) chat.setTyping(m.requestId, m.senderId, null);
      const active = AppState.currentState === 'active';
      if (active && chat.openChatId === m.requestId) return;

      chat.addUnread(m.requestId);
      // App open: no pop-up — the unread badges on the Chat button and the tab show it.
      // App in the background: a normal phone notification.
      if (active) return;
      void notifyChatMessage({
        requestId: m.requestId,
        title: titleFor(m.requestId),
        sender: senderLabelFor(m, myId),
        body: m.body,
        unread: useChatStore.getState().unread[m.requestId] ?? 1,
      });
    });

    return () => {
      off();
      offTyping();
      useChatStore.getState().reset(); // logged out
    };
  }, [status, myId]);

  // Tapped a chat notification: open that chat.
  const response = useNotificationTap();
  const chatRequestId = response?.notification.request.content.data?.chatRequestId;
  useEffect(() => {
    if (status !== 'authenticated' || typeof chatRequestId !== 'string') return;
    clearNotificationTap(); // handle each tap once
    router.push(chatRoute(chatRequestId, titleFor(chatRequestId)));
  }, [status, chatRequestId]);
}
