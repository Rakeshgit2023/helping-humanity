import { getCategory } from '@/features/request/constants/request.constants';
import { initialOf } from '@/features/request/hooks/useSearchState';
import { useRequestStore } from '@/features/request/store/requestStore';
import { useVolunteerStore } from '@/features/volunteer/store/volunteerStore';
import { describeRequest, requesterName } from '@/features/volunteer/utils/summary';
import { useAuthStore } from '@/store/authStore';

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

  const names = request.accepted.map((a) => a.name.split(' ')[0]).filter(Boolean);
  const count = request.accepted.length;
  const peerName =
    count === 0 ? 'Volunteers' : count === 1 ? request.accepted[0].name : 'Your volunteers';
  const peerSubtitle =
    count === 0
      ? 'Waiting for a volunteer to accept'
      : count === 1
        ? 'Verified volunteer'
        : names.join(', ');

  return {
    role: 'requester',
    known: true,
    peerName,
    peerInitial: count === 1 ? initialOf(request.accepted[0].name) : String(count || 'V'),
    peerSubtitle,
    isGroup: request.totalVolunteersNeeded > 1 || count > 1,
    cat: getCategory(request.categoryId),
    topic: request.description || request.title,
    shortId,
    status: request.status,
    endedReason: ENDED[request.status] ?? null,
  };
}
