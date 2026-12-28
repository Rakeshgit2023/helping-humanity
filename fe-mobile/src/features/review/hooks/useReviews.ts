import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import { requestService } from '@/features/request/services/request.service';

import { reviewService } from '../services/review.service';
import type { ReviewDraft, WorkReport } from '../types/review.types';

export const reviewKeys = {
  all: ['reviews'] as const,
  request: (requestId: string) => ['reviews', 'request', requestId] as const,
  pending: ['reviews', 'pending'] as const,
  myWork: ['reviews', 'my-work'] as const,
};

/** A report came in / a review was given: refetch everything review-related. */
export const refreshReviews = (client: QueryClient) =>
  client.invalidateQueries({ queryKey: reviewKeys.all });

/** Work reports on one request. */
export function useRequestReports(requestId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: reviewKeys.request(requestId ?? ''),
    queryFn: () => reviewService.reportsFor(requestId!),
    enabled: !!requestId && enabled,
    staleTime: 15_000,
  });
}

/**
 * Requester: reports waiting for a review on any of my requests. A report reviewed in this
 * session stays in the list (marked reviewed) so its card can show "Your review" — use
 * `owed` for counts.
 */
export function usePendingReviews(enabled = true) {
  const query = useQuery({
    queryKey: reviewKeys.pending,
    queryFn: reviewService.pendingReviews,
    enabled,
    staleTime: 30_000,
  });
  const owed = (query.data ?? []).filter((r) => r.status === 'pending_review');
  return { ...query, owed };
}

/**
 * Volunteers on a job (not dropped out), from GET /request/{id}. On a team job, whoever submits
 * the work report submits it for all of them. Empty while loading.
 */
export function useJobTeam(requestId: string | null | undefined, enabled = true) {
  const query = useQuery({
    queryKey: ['reviews', 'team', requestId ?? ''],
    queryFn: async () => (await requestService.getDetail(requestId!)).team ?? [],
    enabled: !!requestId && enabled,
    staleTime: 20_000,
  });
  return query.data ?? [];
}

/** Volunteer: stats + reviews for the dashboard. */
export function useMyWork(enabled = true) {
  return useQuery({
    queryKey: reviewKeys.myWork,
    queryFn: reviewService.myWork,
    enabled,
    staleTime: 30_000,
  });
}

export function useSubmitReview() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ reportId, draft }: { reportId: string; draft: ReviewDraft }) =>
      reviewService.review(reportId, draft),
    onSuccess: (result, { reportId }) => {
      // Flip the card to "Your review" in place (a refetch would drop it from the pending list).
      client.setQueriesData<WorkReport[]>({ queryKey: reviewKeys.all }, (old) =>
        Array.isArray(old)
          ? old.map((r) =>
              r.id === reportId ? { ...r, status: result.status, review: result.review } : r,
            )
          : old,
      );
    },
    onError: (error) => {
      // 409 = already reviewed (e.g. on another phone): show the real state.
      if (isAxiosError(error) && error.response?.status === 409) void refreshReviews(client);
    },
  });
}
