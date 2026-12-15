import type { Firestore, Query } from '@google-cloud/firestore';
import {
  type ManualDraft,
  manualDraftSchema,
  type PublishedManual,
  publishedManualSchema,
} from '@wfm/shared';

import type { DraftFilter, ManualRepository } from './manual-repository';

const DRAFTS = 'drafts';
/** One document per area, keyed by area id: publishing again replaces the previous manual. */
const MANUALS = 'manuals';

/** Drafts and published manuals in Firestore. Every document is validated on the way out. */
export class FirestoreManualRepository implements ManualRepository {
  constructor(private readonly firestore: Firestore) {}

  async createDraft(draft: ManualDraft): Promise<void> {
    await this.firestore.collection(DRAFTS).doc(draft.id).create(draft);
  }

  async saveDraft(draft: ManualDraft): Promise<void> {
    await this.firestore.collection(DRAFTS).doc(draft.id).set(draft);
  }

  async getDraft(draftId: string): Promise<ManualDraft | null> {
    const snapshot = await this.firestore.collection(DRAFTS).doc(draftId).get();
    return snapshot.exists ? manualDraftSchema.parse(snapshot.data()) : null;
  }

  async listDrafts(filter: DraftFilter = {}): Promise<ManualDraft[]> {
    // Equality filters only, sorted here, so no composite index has to be deployed.
    let query: Query = this.firestore.collection(DRAFTS);
    if (filter.status !== undefined) query = query.where('status', '==', filter.status);
    if (filter.propertyId !== undefined) {
      query = query.where('propertyId', '==', filter.propertyId);
    }
    const snapshot = await query.get();
    return snapshot.docs
      .map((doc) => manualDraftSchema.parse(doc.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async recordReview(draft: ManualDraft, manual: PublishedManual | null): Promise<void> {
    const batch = this.firestore.batch();
    batch.set(this.firestore.collection(DRAFTS).doc(draft.id), draft);
    if (manual) batch.set(this.firestore.collection(MANUALS).doc(manual.areaId), manual);
    await batch.commit();
  }

  async getManual(areaId: string): Promise<PublishedManual | null> {
    const snapshot = await this.firestore.collection(MANUALS).doc(areaId).get();
    return snapshot.exists ? publishedManualSchema.parse(snapshot.data()) : null;
  }

  async listManuals(propertyId: string): Promise<PublishedManual[]> {
    const snapshot = await this.firestore
      .collection(MANUALS)
      .where('propertyId', '==', propertyId)
      .get();
    return snapshot.docs.map((doc) => publishedManualSchema.parse(doc.data()));
  }
}
