import { isAxiosError } from 'axios';
import { create } from 'zustand';

import { useAuthStore } from '@/store/authStore';
import { toAppError } from '@/utils/errorHandler';

import { chatService } from '../services/chat.service';
import type { ChatMessage, ChatRoom, ServerChatMessage } from '../types/chat.types';

const emptyRoom = (): ChatRoom => ({
  messages: [],
  status: 'idle',
  error: null,
  hasMore: false,
  nextBefore: null,
  loadingOlder: false,
  closed: false,
  unread: 0,
});

/** Payload of "chat:typing" (server → others in the room). */
export interface TypingEvent {
  requestId: string;
  userId: string;
  firstName?: string | null;
  typing: boolean;
}

/** A "typing" signal with no follow-up goes stale after this long (sender went quiet / offline). */
const TYPING_TTL_MS = 6000;
const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();

interface ChatState {
  rooms: Record<string, ChatRoom>;
  /** requestId → (userId → first name) of people typing right now. Never includes us. */
  typing: Record<string, Record<string, string>>;
  setTyping: (e: TypingEvent) => void;
  /** The chat that's on screen right now — its messages never count as unread. */
  activeRoomId: string | null;

  setActive: (requestId: string | null) => void;
  /** Load (or refresh) the newest page. Older pages already loaded are kept. */
  loadLatest: (requestId: string, opts?: { silent?: boolean }) => Promise<void>;
  loadOlder: (requestId: string) => Promise<void>;
  send: (requestId: string, body: string) => void;
  retry: (requestId: string, clientId: string) => void;
  discard: (requestId: string, clientId: string) => void;
  markRead: (requestId: string) => void;
  markClosed: (requestId: string) => void;
  /** Realtime "chat:message" (also echoes our own messages). */
  receive: (message: ServerChatMessage) => void;
  reset: () => void;
}

const myId = () => useAuthStore.getState().user?.id ?? null;

const fromServer = (m: ServerChatMessage, clientId?: string, live = false): ChatMessage => ({
  ...m,
  delivery: 'sent',
  ...(clientId ? { clientId } : {}),
  ...(live ? { live } : {}),
});

const time = (m: ChatMessage) => Date.parse(m.createdAt) || 0;

/** Confirmed messages by server time, then pending/failed ones in the order they were typed. */
function ordered(list: ChatMessage[]): ChatMessage[] {
  const confirmed = list
    .filter((m) => m.delivery === 'sent')
    .sort((a, b) => time(a) - time(b) || a.id.localeCompare(b.id));
  const local = list.filter((m) => m.delivery !== 'sent');
  return [...confirmed, ...local];
}

/** Adds server messages, skipping ones we already have. */
function merge(current: ChatMessage[], incoming: ServerChatMessage[]): ChatMessage[] {
  const known = new Set(current.map((m) => m.id));
  const fresh = incoming.filter((m) => !known.has(m.id)).map((m) => fromServer(m));
  return fresh.length ? ordered([...current, ...fresh]) : current;
}

/** The request is over, or we're no longer in this chat. */
const isClosedError = (message: string) =>
  /chat is closed|left this chat|not a participant|only the requester/i.test(message);

let localSeq = 0;
const newClientId = () => `local-${Date.now().toString(36)}-${(localSeq++).toString(36)}`;

