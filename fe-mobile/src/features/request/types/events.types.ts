import type { RequestStatus } from './request.types';

/** Server-side priority values (the form uses capitalised labels). */
export type ApiPriority = 'normal' | 'high' | 'urgent';

/** Payload of "request:new" — everything a volunteer needs to decide. */
export interface RequestSummary {
  id: string;
  requesterId: string | null;
  /** Not in GET /request/my-broadcasts — null when unknown. */
  requesterFirstName: string | null;
  title: string;
  description: string | null;
  categoryId: string;
  categoryName: string;
  lat: number;
  lng: number;
  address: string | null;
  bloodGroupNeeded: string | null;
  hospitalName: string | null;
  priority: ApiPriority;
  status: RequestStatus;
  broadcastRadiusKm: number;
  totalVolunteersNeeded: number;
  expiresAt: string | null;
  createdAt: string;
  photos: string[];
  /** Distance from the volunteer when they were notified. null if unknown. */
  distanceKm: number | null;
  /** When this volunteer was alerted (from GET /request/incoming). */
  notifiedAt?: string;
}

export interface RequestIdEvent {
  requestId: string;
}

export interface AcceptedEvent {
  requestId: string;
  accepted: number;
  needed: number;
  isFull: boolean;
  status: RequestStatus;
  volunteer: { id: string; firstName: string; lastName: string | null };
}

export interface VolunteerLeftEvent {
  requestId: string;
  reopened: boolean;
  completed: boolean;
  status: RequestStatus;
  volunteerId: string;
}

export interface StartedEvent {
  requestId: string;
  status: RequestStatus;
  volunteerId: string;
}

export interface CompletedEvent {
  requestId: string;
  requestCompleted: boolean;
  status: RequestStatus;
  volunteerId: string;
  /** The volunteer sent a work report: the requester should review it. */
  reviewNeeded?: boolean;
  report?: {
    id: string;
    note: string;
    photos: string[];
    volunteer: { id: string; firstName: string; lastName: string | null };
    /** Everyone the report covers (submitter first). */
    team: { id: string; firstName: string; lastName: string | null }[];
  };
}

// ── REST: GET /request/my-broadcasts, GET /request/{id} ─────────────────────

export type BroadcastStatus = 'sent' | 'seen' | 'accepted' | 'declined' | 'expired';

/** One row of GET /request/my-broadcasts. */
export interface BroadcastItem {
  broadcastId: string;
  broadcastStatus: BroadcastStatus;
  distanceKm: number | null;
  notifiedAt: string;
  requestId: string;
  title: string;
  description: string | null;
  address: string | null;
  lat: number;
  lng: number;
  priority: ApiPriority;
  requestStatus: RequestStatus;
  bloodGroupNeeded: string | null;
  hospitalName: string | null;
  totalVolunteersNeeded: number;
  expiresAt: string | null;
  createdAt: string;
}

/** GET /request/{id}. Volunteers only see requests that were broadcast to them. */
export interface RequestDetail {
  id: string;
  title: string;
  description: string | null;
  address: string | null;
  lat: number;
  lng: number;
  priority: ApiPriority;
  status: RequestStatus;
  bloodGroupNeeded: string | null;
  hospitalName: string | null;
  broadcastRadiusKm: number;
  totalVolunteersNeeded: number;
  expiresAt: string | null;
  createdAt: string;
  photos: string[];
  /** Volunteers on the job (not dropped out). Only for the requester and the team itself. */
  team?: { id: string; firstName: string; lastName: string | null }[];
  isRequester: boolean;
  /** Volunteer only: their broadcast status for this request. */
  myBroadcastStatus: BroadcastStatus | null;
  /** Volunteer only: set once they accepted (and not cancelled). */
  myAssignment: {
    acceptedAt: string;
    inProgressAt: string | null;
    /** Set once they sent their work report — their part is done even if others are still working. */
    completedAt: string | null;
  } | null;
}
