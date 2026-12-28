import { useMutation } from '@tanstack/react-query';

import { getCurrentCoords } from '@/features/location/services/getCurrentCoords';
import type { WorkReportDraft } from '@/features/review/types/review.types';

import { requestService } from '../services/request.service';

/**
 * Volunteer-side request actions. Each takes the request id.
 * Errors are AxiosErrors — pass them through toAppError() for a message.
 */
export function useVolunteerActions() {
  const accept = useMutation({
    mutationFn: async (requestId: string) => {
      // The server checks the volunteer is still inside the broadcast radius.
      const coords = await getCurrentCoords();
      if (!coords) throw new Error('Turn on location to accept this request.');
      return requestService.accept(requestId, coords);
    },
  });

  const decline = useMutation({ mutationFn: (id: string) => requestService.decline(id) });
  const start = useMutation({ mutationFn: requestService.start });
  const complete = useMutation({
    mutationFn: ({ id, report }: { id: string; report: WorkReportDraft }) =>
      requestService.complete(id, report),
  });

  return { accept, decline, start, complete };
}
