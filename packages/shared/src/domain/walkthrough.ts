import { z } from 'zod';

import { photoContentTypeSchema } from './manual';

const timestampSchema = z.string().datetime();

/** Video formats phones record in and the AI model accepts. */
export const walkthroughContentTypeSchema = z.enum([
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/3gpp',
]);
export type WalkthroughContentType = z.infer<typeof walkthroughContentTypeSchema>;

export const MAX_WALKTHROUGH_BYTES = 500 * 1024 * 1024;
export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
export const MAX_WALKTHROUGH_PHOTOS = 6;

export const transcriptSegmentSchema = z.object({
  startSeconds: z.number().nonnegative(),
  endSeconds: z.number().nonnegative(),
  /** Language spoken in this segment. Supervisors may switch mid-recording. */
  language: z.enum(['en', 'es', 'other']),
  text: z.string().min(1),
});
export type TranscriptSegment = z.infer<typeof transcriptSegmentSchema>;

/** What was said in a walkthrough, kept verbatim and separate from the AI's draft. */
export const transcriptSchema = z.object({
  segments: z.array(transcriptSegmentSchema),
});
export type Transcript = z.infer<typeof transcriptSchema>;

export const walkthroughStatusSchema = z.enum([
  'awaiting_upload',
  'transcribing',
  'drafting',
  'draft_ready',
  'failed',
]);
export type WalkthroughStatus = z.infer<typeof walkthroughStatusSchema>;

export const walkthroughFailureReasonSchema = z.enum(['no_speech', 'processing_error']);
export type WalkthroughFailureReason = z.infer<typeof walkthroughFailureReasonSchema>;

/** One supervisor recording of one area, and how far it has got through processing. */
export const walkthroughSchema = z.object({
  id: z.string().min(1),
  propertyId: z.string().min(1),
  departmentId: z.string().min(1),
  areaId: z.string().min(1),
  status: walkthroughStatusSchema,
  media: z.object({
    /** Path of the recording inside the media bucket. */
    objectPath: z.string().min(1),
    contentType: walkthroughContentTypeSchema,
    sizeBytes: z.number().int().positive(),
  }),
  /** Reference photos uploaded with the recording. Absent on older walkthroughs. */
  photos: z
    .array(
      z.object({
        id: z.string().min(1),
        objectPath: z.string().min(1),
        contentType: photoContentTypeSchema,
        sizeBytes: z.number().int().positive(),
      }),
    )
    .default([]),
  transcript: transcriptSchema.nullable(),
  draftId: z.string().nullable(),
  /** Why processing failed. Null unless status is "failed". */
  failureReason: walkthroughFailureReasonSchema.nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type Walkthrough = z.infer<typeof walkthroughSchema>;
