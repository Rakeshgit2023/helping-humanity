import type { ChatMessage } from '../types/chat.types';

/** Messages from the same person this close together share one group (one name, one time). */
const GROUP_GAP_MS = 5 * 60 * 1000;

export type ChatRow =
  | { kind: 'day'; key: string; label: string }
  | {
      kind: 'message';
      key: string;
      message: ChatMessage;
      mine: boolean;
      /** First bubble of a group: name (in group chats) and the rounded top corner. */
      first: boolean;
      /** Last bubble of a group: tail corner and the time / delivery line. */
      last: boolean;
    };

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function dayLabel(d: Date, now = new Date()): string {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const that = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.round((today.getTime() - that.getTime()) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days > 1 && days < 7) return d.toLocaleDateString([], { weekday: 'long' });
  return d.toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
    ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}

export function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

const sameGroup = (a: ChatMessage, b: ChatMessage) =>
  a.senderId === b.senderId &&
  Math.abs(Date.parse(b.createdAt) - Date.parse(a.createdAt)) < GROUP_GAP_MS &&
  dayKey(new Date(a.createdAt)) === dayKey(new Date(b.createdAt));

/**
 * Turns the oldest-first message list into rows for an *inverted* FlatList
 * (newest first), with a day separator above each day's first message.
 */
export function buildChatRows(messages: ChatMessage[], myId: string | null): ChatRow[] {
  const rows: ChatRow[] = [];
  let lastDay = '';
  messages.forEach((m, i) => {
    const date = new Date(m.createdAt);
    const day = dayKey(date);
    if (day !== lastDay) {
      rows.push({ kind: 'day', key: `day-${day}`, label: dayLabel(date) });
      lastDay = day;
    }
    const prev = messages[i - 1];
    const next = messages[i + 1];
    rows.push({
      kind: 'message',
      key: m.clientId ?? m.id,
      message: m,
      mine: !!myId && m.senderId === myId,
      first: !prev || !sameGroup(prev, m),
      last: !next || !sameGroup(m, next),
    });
  });
  return rows.reverse();
}

export const senderName = (m: ChatMessage) =>
  [m.senderFirstName, m.senderLastName].filter(Boolean).join(' ').trim() || 'Someone';

/** First names of everyone else who has written in this chat, in order of first message. */
export function otherSenderNames(messages: ChatMessage[], myId: string | null | undefined): string[] {
  const seen = new Map<string, string>();
  for (const m of messages) {
    if (!m.senderId || m.senderId === myId || seen.has(m.senderId)) continue;
    const first = m.senderFirstName?.trim();
    if (first) seen.set(m.senderId, first);
  }
  return [...seen.values()];
}

/** "Chat with Anita" / "Chat with Anita & Ravi" / "Chat with your 3 volunteers". */
export function chatWithTitle(names: string[], fallback: string): string {
  if (names.length === 1) return `Chat with ${names[0]}`;
  if (names.length === 2) return `Chat with ${names[0]} & ${names[1]}`;
  if (names.length > 2) return `Chat with your ${names.length} volunteers`;
  return fallback;
}
