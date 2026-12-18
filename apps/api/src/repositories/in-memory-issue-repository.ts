import type { Issue } from '@wfm/shared';

import type { IssueFilter, IssueRepository } from './issue-repository';

export class InMemoryIssueRepository implements IssueRepository {
  private readonly issues = new Map<string, Issue>();

  async create(issue: Issue): Promise<void> {
    this.issues.set(issue.id, issue);
  }

  async get(issueId: string): Promise<Issue | null> {
    return this.issues.get(issueId) ?? null;
  }

  async list(filter: IssueFilter = {}): Promise<Issue[]> {
    return [...this.issues.values()]
      .filter((issue) => filter.status === undefined || issue.status === filter.status)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async save(issue: Issue): Promise<void> {
    this.issues.set(issue.id, issue);
  }
}