export const useChatStore = create<ChatState>((set, get) => {
  const room = (id: string) => get().rooms[id] ?? emptyRoom();
  const patch = (id: string, fn: (r: ChatRoom) => Partial<ChatRoom>) =>
    set((s) => {
      const r = s.rooms[id] ?? emptyRoom();
      return { rooms: { ...s.rooms, [id]: { ...r, ...fn(r) } } };
    });

  /** Posts a message that is already in the list as "sending". */
  async function deliver(requestId: string, clientId: string, body: string) {
    try {
      const saved = await chatService.sendMessage(requestId, body);
      patch(requestId, (r) => {
        const already = r.messages.some((m) => m.id === saved.id);
        const messages = r.messages
          // The socket echo may have arrived first and already replaced it.
          .filter((m) => !(already && m.clientId === clientId && m.delivery !== 'sent'))
          .map((m) => (m.clientId === clientId && m.delivery !== 'sent' ? fromServer(saved, clientId, true) : m));
        return { messages: ordered(messages) };
      });
    } catch (error) {
      const message = toAppError(error).message;
      patch(requestId, (r) => ({
        closed: r.closed || isClosedError(message),
        messages: r.messages.map((m) =>
          m.clientId === clientId && m.delivery !== 'sent'
            ? { ...m, delivery: 'failed', error: message }
            : m,
        ),
      }));
    }
  }

  const stopTyping = (requestId: string, userId: string) => {
    const key = `${requestId}:${userId}`;
    clearTimeout(typingTimers.get(key));
    typingTimers.delete(key);
    set((s) => {
      const room = s.typing[requestId];
      if (!room || !(userId in room)) return {};
      const { [userId]: _gone, ...rest } = room;
      return { typing: { ...s.typing, [requestId]: rest } };
    });
  };

  return {
    rooms: {},
    activeRoomId: null,
    typing: {},

    setTyping: ({ requestId, userId, firstName, typing }) => {
      if (!requestId || !userId || userId === myId()) return;
      if (!typing) return stopTyping(requestId, userId);
      const key = `${requestId}:${userId}`;
      clearTimeout(typingTimers.get(key));
      typingTimers.set(key, setTimeout(() => stopTyping(requestId, userId), TYPING_TTL_MS));
      set((s) => ({
        typing: {
          ...s.typing,
          [requestId]: { ...s.typing[requestId], [userId]: firstName?.trim() || 'Someone' },
        },
      }));
    },

    setActive: (requestId) => {
      set({ activeRoomId: requestId });
      if (requestId) get().markRead(requestId);
    },

    loadLatest: async (requestId, opts) => {
      const before = room(requestId);
      if (!opts?.silent || before.status === 'idle' || before.status === 'error') {
        patch(requestId, (r) => ({
          status: r.messages.length && r.status === 'ready' ? 'ready' : 'loading',
          error: null,
        }));
      }
      try {
        const page = await chatService.getHistory(requestId);
        patch(requestId, (r) => {
          // First load sets paging; a refresh keeps the older pages we already have.
          const firstLoad = r.status !== 'ready';
          return {
            status: 'ready',
            error: null,
            messages: merge(r.messages, page.messages),
            ...(firstLoad ? { hasMore: page.hasMore, nextBefore: page.nextBefore } : {}),
          };
        });
      } catch (error) {
        const appError = toAppError(error);
        const forbidden = isAxiosError(error) && error.response?.status === 403;
        patch(requestId, (r) => ({
          // Keep showing what we have; only an empty chat turns into an error screen.
          status: r.messages.length ? 'ready' : 'error',
          error: appError.message,
          closed: r.closed || forbidden,
        }));
      }
    },

    loadOlder: async (requestId) => {
      const r = room(requestId);
      if (!r.hasMore || !r.nextBefore || r.loadingOlder || r.status !== 'ready') return;
      patch(requestId, () => ({ loadingOlder: true }));
      try {
        const page = await chatService.getHistory(requestId, { before: r.nextBefore });
        patch(requestId, (cur) => ({
          loadingOlder: false,
          messages: merge(cur.messages, page.messages),
          hasMore: page.hasMore,
          nextBefore: page.nextBefore,
        }));
      } catch {
        // Scrolling up again retries.
        patch(requestId, () => ({ loadingOlder: false }));
      }
    },

    send: (requestId, text) => {
      const body = text.trim();
      if (!body || room(requestId).closed) return;
      const user = useAuthStore.getState().user;
      const clientId = newClientId();
      const pending: ChatMessage = {
        id: clientId,
        clientId,
        requestId,
        senderId: user?.id ?? null,
        senderFirstName: user?.firstName ?? null,
        senderLastName: user?.lastName ?? null,
        body,
        createdAt: new Date().toISOString(),
        delivery: 'sending',
        live: true,
      };
      patch(requestId, (r) => ({ messages: ordered([...r.messages, pending]) }));
      void deliver(requestId, clientId, body);
    },

    retry: (requestId, clientId) => {
      const msg = room(requestId).messages.find((m) => m.clientId === clientId);
      if (!msg || msg.delivery !== 'failed') return;
      patch(requestId, (r) => ({
        messages: ordered([
          ...r.messages.filter((m) => m.clientId !== clientId),
          { ...msg, delivery: 'sending', error: undefined, createdAt: new Date().toISOString() },
        ]),
      }));
      void deliver(requestId, clientId, msg.body);
    },

    discard: (requestId, clientId) =>
      patch(requestId, (r) => ({
        messages: r.messages.filter((m) => !(m.clientId === clientId && m.delivery === 'failed')),
      })),

    markRead: (requestId) => {
      if (room(requestId).unread) patch(requestId, () => ({ unread: 0 }));
    },

    markClosed: (requestId) => patch(requestId, () => ({ closed: true })),

    receive: (incoming) => {
      const message = chatService.normalise(incoming);
      const id = message.requestId;
      const mine = !!message.senderId && message.senderId === myId();
      if (message.senderId && !mine) stopTyping(id, message.senderId);
      patch(id, (r) => {
        if (r.messages.some((m) => m.id === message.id)) return {};
        if (mine) {
          // Our own echo: confirm the matching "sending" bubble instead of adding a copy.
          const pending = r.messages.find((m) => m.delivery === 'sending' && m.body === message.body);
          if (pending) {
            return {
              messages: ordered(
                r.messages.map((m) => (m === pending ? fromServer(message, pending.clientId, true) : m)),
              ),
            };
          }
        }
        const counts = !mine && get().activeRoomId !== id;
        return {
          messages: ordered([...r.messages, fromServer(message, undefined, true)]),
          unread: counts ? r.unread + 1 : r.unread,
        };
      });
    },

    reset: () => {
      typingTimers.forEach(clearTimeout);
      typingTimers.clear();
      set({ rooms: {}, activeRoomId: null, typing: {} });
    },
  };
});

/** Total unread across all chats (for the Activity tab badge). */
export const selectTotalUnread = (s: ChatState) =>
  Object.values(s.rooms).reduce((n, r) => n + r.unread, 0);
