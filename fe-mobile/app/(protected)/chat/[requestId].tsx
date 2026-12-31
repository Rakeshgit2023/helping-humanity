import { Redirect, useLocalSearchParams } from 'expo-router';

import { ChatScreen, type ChatContext } from '@/features/chat/screens/ChatScreen';
import type { ChatPeople } from '@/features/chat/utils/format';
import { initialOf } from '@/features/chat/utils/format';
import { STATUS, type ShownStatus } from '@/features/request/components/Tags';
import { CATEGORY_DEFAULTS, getCategory } from '@/features/request/constants/request.constants';
import { useRequestStore } from '@/features/request/store/requestStore';
import { useVolunteerStore } from '@/features/volunteer/store/volunteerStore';
import { describeRequest } from '@/features/volunteer/utils/summary';


/**
 * Request chat — same screen for one-to-one and team requests.
 * Names stay private in the chat while help is under way: people show as "Volunteer" /
 * "Requester" with only their first letter. Once a volunteer completes the job, the
 * requester sees that volunteer's full name. The requester's name is never shown.
 */
export default function ChatRoute() {
  const { requestId, title } = useLocalSearchParams<{ requestId: string; title?: string }>();
  const job = useVolunteerStore((s) => s.job);
  const myRequest = useRequestStore((s) => s.request);
  const arrivedIds = useVolunteerStore((s) => s.arrivedIds);

  if (!requestId) return <Redirect href="/(protected)/(tabs)/activity" />;

  let heading = title || 'Chat'; // the request's title (not a person's name)
  let initial = '?';
  let subtitle = 'Request chat';
  let team = false;
  let context: ChatContext | null = null;
  let people: Omit<ChatPeople, 'myId'> = { myRole: 'volunteer', requesterId: null, revealedIds: [], team: false };
  /** Known to be over already (no need to wait for the server's "chat:closed"). */
  let closed = false;

  if (job?.request.id === requestId) {
    // Volunteer: talking to the requester (and any other volunteers).
    const r = job.request;
    const d = describeRequest(r);
    team = r.totalVolunteersNeeded > 1;
    // In a team, one volunteer finishing doesn't end the chat for the others: the server says when.
    closed = job.status === 'completed' && !team;
    heading = team ? 'Team chat' : 'Requester';
    initial = team ? '' : initialOf(r.requesterFirstName, 'R');
    subtitle = team ? `Requester + ${r.totalVolunteersNeeded} volunteers` : '';
    people = { myRole: 'volunteer', requesterId: r.requesterId, revealedIds: [], team };
    const stage: ShownStatus =
      job.status === 'completed'
        ? 'completed'
        : job.status === 'in_progress'
          ? arrivedIds.includes(r.id)
            ? 'arrived'
            : 'in_progress'
          : 'accepted';
    context = {
      emoji: d.emoji,
      label: d.text,
      accent: d.cat.accent,
      soft: d.cat.soft,
      status: stage === 'accepted' ? (job.waitingForOthers ? 'Waiting' : 'Confirmed') : STATUS[stage].text,
      statusColor: STATUS[stage].color,
      otherName: 'the requester',
      verified: false,
      canComplete: job.status === 'in_progress',
    };
  } else if (myRequest?.id === requestId) {
    // Requester: talking to whoever accepted.
    const accepted = myRequest.accepted;
    const cat = getCategory(myRequest.categoryId);
    const over = myRequest.status === 'completed';
    // A volunteer's name is revealed once they've completed the job.
    const revealed = accepted.filter((a) => over || a.state === 'done');
    team = myRequest.totalVolunteersNeeded > 1 || accepted.length > 1;
    closed = ['completed', 'cancelled', 'expired'].includes(myRequest.status);
    const only = accepted[0];
    const onlyRevealed = !!only && revealed.some((a) => a.id === only.id);
    heading = team ? 'Team chat' : onlyRevealed ? only.name : 'Volunteer';
    initial = team ? '' : initialOf(only?.name, 'V');
    subtitle =
      accepted.length === 0
        ? 'Waiting for volunteers'
        : team
          ? `${accepted.length} volunteer${accepted.length > 1 ? 's' : ''}`
          : '';
    people = { myRole: 'requester', requesterId: null, revealedIds: revealed.map((a) => a.id), team };
    const reqStage: ShownStatus =
      myRequest.status === 'in_progress' && accepted.some((a) => a.state === 'arrived') ? 'arrived' : myRequest.status;
    context = {
      emoji: CATEGORY_DEFAULTS[myRequest.categoryId]?.emoji ?? '📍',
      label: myRequest.description || myRequest.title,
      accent: cat.accent,
      soft: cat.soft,
      status: STATUS[reqStage].text,
      statusColor: STATUS[reqStage].color,
      otherName: onlyRevealed ? only.name.split(' ')[0] : 'your volunteer',
      verified: !team && accepted.length > 0,
      canComplete: false,
    };
  }

  return (
    <ChatScreen
      requestId={requestId}
      title={heading}
      initial={initial}
      people={people}
      subtitle={subtitle}
      team={team}
      context={context}
      closed={closed}
    />
  );
}
