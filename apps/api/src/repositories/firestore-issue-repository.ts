import type { Firestore, Query } from '@google-cloud/firestore';
import { type Issue, issueSchema } from '@wfm/shared';

import type { IssueFilter, IssueRepository } from './issue-repository';

const COLLECTION = 'issues';

/** Reported problems in Firestore. Every document is validated on the way out. */
export class FirestoreIssueRepository implements IssueRepository {
  constructor(private readonly firestore: Firestore) {}

  async create(issue: Issue): Promise<void> {
    await this.firestore.collection(COLLECTION).doc(issue.id).create(issue);
  }

  async get(issueId: string): Promise<Issue | null> {
    const snapshot = await this.firestore.collection(COLLECTION).doc(issueId).get();
    return snapshot.exists ? issueSchema.parse(snapshot.data()) : null;
  }

  async list(filter: IssueFilter = {}): Promise<Issue[]> {
    // An equality filter only, sorted here, so no composite index has to be deployed.
    let query: Query = this.firestore.collection(COLLECTION);
    if (filter.status !== undefined) query = query.where('status', '==', filter.status);
    const snapshot = await query.get();
    return snapshot.docs
      .map((doc) => issueSchema.parse(doc.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async save(issue: Issue): Promise<void> {
    await this.firestore.collection(COLLECTION).doc(issue.id).set(issue);
  }
}
