import { getCategory } from '@/features/request/constants/request.constants';
import { initialOf } from '@/features/request/hooks/useSearchState';
import { useRequestStore } from '@/features/request/store/requestStore';
import { useVolunteerStore } from '@/features/volunteer/store/volunteerStore';
import { describeRequest, requesterName } from '@/features/volunteer/utils/summary';
import { useAuthStore } from '@/store/authStore';

import { useChatStore } from '../store/chatStore';
import { otherSenderNames } from '../utils/chatRows';

export interface ChatContext {
  role: 'requester' | 'volunteer';
  /** We have the request in a store (false right after an app restart, before it's restored). */
  known: boolean;
  /** Header title: who you're talking to. */
  peerName: string;
  peerInitial: string;
  peerSubtitle: string;
  /** More than two people in the room → show sender names on incoming bubbles. */
  isGroup: boolean;
  cat: ReturnType<typeof getCategory>;
  /** What the request is about, for the strip under the header. */
  topic: string | null;
  shortId: string;
  /** Request status as the UI shows it (StatusPill). */
  status: 'broadcasted' | 'accepted' | 'in_progress' | 'completed' | 'cancelled' | 'expired' | null;
  /** Why the chat is read-only, when the request is over. */
  endedReason: string | null;
}

const ENDED: Record<string, string> = {
  completed: 'This request is complete, so the chat is now read-only.',
  cancelled: 'This request was cancelled, so the chat is closed.',
  expired: 'This request expired, so the chat is closed.',
};

/** Who's on the other side of a request chat, and what it's about — from the stores we already have. */
export function useChatContext(requestId: string): ChatContext {
  const isVolunteer = useAuthStore((s) => s.user?.role === 'volunteer');
  const request = useRequestStore((s) => (s.request?.id === requestId ? s.request : null));
  const job = useVolunteerStore((s) => (s.job?.request.id === requestId ? s.job : null));
  const myId = useAuthStore((s) => s.user?.id);
  const messages = useChatStore((s) => s.rooms[requestId]?.messages);
  const shortId = requestId.slice(0, 8).toUpperCase();

  if (isVolunteer) {
    if (!job) {
      return {
        role: 'volunteer',
        known: false,
        peerName: 'Requester',
        peerInitial: 'R',
        peerSubtitle: `Request #${shortId}`,
        isGroup: false,
        cat: getCategory(''),
        topic: null,
        shortId,
        status: null,
        endedReason: null,
      };
    }
    const r = job.request;
    const { cat, text } = describeRequest(r);
    const name = requesterName(r, 'Requester');
    const isGroup = r.totalVolunteersNeeded > 1;
    return {
      role: 'volunteer',
      known: true,
      peerName: name,
      peerInitial: initialOf(name),
      peerSubtitle: isGroup ? `Requester · with other volunteers` : `Needs help · ${cat.label}`,
      isGroup,
      cat,
      topic: text,
      shortId,
      status: job.status,
      endedReason: job.status === 'completed' ? ENDED.completed : null,
    };
  }

  if (!request) {
    return {
      role: 'requester',
      known: false,
      peerName: 'Your volunteer',
      peerInitial: 'V',
      peerSubtitle: `Request #${shortId}`,
      isGroup: false,
      cat: getCategory(''),
      topic: null,
      shortId,
      status: null,
      endedReason: null,
    };
  }

  // `accepted` only fills from live socket events, so after a reconnect / restart it can be
  // empty while a volunteer is already helping. Fall back to who has written in the chat.
  const fromEvents = request.accepted.map((a) => a.name);
  const fromChat = otherSenderNames(messages ?? [], myId);
  const fullNames = fromEvents.length ? fromEvents : fromChat;
  const names = fullNames.map((n) => n.split(' ')[0]).filter(Boolean);
  const count = fullNames.length;
  const assigned = ['accepted', 'in_progress', 'completed'].includes(request.status);
  const peerName =
    count === 1 ? fullNames[0] : count > 1 ? 'Your volunteers' : assigned ? 'Your volunteer' : 'Volunteers';
  const peerSubtitle =
    count > 1
      ? names.join(', ')
      : count === 1 || assigned
        ? 'Verified volunteer'
        : 'Waiting for a volunteer to accept';

  return {
    role: 'requester',
    known: true,
    peerName,
    peerInitial: count === 1 ? initialOf(fullNames[0]) : count > 1 ? String(count) : 'V',
    peerSubtitle,
    isGroup: request.totalVolunteersNeeded > 1 || count > 1,
    cat: getCategory(request.categoryId),
    topic: request.description || request.title,
    shortId,
    status: request.status,
    endedReason: ENDED[request.status] ?? null,
  };
}
