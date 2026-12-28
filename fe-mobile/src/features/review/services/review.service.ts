import { apiClient } from '@/services/api/client';
import { ENDPOINTS } from '@/services/api/endpoints';

import type { MyWork, Review, ReviewDraft, WorkReport } from '../types/review.types';

interface ApiEnvelope<T> {
  message: string;
  data: T;
}

const get = async <T>(url: string) => (await apiClient.get<ApiEnvelope<T>>(url)).data.data;

/** Every report on a request (requester), or just mine (volunteer). Newest first. */
const reportsFor = (requestId: string) => get<WorkReport[]>(ENDPOINTS.request.reports(requestId));

/** Requester: reports still waiting for my review, across all my requests. */
const pendingReviews = () => get<WorkReport[]>(ENDPOINTS.request.pendingReviews);

/** Volunteer dashboard: rating, verified jobs, every review. */
const myWork = () => get<MyWork>(ENDPOINTS.request.myWork);

const review = async (reportId: string, draft: ReviewDraft) => {
  const { data } = await apiClient.post<
    ApiEnvelope<{
      reportId: string;
      requestId: string;
      status: WorkReport['status'];
      review: Review;
    }>
  >(ENDPOINTS.request.review(reportId), {
    ...draft,
    comment: draft.comment?.trim() || undefined,
  });
  return data.data;
};

export const reviewService = { reportsFor, pendingReviews, myWork, review };
