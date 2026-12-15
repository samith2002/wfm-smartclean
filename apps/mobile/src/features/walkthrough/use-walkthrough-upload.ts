import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createWalkthroughResponseSchema, walkthroughResponseSchema } from '@wfm/shared';
import { File } from 'expo-file-system';
import { useState } from 'react';

import { apiPost } from '@/api/client';
import { queryKeys } from '@/api/queries';

import type { Photo, Recording } from './pick-recording';

type UploadInput = Readonly<{
  propertyId: string;
  areaId: string;
  recording: Recording;
  photos: readonly Photo[];
}>;

type Upload = Readonly<{ uri: string; contentType: string; sizeBytes: number; url: string }>;

/** PUTs one file straight to storage, reporting how many of its bytes have been sent. */
async function putFile(upload: Upload, onBytesSent: (bytes: number) => void): Promise<boolean> {
  const result = await new File(upload.uri).upload(upload.url, {
    httpMethod: 'PUT',
    mimeType: upload.contentType,
    headers: { 'Content-Type': upload.contentType },
    sessionType: 'foreground',
    onProgress: ({ bytesSent }) => onBytesSent(bytesSent),
  });
  return result.status >= 200 && result.status < 300;
}

/**
 * Sends a walkthrough for processing in three steps:
 * register it with the API, PUT the video and photos straight to storage, then tell the API
 * they are there. Resolves with the walkthrough id once processing has started.
 * The video must arrive; a photo that fails is skipped, and the API drops it.
 */
async function uploadWalkthrough(
  { propertyId, areaId, recording, photos }: UploadInput,
  onProgress: (fraction: number) => void,
): Promise<string> {
  const { walkthrough, uploadUrl, photoUploads } = await apiPost(
    '/v1/walkthroughs',
    createWalkthroughResponseSchema,
    {
      propertyId,
      areaId,
      contentType: recording.contentType,
      sizeBytes: recording.sizeBytes,
      photos: photos.map(({ contentType, sizeBytes }) => ({ contentType, sizeBytes })),
    },
  );

  const totalBytes = recording.sizeBytes + photos.reduce((sum, photo) => sum + photo.sizeBytes, 0);
  let finishedBytes = 0;
  const send = async (upload: Upload): Promise<boolean> => {
    const ok = await putFile(upload, (sent) => onProgress((finishedBytes + sent) / totalBytes));
    finishedBytes += upload.sizeBytes;
    onProgress(finishedBytes / totalBytes);
    return ok;
  };

  if (!(await send({ ...recording, url: uploadUrl }))) {
    throw new Error('The video upload was rejected');
  }
  for (const [index, photo] of photos.entries()) {
    const target = photoUploads[index];
    if (target) await send({ ...photo, url: target.uploadUrl }).catch(() => false);
  }

  await apiPost(
    `/v1/walkthroughs/${encodeURIComponent(walkthrough.id)}/complete`,
    walkthroughResponseSchema,
  );
  return walkthrough.id;
}

/** Upload state for the capture screen, with progress as a 0–1 fraction. */
export function useWalkthroughUpload() {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState(0);
  const mutation = useMutation({
    mutationFn: (input: UploadInput) => {
      setProgress(0);
      return uploadWalkthrough(input, setProgress);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.walkthroughs }),
    retry: false,
  });
  return { ...mutation, progress };
}
