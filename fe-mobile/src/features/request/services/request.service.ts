import { apiClient } from '@/services/api/client';
import { ENDPOINTS } from '@/services/api/endpoints';

import type { RequestSummary } from '../types/events.types';
import type {
  HelpRequest,
  NearbyVolunteer,
  RequestDraft,
  RequestStatus,
} from '../types/request.types';

interface ApiEnvelope<T> {
  message: string;
  data: T;
}

interface CreatedRequest {
  id: string;
  status: string;
  broadcastRadiusKm: number;
  totalVolunteersNeeded: number;
  createdAt: string;
}

export interface FindVolunteersResult {
  request: { id: string; status: RequestStatus; broadcastRadiusKm: number; expiresAt: string | null };
  volunteers: NearbyVolunteer[];
  notifiedVolunteerIds: string[];
  notifiedCount: number;
}

export interface AcceptResult {
  requestId: string;
  accepted: number;
  needed: number;
  isFull: boolean;
}

export interface ProceedResult {
  requestId: string;
  volunteersConfirmed: number;
  expiredVolunteerIds: string[];
}

export interface StartResult {
  requestId: string;
  startedAt: string;
  requestStarted: boolean;
}

export interface DeclineResult {
  requestId: string;
  action: 'declined' | 'cancelled';
  reopened: boolean;
  completed: boolean;
  notified: string[];
}

export interface CompleteResult {
  requestId: string;
  requestCompleted: boolean;
  remainingVolunteers: number;
  expiredVolunteerIds: string[];
}

export interface CancelResult {
  requestId: string;
  status: 'cancelled';
  releasedVolunteerIds: string[];
  expiredVolunteerIds: string[];
}

const UPLOAD_TIMEOUT_MS = 60_000; // photos can be slow on mobile data

/** POST /request — multipart/form-data, images go in the `files` field. */
async function createRequest(draft: RequestDraft): Promise<HelpRequest> {
  const form = new FormData();
  // The server JSON.parse()s this field, so it must be a JSON string.
  form.append('category', JSON.stringify(draft.category));
  form.append('title', draft.title);
  if (draft.description) form.append('description', draft.description);
  form.append('lat', String(draft.coords.lat));
  form.append('lng', String(draft.coords.lng));
  form.append('priority', draft.priority.toLowerCase()); // server expects normal | high | urgent
  // Only sent for blood requests — the server rejects them for every other category.
  if (draft.bloodGroup) form.append('bloodGroupNeeded', draft.bloodGroup);
  if (draft.hospitalName) form.append('hospitalName', draft.hospitalName);
  draft.photos.forEach((p) => {
    // React Native's FormData accepts {uri, name, type} for files.
    form.append('files', { uri: p.uri, name: p.name, type: p.type } as unknown as Blob);
  });

  const { data } = await apiClient.post<ApiEnvelope<CreatedRequest>>(
    ENDPOINTS.request.create,
    form,
    { headers: { 'Content-Type': 'multipart/form-data' }, timeout: UPLOAD_TIMEOUT_MS },
  );

  const created = data.data;
  const raised = new Date(created.createdAt);
  return {
    ...draft,
    id: created.id,
    shortId: created.id.slice(0, 8).toUpperCase(),
    status: (created.status as RequestStatus) ?? 'broadcasted',
    raisedAt: raised.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
    searchStartedAt: null,
    broadcastRadiusKm: created.broadcastRadiusKm ?? 3,
    totalVolunteersNeeded: created.totalVolunteersNeeded ?? 1,
    volunteers: [],
    notifiedIds: [],
    searched: false,
    accepted: [],
  };
}

async function post<T>(url: string, body?: unknown): Promise<T> {
  const { data } = await apiClient.post<ApiEnvelope<T>>(url, body);
  return data.data;
}

// ── Requester (owner of the request) ────────────────────────────────────────

/** Find + notify volunteers in radius. Safe to repeat; only new volunteers get notified. */
const findVolunteers = (id: string) =>
  post<FindVolunteersResult>(ENDPOINTS.request.volunteers(id));

/** Go ahead with whoever has accepted so far (needs at least one). */
const proceed = (id: string) => post<ProceedResult>(ENDPOINTS.request.proceed(id));

const cancel = (id: string) => post<CancelResult>(ENDPOINTS.request.cancel(id));

// ── Volunteer ───────────────────────────────────────────────────────────────

/** Open requests broadcast to me that I haven't answered yet, newest first. */
async function listIncoming(): Promise<RequestSummary[]> {
  const { data } = await apiClient.get<ApiEnvelope<RequestSummary[]>>(ENDPOINTS.request.incoming);
  return data.data;
}

/** The server checks the volunteer is still inside the broadcast radius. */
const accept = (id: string, coords: { lat: number; lng: number }) =>
  post<AcceptResult>(ENDPOINTS.request.accept(id), coords);

const start = (id: string) => post<StartResult>(ENDPOINTS.request.start(id));

/** Declines a pending broadcast, or drops out of an accepted assignment. */
const decline = (id: string) => post<DeclineResult>(ENDPOINTS.request.decline(id));

const complete = (id: string) => post<CompleteResult>(ENDPOINTS.request.complete(id));

export const requestService = {
  createRequest,
  findVolunteers,
  proceed,
  cancel,
  listIncoming,
  accept,
  start,
  decline,
  complete,
};
