import type { Issue, IssueStatus } from '@wfm/shared';

export type IssueFilter = Readonly<{ status?: IssueStatus }>;

/** Storage for problems reported by workers. */
export interface IssueRepository {
  create(issue: Issue): Promise<void>;
  get(issueId: string): Promise<Issue | null>;
  /** Matching issues, newest first. */
  list(filter?: IssueFilter): Promise<Issue[]>;
  /** Replaces the stored issue. */
  save(issue: Issue): Promise<void>;
}
