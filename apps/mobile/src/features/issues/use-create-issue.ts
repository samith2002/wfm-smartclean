import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createIssueResponseSchema } from '@wfm/shared';

import { apiPost } from '@/api/client';
import { queryKeys } from '@/api/queries';
import { putFile } from '@/features/upload/put-file';
import type { Photo } from '@/features/walkthrough/pick-recording';

type ReportInput = Readonly<{
  propertyId: string;
  areaId: string;
  note: string;
  photo: Photo | null;
}>;

/** What the screen needs to know once a report has been sent. */
export type ReportResult = Readonly<{ photoSent: boolean }>;

/**
 * Sends a problem report in two steps: record it with the API, then PUT the photo straight to
 * storage. The report counts as sent once the API has it; a photo that fails to upload is
 * reported back so the screen can say so, because the API simply shows the report without it.
 */
async function sendReport({ propertyId, areaId, note, photo }: ReportInput): Promise<ReportResult> {
  const { photoUploadUrl } = await apiPost('/v1/issues', createIssueResponseSchema, {
    propertyId,
    areaId,
    note,
    photo: photo ? { contentType: photo.contentType, sizeBytes: photo.sizeBytes } : null,
  });
  if (!photo || !photoUploadUrl) return { photoSent: true };
  const photoSent = await putFile({ ...photo, url: photoUploadUrl }).catch(() => false);
  return { photoSent };
}

export function useCreateIssue() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: sendReport,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.issues }),
    retry: false,
  });
}
