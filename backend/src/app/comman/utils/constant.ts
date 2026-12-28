export const roleValues = ["user", "volunteer", "admin"] as const;
export type Role = (typeof roleValues)[number];

export const genderValues = ["male", "female", "other"] as const;

export const bloodGroupValues = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

export const priorityValues = ["normal", "high", "urgent"] as const;

export const requestStatusValues = [
  "draft", // saved but not yet submitted
  "broadcasted", // sent to nearby volunteers, open to accept ("New request nearby" / "More requests near you" are both just this status)
  "accepted", // exactly one volunteer has claimed it
  "in_progress", // volunteer en route / actively handling it
  "completed",
  "cancelled",
  "expired", // no volunteer accepted within the SLA window
] as const;

// Volunteer ka "kaam ho gaya" report: requester review karta hai tabhi kaam verified hota hai
export const reportStatusValues = [
  "pending_review", // volunteer ne photos + note submit kiye, requester ka review baaki
  "satisfied", // requester khush: kaam sahi se hua
  "not_satisfied", // requester khush nahi (rating + reason ke saath)
] as const;
export type ReportStatus = (typeof reportStatusValues)[number];

// Review ke "what went well" chips (requester multi-select karta hai)
export const reviewHighlightValues = [
  "on_time",
  "kind",
  "skilled",
  "communicative",
  "extra_mile",
] as const;

export const MAX_REPORT_PHOTOS = 3;

export const broadcastStatusValues = [
  "sent",
  "seen",
  "accepted",
  "declined",
  "expired", // someone else accepted first, or the notification timed out
] as const;
