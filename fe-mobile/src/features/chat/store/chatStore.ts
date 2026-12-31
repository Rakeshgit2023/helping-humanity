import { create } from 'zustand';

/** A typist we haven't heard from for this long has stopped (the sender re-sends every ~2.5 s). */
const TYPING_TTL_MS = 6000;

/** userId → first name, of whoever is typing in one chat right now. */
type Typists = Record<string, string>;

interface ChatState {
  /** Chat screen on display right now (its messages need no alert). */
  openChatId: string | null;
  /** Unread messages per request id. */
  unread: Record<string, number>;
  /** Who is typing, per request id. */
  typing: Record<string, Typists>;

  setOpenChat: (requestId: string | null) => void;
  addUnread: (requestId: string) => void;
  clearUnread: (requestId: string) => void;
  setTyping: (requestId: string, userId: string, name: string | null) => void;
  reset: () => void;
}

const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();

export const useChatStore = create<ChatState>((set, get) => ({
  openChatId: null,
  unread: {},
  typing: {},

  setOpenChat: (requestId) => {
    // Opening a chat reads it.
    set((s) => ({
      openChatId: requestId,
      ...(requestId && { unread: { ...s.unread, [requestId]: 0 } }),
    }));
  },
  addUnread: (requestId) =>
    set((s) => ({ unread: { ...s.unread, [requestId]: (s.unread[requestId] ?? 0) + 1 } })),
  clearUnread: (requestId) => set((s) => ({ unread: { ...s.unread, [requestId]: 0 } })),

  /** name = they're typing; null = they stopped (or sent the message). */
  setTyping: (requestId, userId, name) => {
    const key = `${requestId}:${userId}`;
    clearTimeout(typingTimers.get(key));
    typingTimers.delete(key);

    const current = get().typing[requestId] ?? {};
    if (name !== null) {
      typingTimers.set(
        key,
        setTimeout(() => get().setTyping(requestId, userId, null), TYPING_TTL_MS),
      );
      if (current[userId] === name) return; // still typing: no re-render
      set((s) => ({ typing: { ...s.typing, [requestId]: { ...current, [userId]: name } } }));
    } else if (userId in current) {
      const { [userId]: _gone, ...rest } = current;
      set((s) => ({ typing: { ...s.typing, [requestId]: rest } }));
    }
  },

  reset: () => {
    typingTimers.forEach(clearTimeout);
    typingTimers.clear();
    set({ openChatId: null, unread: {}, typing: {} });
  },
}));

/** Unread count for one chat (0 when none). */
export const useUnread = (requestId: string | null | undefined) =>
  useChatStore((s) => (requestId ? (s.unread[requestId] ?? 0) : 0));

const NOBODY: Typists = {};

/** userId → first name of whoever is typing in one chat (same object while nothing changes). */
export function useTypists(requestId: string | null | undefined): Typists {
  return useChatStore((s) => (requestId ? (s.typing[requestId] ?? NOBODY) : NOBODY));
}

/** First names of whoever is typing in one chat (empty when nobody). */
export function useTypingNames(requestId: string | null | undefined): string[] {
  const typists = useChatStore((s) => (requestId ? (s.typing[requestId] ?? NOBODY) : NOBODY));
  return Object.values(typists);
}

/** "Anita is typing…", "Anita and Ravi are typing…", "3 people are typing…". */
export function typingLabel(names: string[]): string {
  if (names.length === 0) return '';
  if (names.length === 1) return `${names[0]} is typing…`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing…`;
  return `${names.length} people are typing…`;
}
