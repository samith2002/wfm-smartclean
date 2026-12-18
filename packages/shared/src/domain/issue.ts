import { z } from 'zod';

import { photoContentTypeSchema } from './manual';

export const issueStatusSchema = z.enum(['open', 'resolved']);
export type IssueStatus = z.infer<typeof issueStatusSchema>;

/** Longest note a worker can write when reporting a problem. */
export const MAX_ISSUE_NOTE_LENGTH = 1000;

/** A problem a worker reported from an area: something broken, missing or blocked. */
export const issueSchema = z.object({
  id: z.string().min(1),
  propertyId: z.string().min(1),
  departmentId: z.string().min(1),
  areaId: z.string().min(1),
  status: issueStatusSchema,
  note: z.string().min(1).max(MAX_ISSUE_NOTE_LENGTH),
  /** One optional photo showing the problem. Kept in private storage and served by the API. */
  photo: z
    .object({
      objectPath: z.string().min(1),
      contentType: photoContentTypeSchema,
      sizeBytes: z.number().int().positive(),
    })
    .nullable(),
  createdAt: z.string().datetime(),
  resolvedAt: z.string().datetime().nullable(),
});
export type Issue = z.infer<typeof issueSchema>;
