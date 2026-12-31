import type { ChatMessage, ChatReplyPreview } from '../types/chat.types';

export const senderName = (
  m: Pick<ChatMessage | ChatReplyPreview, 'senderFirstName' | 'senderLastName'>,
) => [m.senderFirstName, m.senderLastName].filter(Boolean).join(' ') || 'Someone';

export const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export const sameDay = (a: string, b: string) => dayKey(new Date(a)) === dayKey(new Date(b));

/** "Today", "Yesterday", or "12 Dec". */
export function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (dayKey(d) === dayKey(today)) return 'Today';
  if (dayKey(d) === dayKey(yesterday)) return 'Yesterday';
  return d.toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
    ...(d.getFullYear() !== today.getFullYear() && { year: 'numeric' }),
  });
}

/** Same colour for the same person every time, so team chats are easy to follow. */
const NAME_COLORS = ['#0B3B78', '#1C7A54', '#5C3F82', '#B5531B', '#0E7C86', '#A1306B'];
export function nameColor(id: string | null) {
  if (!id) return NAME_COLORS[0];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return NAME_COLORS[h % NAME_COLORS.length];
}

/**
 * Who is who in a request chat. Names stay private while help is under way: people show
 * as "Volunteer" / "Requester" with just their first letter. A volunteer's full name is
 * revealed to the requester once that volunteer has completed the job.
 */
export interface ChatPeople {
  myId: string | null;
  myRole: 'requester' | 'volunteer';
  /** null when the app doesn't know it (then a 1:1 partner is still "Requester"). */
  requesterId: string | null;
  /** Volunteers who completed their part: the requester may see their full name. */
  revealedIds: string[];
  team: boolean;
}

type Person = { senderId: string | null; senderFirstName: string | null; senderLastName?: string | null };

export function chatLabel(p: ChatPeople, person: Person): string {
  const id = person.senderId;
  if (id && id === p.myId) return 'You';
  if (p.myRole === 'requester') {
    if (!id || !p.revealedIds.includes(id)) return 'Volunteer';
    return senderName({ senderFirstName: person.senderFirstName, senderLastName: person.senderLastName ?? null });
  }
  if (!p.team || (id && id === p.requesterId)) return 'Requester';
  return p.requesterId ? 'Volunteer' : 'Team member';
}

/** The one letter shown in a person's round logo. */
export const initialOf = (firstName: string | null | undefined, fallback = '?') =>
  (firstName?.trim()[0] ?? fallback).toUpperCase();
