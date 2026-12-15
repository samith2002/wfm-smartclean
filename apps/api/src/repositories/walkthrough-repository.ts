import type { Walkthrough } from '@wfm/shared';

export type WalkthroughPatch = Partial<
  Pick<Walkthrough, 'status' | 'transcript' | 'draftId' | 'failureReason' | 'photos'>
>;

/** Storage for supervisor walkthrough recordings and their processing state. */
export interface WalkthroughRepository {
  create(walkthrough: Walkthrough): Promise<void>;
  get(walkthroughId: string): Promise<Walkthrough | null>;
  /** The most recently created walkthroughs, newest first. */
  listRecent(limit: number): Promise<Walkthrough[]>;
  /** Applies `patch`, stamps `updatedAt`, and returns the result. Throws if the id is unknown. */
  update(walkthroughId: string, patch: WalkthroughPatch, updatedAt: string): Promise<Walkthrough>;
}
