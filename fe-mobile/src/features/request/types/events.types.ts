import type { RequestStatus } from './request.types';

/** Server-side priority values (the form uses capitalised labels). */
export type ApiPriority = 'normal' | 'high' | 'urgent';

/** Payload of "request:new" — everything a volunteer needs to decide. */
export interface RequestSummary {
  id: string;
  requesterId: string;
  requesterFirstName: string;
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
}
