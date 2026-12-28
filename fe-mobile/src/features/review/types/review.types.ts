import type { RequestPhoto, RequestStatus } from '@/features/request/types/request.types';

/** pending_review → the requester hasn't looked yet. The other two are final. */
export type ReportStatus = 'pending_review' | 'satisfied' | 'not_satisfied';

export type ReviewHighlight = 'on_time' | 'kind' | 'skilled' | 'communicative' | 'extra_mile';

export interface Review {
  satisfied: boolean;
  /** 1–5 */
  rating: number;
  comment: string | null;
  highlights: ReviewHighlight[];
  reviewedAt: string;
}

/** One volunteer's proof of work on one request, plus the requester's review once given. */
export interface WorkReport {
  id: string;
  requestId: string;
  request: { id: string; title: string; status: RequestStatus; categoryName: string };
  /** Who submitted it. */
  volunteer: { id: string; firstName: string; lastName: string | null };
  /**
   * Every volunteer it covers, submitter first. On a team job one person submits for
   * everyone, and the review counts for all of them.
   */
  team: { id: string; firstName: string; lastName: string | null }[];
  note: string;
  photos: string[];
  status: ReportStatus;
  submittedAt: string;
  review: Review | null;
}

/** What the volunteer fills in before a job counts as done. */
export interface WorkReportDraft {
  note: string;
  photos: RequestPhoto[];
}

/** What the requester sends. `comment` is required (10+ chars) when not satisfied. */
export interface ReviewDraft {
  satisfied: boolean;
  rating: number;
  comment?: string;
  highlights: ReviewHighlight[];
}

export interface VolunteerStats {
  ratingAvg: number;
  ratingCount: number;
  /** Jobs the requester confirmed as done well — the "real" completed count. */
  verifiedCompleted: number;
  reviewed: number;
  pendingReview: number;
  notSatisfied: number;
  submitted: number;
  /** 0–100, null before the first review. */
  satisfactionRate: number | null;
}

export interface MyWork {
  stats: VolunteerStats;
  reports: (WorkReport & { requesterFirstName: string | null })[];
}

/** "request:team_submitted" — a teammate sent the work report for the whole team. */
export interface TeamSubmittedEvent {
  requestId: string;
  submittedBy: { id: string; firstName: string; lastName: string | null };
  report: {
    id: string;
    status: 'pending_review';
    note: string;
    photos: string[];
    submittedAt: string;
    volunteer: WorkReport['volunteer'];
    team: WorkReport['team'];
  };
}

/** "request:reviewed" — sent to every volunteer on the team. */
export interface ReviewedEvent {
  reportId: string;
  requestId: string;
  requestTitle: string;
  status: Exclude<ReportStatus, 'pending_review'>;
  review: Review;
  reviewer: { id: string; firstName: string };
  ratingAvg: number;
  ratingCount: number;
}
