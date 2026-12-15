import type { DraftStatus, ManualDraft, PublishedManual } from '@wfm/shared';

export type DraftFilter = Readonly<{ status?: DraftStatus; propertyId?: string }>;

/** Storage for AI-written drafts and the approved manuals employees see. */
export interface ManualRepository {
  createDraft(draft: ManualDraft): Promise<void>;
  getDraft(draftId: string): Promise<ManualDraft | null>;
  /** Replaces a draft that is still waiting for review, e.g. after a manager edits it. */
  saveDraft(draft: ManualDraft): Promise<void>;
  /** Matching drafts, newest first. */
  listDrafts(filter?: DraftFilter): Promise<ManualDraft[]>;
  /**
   * Saves a manager's decision. When `manual` is given it becomes the area's published
   * manual in the same atomic write, so a draft is never "published" without its manual.
   */
  recordReview(draft: ManualDraft, manual: PublishedManual | null): Promise<void>;
  getManual(areaId: string): Promise<PublishedManual | null>;
  listManuals(propertyId: string): Promise<PublishedManual[]>;
}
