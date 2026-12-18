import { z } from 'zod';

import { localizedTextSchema } from './localized';

const timestampSchema = z.string().datetime();

/** Seconds into the walkthrough recording where something was said; null if unknown. */
const sourceTimestampSchema = z.number().nonnegative().nullable();

/** One instruction for the cleaner. Always tied to at least one contract scope line. */
export const manualStepSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().nonnegative(),
  title: localizedTextSchema,
  detail: localizedTextSchema,
  /** Contract scope lines this step carries out. Never empty. */
  scopeLineIds: z.array(z.string().min(1)).min(1),
  /** Reference photos shown under this step. Each id is one of the manual's `photos`. */
  photoIds: z.array(z.string().min(1)).default([]),
  sourceTimestampSeconds: sourceTimestampSchema,
});
export type ManualStep = z.infer<typeof manualStepSchema>;

/** A short remark taken from the walkthrough: a warning, an access note, and so on. */
export const manualNoteSchema = z.object({
  id: z.string().min(1),
  text: localizedTextSchema,
  sourceTimestampSeconds: sourceTimestampSchema,
});
export type ManualNote = z.infer<typeof manualNoteSchema>;

export const photoContentTypeSchema = z.enum([
  'image/jpeg',
  'image/png',
  'image/heic',
  'image/webp',
]);
export type PhotoContentType = z.infer<typeof photoContentTypeSchema>;

/** A reference photograph taken during a walkthrough. Served by the API, never by a public URL. */
export const manualPhotoSchema = z.object({
  id: z.string().min(1),
  /** The walkthrough the photo was uploaded with; needed to fetch it. */
  walkthroughId: z.string().min(1),
  contentType: photoContentTypeSchema,
});
export type ManualPhoto = z.infer<typeof manualPhotoSchema>;

/** The employee-facing instructions for one area. */
export const manualContentSchema = z.object({
  summary: localizedTextSchema,
  /** Only set when the supervisor said how long the area takes. */
  estimatedMinutes: z.number().int().positive().nullable(),
  /** Only set when the supervisor said when the area must be finished. */
  deadline: localizedTextSchema.nullable(),
  steps: z.array(manualStepSchema),
  warnings: z.array(manualNoteSchema),
  accessNotes: z.array(manualNoteSchema),
  /** Reference photographs. Absent on manuals written before photos existed. */
  photos: z.array(manualPhotoSchema).default([]),
});
export type ManualContent = z.infer<typeof manualContentSchema>;

export const draftStatusSchema = z.enum(['pending_review', 'published', 'rejected']);
export type DraftStatus = z.infer<typeof draftStatusSchema>;

/**
 * Instructions written by the AI from one walkthrough, waiting for a manager.
 * Nothing here reaches employees until a manager publishes it.
 */
export const manualDraftSchema = z.object({
  id: z.string().min(1),
  walkthroughId: z.string().min(1),
  propertyId: z.string().min(1),
  departmentId: z.string().min(1),
  areaId: z.string().min(1),
  status: draftStatusSchema,
  content: manualContentSchema,
  /** Things the AI could not settle from the recording and the manager should answer. */
  followUpQuestions: z.array(localizedTextSchema),
  /** Contract scope lines the walkthrough never mentioned. Worked out by the server, not the AI. */
  scopeLinesNotCovered: z.array(z.string().min(1)),
  /** Tasks the supervisor mentioned that are not in the contract. Never shown to employees. */
  saidButNotInScope: z.array(manualNoteSchema),
  createdAt: timestampSchema,
  reviewedAt: timestampSchema.nullable(),
  reviewNote: z.string().nullable(),
});
export type ManualDraft = z.infer<typeof manualDraftSchema>;

/** The approved instructions currently shown to employees for one area. */
export const publishedManualSchema = z.object({
  areaId: z.string().min(1),
  propertyId: z.string().min(1),
  draftId: z.string().min(1),
  walkthroughId: z.string().min(1),
  content: manualContentSchema,
  publishedAt: timestampSchema,
});
export type PublishedManual = z.infer<typeof publishedManualSchema>;
