import { AppState } from 'react-native';

import { ROUTES } from '@/constants/routes';
import type { VolunteerJob } from '@/features/volunteer/store/volunteerStore';
import { requesterName } from '@/features/volunteer/utils/summary';
import { notifyUpdate } from '@/services/notifications/notifyUpdate';

import type {
  AcceptedEvent,
  CompletedEvent,
  StartedEvent,
  VolunteerLeftEvent,
} from '../types/events.types';
import type { HelpRequest } from '../types/request.types';

/**
 * What the requester and the volunteer are told as a request moves along. Every
 * change the other side makes gets a message: silence is what makes people anxious.
 * Called with the request as it was BEFORE the event (for names).
 */

const firstName = (name: string | undefined) => name?.trim().split(/\s+/)[0] || 'A volunteer';
const nameOf = (r: HelpRequest, volunteerId: string) =>
  firstName(r.accepted.find((v) => v.id === volunteerId)?.name);
const key = (r: { id: string }, what: string) => `req-${r.id}-${what}`;

// ── Requester ───────────────────────────────────────────────────────────────

export function noticeAccepted(r: HelpRequest, e: AcceptedEvent) {
  const who = firstName(e.volunteer.firstName);
  const more = e.needed > 1 && !e.isFull;
  notifyUpdate({
    key: key(r, `accepted-${e.volunteer.id}`),
    title: `${who} accepted your request 🙌`,
    body: more
      ? `${e.accepted} of ${e.needed} volunteers so far. Confirm now or wait for more.`
      : 'Say hello and share any details in chat.',
    route: ROUTES.activity,
  });
}

export function noticeStarted(r: HelpRequest, e: StartedEvent) {
  notifyUpdate({
    key: key(r, `started-${e.volunteerId}`),
    title: `${nameOf(r, e.volunteerId)} is on the way`,
    body: 'They’ve started helping you.',
    route: ROUTES.activity,
  });
}

/** Phone notification only (app in background); the screen shows "Arrived" in green. */
export function noticeArrived(r: HelpRequest, volunteerId: string) {
  const v = r.accepted.find((a) => a.id === volunteerId);
  if (!v || v.state === 'arrived' || v.state === 'done') return; // already told
  notifyUpdate({
    key: key(r, `arrived-${volunteerId}`),
    title: 'Your volunteer has arrived',
    body: 'They’re at your location now.',
    route: ROUTES.activity,
  });
}

export function noticeCompleted(r: HelpRequest, e: CompletedEvent) {
  notifyUpdate(
    e.requestCompleted
      ? {
          key: key(r, 'completed'),
          title: 'Your request is complete 🎉',
          body: 'We hope everything went well. Thank you for using Helping Humanity.',
          route: ROUTES.activity,
        }
      : {
          key: key(r, `done-${e.volunteerId}`),
          title: `${nameOf(r, e.volunteerId)} finished their part`,
          body: 'Others are still helping.',
          route: ROUTES.activity,
        },
  );
}

export function noticeVolunteerLeft(r: HelpRequest, e: VolunteerLeftEvent) {
  if (e.completed) return; // the "complete" message covers it
  notifyUpdate({
    key: key(r, `left-${e.volunteerId}`),
    title: `${nameOf(r, e.volunteerId)} can’t make it`,
    body: e.reopened
      ? 'Don’t worry, we’re finding someone else nearby.'
      : 'The others are still on their way.',
    route: ROUTES.activity,
  });
}

// ── Volunteer ───────────────────────────────────────────────────────────────

export function noticeConfirmed(job: VolunteerJob) {
  notifyUpdate({
    key: key(job.request, 'confirmed'),
    title: 'You’re confirmed. Time to help!',
    body: `${requesterName(job.request)} is expecting you. Tap “Start helping” when you set off.`,
    route: ROUTES.activity,
  });
}

/** The job ended while the app was in the background (in the app, JobEndedPopup says it). */
export function noticeJobCancelledInBackground(job: VolunteerJob) {
  if (AppState.currentState === 'active') return;
  notifyUpdate({
    key: key(job.request, 'cancelled'),
    title: 'Request cancelled',
    body: `${requesterName(job.request)} cancelled “${job.request.title}”. No need to go.`,
    route: ROUTES.activity,
  });
}
