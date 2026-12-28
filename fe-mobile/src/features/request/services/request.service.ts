import { apiClient } from '@/services/api/client';
import { ENDPOINTS } from '@/services/api/endpoints';

import type { WorkReportDraft } from '@/features/review/types/review.types';

import type { CancelReason } from '../constants/cancelReasons';
import type { BroadcastItem, RequestDetail, RequestSummary } from '../types/events.types';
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
  /** The work report the requester will now review. */
  report: SubmittedReport;
}

export interface SubmittedReport {
  id: string;
  status: 'pending_review';
  note: string;
  photos: string[];
  submittedAt: string;
  volunteer: { id: string; firstName: string; lastName: string | null };
  /** Everyone this report covers — on a team job, one submit completes it for all. */
  team: { id: string; firstName: string; lastName: string | null }[];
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
  form.append('totalVolunteersNeeded', String(draft.totalVolunteersNeeded));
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
    totalVolunteersNeeded: created.totalVolunteersNeeded ?? draft.totalVolunteersNeeded,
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

const reasonBody = (reason?: CancelReason) =>
  reason && { reason: reason.code, reasonNote: reason.note };

// ── Requester (owner of the request) ────────────────────────────────────────

/** Find + notify volunteers in radius. Safe to repeat; only new volunteers get notified. */
const findVolunteers = async (id: string): Promise<FindVolunteersResult> => {
  const { data } = await apiClient.get<ApiEnvelope<FindVolunteersResult>>(
    ENDPOINTS.request.volunteers(id),
  );
  return data.data;
};

/** Go ahead with whoever has accepted so far (needs at least one). */
const proceed = (id: string) => post<ProceedResult>(ENDPOINTS.request.proceed(id));

// The reason travels in the body; the server ignores it until it gets a column for it.
const cancel = (id: string, reason?: CancelReason) =>
  post<CancelResult>(ENDPOINTS.request.cancel(id), reasonBody(reason));

// ── Volunteer ───────────────────────────────────────────────────────────────

/** GET /request/my-broadcasts — "pending" = still open for me to answer, "all" = history too. */
async function listMyBroadcasts(status: 'pending' | 'all' = 'pending'): Promise<BroadcastItem[]> {
  const { data } = await apiClient.get<ApiEnvelope<BroadcastItem[]>>(ENDPOINTS.request.myBroadcasts, {
    params: { status },
  });
  return data.data;
}

/** GET /request/{id} — full request incl. photos; for volunteers also their broadcast/assignment. */
async function getDetail(id: string): Promise<RequestDetail> {
  const { data } = await apiClient.get<ApiEnvelope<RequestDetail>>(ENDPOINTS.request.detail(id));
  return data.data;
}

/**
 * The broadcast list has no category or requester. The app always titles requests
 * "<Category label>: <text>", so the category name is recovered from the title.
 */
function broadcastToSummary(b: BroadcastItem, photos: string[] = []): RequestSummary {
  const prefix = b.title.includes(':') ? b.title.split(':')[0].trim() : b.title;
  return {
    id: b.requestId,
    requesterId: null,
    requesterFirstName: null,
    title: b.title,
    description: b.description,
    categoryId: '',
    categoryName: prefix,
    lat: b.lat,
    lng: b.lng,
    address: b.address,
    bloodGroupNeeded: b.bloodGroupNeeded,
    hospitalName: b.hospitalName,
    priority: b.priority,
    status: b.requestStatus,
    broadcastRadiusKm: 0,
    totalVolunteersNeeded: b.totalVolunteersNeeded,
    expiresAt: b.expiresAt,
    createdAt: b.createdAt,
    photos,
    distanceKm: b.distanceKm,
    notifiedAt: b.notifiedAt,
  };
}

/** Photos per request id — fetched once from the detail endpoint, they never change. */
const photoCache = new Map<string, string[]>();

async function photosFor(id: string): Promise<string[]> {
  const cached = photoCache.get(id);
  if (cached) return cached;
  try {
    const photos = (await getDetail(id)).photos;
    photoCache.set(id, photos);
    return photos;
  } catch {
    return []; // a missing photo must never hide the request
  }
}

/** Open requests broadcast to me that I haven't answered yet, newest first, with photos. */
async function listIncoming(): Promise<RequestSummary[]> {
  const items = await listMyBroadcasts('pending');
  return Promise.all(items.map(async (b) => broadcastToSummary(b, await photosFor(b.requestId))));
}

/** The server checks the volunteer is still inside the broadcast radius. */
const accept = (id: string, coords: { lat: number; lng: number }) =>
  post<AcceptResult>(ENDPOINTS.request.accept(id), coords);

const start = (id: string) => post<StartResult>(ENDPOINTS.request.start(id));

/** Declines a pending broadcast, or drops out of an accepted assignment. */
const decline = (id: string, reason?: CancelReason) =>
  post<DeclineResult>(ENDPOINTS.request.decline(id), reasonBody(reason));

/**
 * POST /request/{id}/complete — multipart: the volunteer's note + 1–3 proof photos (`files`).
 * The job is done for the volunteer right away; the requester then reviews it.
 */
async function complete(id: string, report: WorkReportDraft): Promise<CompleteResult> {
  const form = new FormData();
  form.append('note', report.note.trim());
  report.photos.forEach((p) => {
    form.append('files', { uri: p.uri, name: p.name, type: p.type } as unknown as Blob);
  });
  const { data } = await apiClient.post<ApiEnvelope<CompleteResult>>(
    ENDPOINTS.request.complete(id),
    form,
    { headers: { 'Content-Type': 'multipart/form-data' }, timeout: UPLOAD_TIMEOUT_MS },
  );
  return data.data;
}

export const requestService = {
  createRequest,
  findVolunteers,
  proceed,
  cancel,
  listIncoming,
  listMyBroadcasts,
  getDetail,
  broadcastToSummary,
  photosFor,
  accept,
  start,
  decline,
  complete,
};
