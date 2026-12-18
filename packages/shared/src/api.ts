import { z } from 'zod';

import {
  areaSchema,
  departmentSchema,
  accessCodeSchema,
  draftStatusSchema,
  equipmentSchema,
  issueSchema,
  issueStatusSchema,
  languageSchema,
  MAX_ISSUE_NOTE_LENGTH,
  MAX_PHOTO_BYTES,
  MAX_SITE_INFO_TEXT_LENGTH,
  MAX_WALKTHROUGH_BYTES,
  MAX_WALKTHROUGH_PHOTOS,
  manualDraftSchema,
  photoContentTypeSchema,
  propertySchema,
  publishedManualSchema,
  transcriptSchema,
  walkthroughContentTypeSchema,
  walkthroughSchema,
} from './domain';

/** Error body returned by every non-2xx API response. */
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.enum(['not_found', 'bad_request', 'unauthorized', 'conflict', 'internal']),
    message: z.string(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

/** An area as shown in lists: everything except the task lines, plus a count. */
export const areaSummarySchema = areaSchema.omit({ scopeLines: true }).extend({
  taskCount: z.number().int().nonnegative(),
});
export type AreaSummary = z.infer<typeof areaSummarySchema>;

export const departmentSummarySchema = departmentSchema.extend({
  areaCount: z.number().int().nonnegative(),
});
export type DepartmentSummary = z.infer<typeof departmentSummarySchema>;

/** Longest name a manager can give a property, department or area. */
export const MAX_SITE_NAME_LENGTH = 80;
/** Most task lines one area can be created with. */
export const MAX_AREA_TASKS = 40;
export const MAX_TASK_LENGTH = 300;

const siteNameSchema = z.string().trim().min(1).max(MAX_SITE_NAME_LENGTH);

/** POST /v1/properties */
export const createPropertyRequestSchema = z.object({ name: siteNameSchema });
export type CreatePropertyRequest = z.infer<typeof createPropertyRequestSchema>;
export const createPropertyResponseSchema = z.object({ property: propertySchema });
export type CreatePropertyResponse = z.infer<typeof createPropertyResponseSchema>;

/** POST /v1/properties/:propertyId/departments */
export const createDepartmentRequestSchema = z.object({ name: siteNameSchema });
export type CreateDepartmentRequest = z.infer<typeof createDepartmentRequestSchema>;
export const createDepartmentResponseSchema = z.object({ department: departmentSchema });
export type CreateDepartmentResponse = z.infer<typeof createDepartmentResponseSchema>;

/** POST /v1/properties/:propertyId/departments/:departmentId/areas */
export const createAreaRequestSchema = z.object({
  name: siteNameSchema,
  /** The language the task lines were typed in. The server writes the other one. */
  language: languageSchema,
  tasks: z.array(z.string().trim().min(1).max(MAX_TASK_LENGTH)).min(1).max(MAX_AREA_TASKS),
});
export type CreateAreaRequest = z.infer<typeof createAreaRequestSchema>;
export const createAreaResponseSchema = z.object({ area: areaSchema });
export type CreateAreaResponse = z.infer<typeof createAreaResponseSchema>;

/** GET /v1/properties */
export const listPropertiesResponseSchema = z.object({
  properties: z.array(propertySchema),
});
export type ListPropertiesResponse = z.infer<typeof listPropertiesResponseSchema>;

/** GET /v1/properties/:propertyId/departments */
export const listDepartmentsResponseSchema = z.object({
  property: propertySchema,
  departments: z.array(departmentSummarySchema),
});
export type ListDepartmentsResponse = z.infer<typeof listDepartmentsResponseSchema>;

/** GET /v1/properties/:propertyId/departments/:departmentId/areas */
export const listAreasResponseSchema = z.object({
  property: propertySchema,
  department: departmentSchema,
  areas: z.array(areaSummarySchema),
});
export type ListAreasResponse = z.infer<typeof listAreasResponseSchema>;

/** GET /v1/properties/:propertyId/areas/:areaId */
export const getAreaResponseSchema = z.object({
  property: propertySchema,
  department: departmentSchema,
  area: areaSchema,
  /** Approved instructions for the area, or null while only the contract scope exists. */
  manual: publishedManualSchema.nullable(),
});
export type GetAreaResponse = z.infer<typeof getAreaResponseSchema>;

/** POST /v1/walkthroughs */
export const createWalkthroughRequestSchema = z.object({
  propertyId: z.string().min(1),
  areaId: z.string().min(1),
  contentType: walkthroughContentTypeSchema,
  sizeBytes: z.number().int().positive().max(MAX_WALKTHROUGH_BYTES),
  /** Reference photos to upload alongside the recording. */
  photos: z
    .array(
      z.object({
        contentType: photoContentTypeSchema,
        sizeBytes: z.number().int().positive().max(MAX_PHOTO_BYTES),
      }),
    )
    .max(MAX_WALKTHROUGH_PHOTOS)
    .default([]),
});
export type CreateWalkthroughRequest = z.input<typeof createWalkthroughRequestSchema>;

export const createWalkthroughResponseSchema = z.object({
  walkthrough: walkthroughSchema,
  /** Where the app PUTs the recording. Valid for this one upload only. */
  uploadUrl: z.string().url(),
  /** One upload URL per requested photo, in the order they were requested. */
  photoUploads: z.array(z.object({ photoId: z.string().min(1), uploadUrl: z.string().url() })),
});
export type CreateWalkthroughResponse = z.infer<typeof createWalkthroughResponseSchema>;

/** GET /v1/walkthroughs/:walkthroughId and POST /v1/walkthroughs/:walkthroughId/complete */
export const walkthroughResponseSchema = z.object({ walkthrough: walkthroughSchema });
export type WalkthroughResponse = z.infer<typeof walkthroughResponseSchema>;

/** A walkthrough as shown in the supervisor's list. */
export const walkthroughSummarySchema = walkthroughSchema
  .pick({
    id: true,
    propertyId: true,
    areaId: true,
    status: true,
    failureReason: true,
    createdAt: true,
  })
  .extend({ propertyName: z.string(), departmentName: z.string(), areaName: z.string() });
export type WalkthroughSummary = z.infer<typeof walkthroughSummarySchema>;

/** GET /v1/walkthroughs */
export const listWalkthroughsResponseSchema = z.object({
  walkthroughs: z.array(walkthroughSummarySchema),
});
export type ListWalkthroughsResponse = z.infer<typeof listWalkthroughsResponseSchema>;

/** A draft as shown in the manager's inbox. */
export const draftSummarySchema = manualDraftSchema
  .pick({ id: true, propertyId: true, areaId: true, status: true, createdAt: true })
  .extend({
    propertyName: z.string(),
    departmentName: z.string(),
    areaName: z.string(),
    stepCount: z.number().int().nonnegative(),
    openQuestionCount: z.number().int().nonnegative(),
  });
export type DraftSummary = z.infer<typeof draftSummarySchema>;

/** GET /v1/drafts?status=pending_review */
export const listDraftsQuerySchema = z.object({ status: draftStatusSchema.optional() });
export const listDraftsResponseSchema = z.object({ drafts: z.array(draftSummarySchema) });
export type ListDraftsResponse = z.infer<typeof listDraftsResponseSchema>;

/** GET /v1/drafts/:draftId */
export const getDraftResponseSchema = z.object({
  draft: manualDraftSchema,
  property: propertySchema,
  department: departmentSchema,
  area: areaSchema,
  /** The verbatim recording transcript the draft was written from. */
  transcript: transcriptSchema.nullable(),
});
export type GetDraftResponse = z.infer<typeof getDraftResponseSchema>;

/** POST /v1/drafts/:draftId/review */
export const reviewDraftRequestSchema = z.object({
  decision: z.enum(['publish', 'reject']),
  note: z.string().trim().max(1000).optional(),
});
export type ReviewDraftRequest = z.infer<typeof reviewDraftRequestSchema>;

export const reviewDraftResponseSchema = z.object({ draft: manualDraftSchema });
export type ReviewDraftResponse = z.infer<typeof reviewDraftResponseSchema>;

const editedText = z.string().trim().min(1).max(2000);

/**
 * PUT /v1/drafts/:draftId/content
 * A manager's edits, written in one language. Items left out are removed from the draft.
 * The server translates any changed text into the other language.
 */
export const editDraftRequestSchema = z.object({
  language: languageSchema,
  summary: editedText,
  estimatedMinutes: z
    .number()
    .int()
    .positive()
    .max(24 * 60)
    .nullable(),
  deadline: editedText.nullable(),
  steps: z.array(
    z.object({
      id: z.string().min(1),
      title: editedText,
      detail: editedText,
      /** Photos to show under this step. Left out means none. */
      photoIds: z.array(z.string().min(1)).default([]),
    }),
  ),
  warnings: z.array(z.object({ id: z.string().min(1), text: editedText })),
  accessNotes: z.array(z.object({ id: z.string().min(1), text: editedText })),
  /** Ids of the photos to keep. */
  photoIds: z.array(z.string().min(1)),
});
export type EditDraftRequest = z.infer<typeof editDraftRequestSchema>;

/** POST /v1/issues */
export const createIssueRequestSchema = z.object({
  propertyId: z.string().min(1),
  areaId: z.string().min(1),
  note: z.string().trim().min(1).max(MAX_ISSUE_NOTE_LENGTH),
  /** Details of the photo the app is about to upload; left out when there is none. */
  photo: z
    .object({
      contentType: photoContentTypeSchema,
      sizeBytes: z.number().int().positive().max(MAX_PHOTO_BYTES),
    })
    .nullable()
    .default(null),
});
export type CreateIssueRequest = z.input<typeof createIssueRequestSchema>;

/** An issue as shown in lists. The photo's storage details stay on the server. */
export const issueSummarySchema = issueSchema.omit({ photo: true }).extend({
  /** True once the photo has really arrived in storage. */
  hasPhoto: z.boolean(),
  propertyName: z.string(),
  departmentName: z.string(),
  areaName: z.string(),
});
export type IssueSummary = z.infer<typeof issueSummarySchema>;

export const createIssueResponseSchema = z.object({
  issue: issueSummarySchema,
  /** Where the app PUTs the photo, or null when the report has no photo. */
  photoUploadUrl: z.string().url().nullable(),
});
export type CreateIssueResponse = z.infer<typeof createIssueResponseSchema>;

/** GET /v1/issues?status=open */
export const listIssuesQuerySchema = z.object({ status: issueStatusSchema.optional() });
export const listIssuesResponseSchema = z.object({ issues: z.array(issueSummarySchema) });
export type ListIssuesResponse = z.infer<typeof listIssuesResponseSchema>;

/** POST /v1/issues/:issueId/resolve */
export const resolveIssueResponseSchema = z.object({ issue: issueSummarySchema });
export type ResolveIssueResponse = z.infer<typeof resolveIssueResponseSchema>;

const siteTextSchema = z.string().trim().min(1).max(MAX_SITE_INFO_TEXT_LENGTH);

/** POST /v1/properties/:propertyId/equipment. Typed in `language`; the other language is translated. */
export const createEquipmentRequestSchema = z.object({
  language: languageSchema,
  name: z.string().trim().min(1).max(120),
  usage: siteTextSchema,
  maintenance: siteTextSchema.nullable().default(null),
});
export type CreateEquipmentRequest = z.input<typeof createEquipmentRequestSchema>;
export const equipmentResponseSchema = z.object({ equipment: equipmentSchema });
export const listEquipmentResponseSchema = z.object({ equipment: z.array(equipmentSchema) });
export type ListEquipmentResponse = z.infer<typeof listEquipmentResponseSchema>;

/** POST /v1/properties/:propertyId/access-codes */
export const createAccessCodeRequestSchema = z.object({
  language: languageSchema,
  label: z.string().trim().min(1).max(120),
  code: z.string().trim().min(1).max(60),
});
export type CreateAccessCodeRequest = z.input<typeof createAccessCodeRequestSchema>;
export const accessCodeResponseSchema = z.object({ accessCode: accessCodeSchema });
export const listAccessCodesResponseSchema = z.object({
  accessCodes: z.array(accessCodeSchema),
});
export type ListAccessCodesResponse = z.infer<typeof listAccessCodesResponseSchema>;

/** DELETE responses */
export const deletedResponseSchema = z.object({ deleted: z.literal(true) });
