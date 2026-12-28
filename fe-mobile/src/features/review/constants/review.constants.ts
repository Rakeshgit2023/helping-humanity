import type { ReviewHighlight } from '../types/review.types';

/** "What went well?" chips. Same ids as the server's reviewHighlightValues. */
export const HIGHLIGHTS: { id: ReviewHighlight; label: string; emoji: string }[] = [
  { id: 'on_time', label: 'On time', emoji: '⏱️' },
  { id: 'kind', label: 'Kind & caring', emoji: '💛' },
  { id: 'skilled', label: 'Did it right', emoji: '🛠️' },
  { id: 'communicative', label: 'Kept me updated', emoji: '💬' },
  { id: 'extra_mile', label: 'Went extra mile', emoji: '🚀' },
];

export const highlightOf = (id: ReviewHighlight) => HIGHLIGHTS.find((h) => h.id === id);

export const RATING_LABELS = ['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent'] as const;

/** Server limits — keep in step with completeRequest.dto / reviewReport.dto. */
export const REPORT_NOTE_MIN = 10;
export const REPORT_NOTE_MAX = 1000;
export const MAX_REPORT_PHOTOS = 3;
export const REVIEW_COMMENT_MIN = 10;
export const REVIEW_COMMENT_MAX = 500;
