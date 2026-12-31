export type RequestPriority = 'Normal' | 'High' | 'Urgent';
export type RequestStatus =
  | 'broadcasted'
  | 'accepted'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'expired';
/** Which full-screen step of the raise flow is showing. null = flow closed. */
export type FlowStage = 'raising' | 'raised' | 'searching';

/** A picked image, in the shape React Native's FormData needs. */
export interface RequestPhoto {
  uri: string;
  name: string;
  type: string; // image/jpeg | image/png | image/webp
}

/** What the user fills in on the form (already shaped for the API). */
export interface RequestDraft {
  /** Local UI category id (animal, food, blood…) — drives icon/colour. */
  categoryId: string;
  /** The real category from GET /category — this is what the server wants. */
  category: { id: string; name: string };
  title: string;
  description: string;
  priority: RequestPriority;
  bloodGroup: string | null;
  hospitalName: string | null;
  photos: RequestPhoto[];
  coords: { lat: number; lng: number };
  /** How many volunteers the requester wants (server allows 1–10). */
  totalVolunteersNeeded: number;
}

/** A request after the server accepted it. */
export interface HelpRequest extends RequestDraft {
  id: string; // server uuid
  shortId: string; // first 8 chars, for display
  status: RequestStatus;
  raisedAt: string; // display time
  searchStartedAt: number | null; // epoch ms, drives the radar
  broadcastRadiusKm: number;
  totalVolunteersNeeded: number;
  /** Volunteers inside the radius from the last GET /request/:id/volunteers. */
  volunteers: NearbyVolunteer[];
  /** Every volunteer id the server has notified so far (across repeated searches). */
  notifiedIds: string[];
  /** true once at least one /volunteers call has come back. */
  searched: boolean;
  /** Volunteers who accepted (from realtime "request:accepted" events). */
  accepted: AcceptedVolunteer[];
}

export interface AcceptedVolunteer {
  id: string;
  name: string;
  state: 'accepted' | 'started' | 'arrived' | 'done';
}

export interface NearbyVolunteer {
  volunteerId: string;
  firstName: string;
  lastName: string | null;
  lat: number;
  lng: number;
  recordedAt: string;
  distanceKm: number;
}
