import type { ManualDraft, PublishedManual } from '@wfm/shared';

import type { DraftFilter, ManualRepository } from './manual-repository';

export class InMemoryManualRepository implements ManualRepository {
  private readonly drafts = new Map<string, ManualDraft>();
  private readonly manuals = new Map<string, PublishedManual>();

  async createDraft(draft: ManualDraft): Promise<void> {
    this.drafts.set(draft.id, draft);
  }

  async saveDraft(draft: ManualDraft): Promise<void> {
    this.drafts.set(draft.id, draft);
  }

  async getDraft(draftId: string): Promise<ManualDraft | null> {
    return this.drafts.get(draftId) ?? null;
  }

  async listDrafts(filter: DraftFilter = {}): Promise<ManualDraft[]> {
    return [...this.drafts.values()]
      .filter((draft) => filter.status === undefined || draft.status === filter.status)
      .filter((draft) => filter.propertyId === undefined || draft.propertyId === filter.propertyId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async recordReview(draft: ManualDraft, manual: PublishedManual | null): Promise<void> {
    this.drafts.set(draft.id, draft);
    if (manual) this.manuals.set(manual.areaId, manual);
  }

  async getManual(areaId: string): Promise<PublishedManual | null> {
    return this.manuals.get(areaId) ?? null;
  }

  async listManuals(propertyId: string): Promise<PublishedManual[]> {
    return [...this.manuals.values()].filter((manual) => manual.propertyId === propertyId);
  }
}
