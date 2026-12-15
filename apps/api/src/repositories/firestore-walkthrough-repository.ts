import type { Firestore } from '@google-cloud/firestore';
import { type Walkthrough, walkthroughSchema } from '@wfm/shared';

import type { WalkthroughPatch, WalkthroughRepository } from './walkthrough-repository';

const COLLECTION = 'walkthroughs';

/** Walkthroughs in Firestore. Every document is validated on the way out. */
export class FirestoreWalkthroughRepository implements WalkthroughRepository {
  constructor(private readonly firestore: Firestore) {}

  async create(walkthrough: Walkthrough): Promise<void> {
    await this.firestore.collection(COLLECTION).doc(walkthrough.id).create(walkthrough);
  }

  async get(walkthroughId: string): Promise<Walkthrough | null> {
    const snapshot = await this.firestore.collection(COLLECTION).doc(walkthroughId).get();
    return snapshot.exists ? walkthroughSchema.parse(snapshot.data()) : null;
  }

  async listRecent(limit: number): Promise<Walkthrough[]> {
    const snapshot = await this.firestore
      .collection(COLLECTION)
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get();
    return snapshot.docs.map((doc) => walkthroughSchema.parse(doc.data()));
  }

  async update(
    walkthroughId: string,
    patch: WalkthroughPatch,
    updatedAt: string,
  ): Promise<Walkthrough> {
    const ref = this.firestore.collection(COLLECTION).doc(walkthroughId);
    await ref.update({ ...patch, updatedAt });
    return walkthroughSchema.parse((await ref.get()).data());
  }
}
