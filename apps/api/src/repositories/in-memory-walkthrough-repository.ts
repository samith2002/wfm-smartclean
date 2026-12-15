import type { Walkthrough } from '@wfm/shared';

import type { WalkthroughPatch, WalkthroughRepository } from './walkthrough-repository';

export class InMemoryWalkthroughRepository implements WalkthroughRepository {
  private readonly walkthroughs = new Map<string, Walkthrough>();

  async create(walkthrough: Walkthrough): Promise<void> {
    this.walkthroughs.set(walkthrough.id, walkthrough);
  }

  async get(walkthroughId: string): Promise<Walkthrough | null> {
    return this.walkthroughs.get(walkthroughId) ?? null;
  }

  async listRecent(limit: number): Promise<Walkthrough[]> {
    return [...this.walkthroughs.values()]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  async update(
    walkthroughId: string,
    patch: WalkthroughPatch,
    updatedAt: string,
  ): Promise<Walkthrough> {
    const current = this.walkthroughs.get(walkthroughId);
    if (!current) throw new Error(`Walkthrough ${walkthroughId} does not exist`);
    const next = { ...current, ...patch, updatedAt };
    this.walkthroughs.set(walkthroughId, next);
    return next;
  }
}
