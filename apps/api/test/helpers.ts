import type { Language, Transcript } from '@wfm/shared';
import type { Hono } from 'hono';

import type { AiManualDraft, WalkthroughAi } from '../src/ai/walkthrough-ai';
import { createApp } from '../src/app';
import { loadConfig } from '../src/config';
import { InMemoryIssueRepository } from '../src/repositories/in-memory-issue-repository';
import { InMemorySiteInfoRepository } from '../src/repositories/in-memory-site-info-repository';
import { InMemoryManualRepository } from '../src/repositories/in-memory-manual-repository';
import { InMemoryPropertyRepository } from '../src/repositories/in-memory-property-repository';
import { InMemoryWalkthroughRepository } from '../src/repositories/in-memory-walkthrough-repository';
import { InMemoryMediaStorage } from '../src/storage/in-memory-media-storage';
import { loadSeeds } from '../src/seed';

const text = (en: string) => ({ en, es: `${en} (es)` });

export const TRANSCRIPT: Transcript = {
  segments: [
    { startSeconds: 0, endSeconds: 4, language: 'en', text: 'Empty the bins first.' },
    { startSeconds: 4, endSeconds: 9, language: 'en', text: 'Then water the plant.' },
  ],
};

/** A reply with one valid step, one step pointing at no real scope line, and one extra. */
export const AI_DRAFT: AiManualDraft = {
  summary: text('Restroom routine'),
  estimatedMinutes: 20,
  deadline: null,
  steps: [
    {
      title: text('Empty the bins'),
      detail: text('Empty both bins and replace the liners.'),
      scopeLineIndexes: [3, 3],
      sourceTimestampSeconds: 0,
    },
    {
      title: text('Polish the door handle'),
      detail: text('Polish it.'),
      scopeLineIndexes: [99],
      sourceTimestampSeconds: 2,
    },
  ],
  warnings: [{ text: text('Do not use the abrasive pad'), sourceTimestampSeconds: 3 }],
  accessNotes: [],
  saidButNotInScope: [{ text: text('Water the plant'), sourceTimestampSeconds: 4 }],
  followUpQuestions: [text('Which bin liners?')],
};

/** Scripted stand-in for the model: returns fixed replies and records what it was asked. */
export class FakeWalkthroughAi implements WalkthroughAi {
  transcript: Transcript = TRANSCRIPT;
  draft: AiManualDraft = AI_DRAFT;
  failTranscription = false;
  readonly transcribed: { uri: string; contentType: string }[] = [];

  async transcribe(recording: { uri: string; contentType: string }): Promise<Transcript> {
    this.transcribed.push(recording);
    if (this.failTranscription) throw new Error('model unavailable');
    return this.transcript;
  }

  async draftManual(): Promise<AiManualDraft> {
    return this.draft;
  }

  readonly translated: string[][] = [];

  async translate(request: { texts: readonly string[]; to: Language }): Promise<string[]> {
    this.translated.push([...request.texts]);
    return request.texts.map((text) => `${text} [${request.to}]`);
  }
}

export type TestHarness = {
  app: Hono;
  ai: FakeWalkthroughAi;
  media: InMemoryMediaStorage;
  /** Moves the clock the app reads forward, so records made one after another sort predictably. */
  advanceClock: (milliseconds: number) => void;
  /** Resolves once every background processing run started so far has finished. */
  settle: () => Promise<void>;
};

export function createTestHarness(env: Record<string, string> = {}): TestHarness {
  const ai = new FakeWalkthroughAi();
  const media = new InMemoryMediaStorage();
  const tasks: Promise<void>[] = [];
  let nextId = 1;
  let clockMs = Date.parse('2026-12-16T10:00:00.000Z');
  const app = createApp({
    config: loadConfig({ NODE_ENV: 'test', ...env }),
    propertyRepository: new InMemoryPropertyRepository(loadSeeds()),
    walkthroughRepository: new InMemoryWalkthroughRepository(),
    manualRepository: new InMemoryManualRepository(),
    issueRepository: new InMemoryIssueRepository(),
    siteInfoRepository: new InMemorySiteInfoRepository(),
    mediaStorage: media,
    walkthroughAi: ai,
    onBackgroundTask: (task) => tasks.push(task),
    now: () => new Date(clockMs),
    newId: () => `id-${nextId++}`,
  });
  return {
    app,
    ai,
    media,
    advanceClock: (milliseconds) => {
      clockMs += milliseconds;
    },
    settle: async () => void (await Promise.all(tasks)),
  };
}

export function createTestApp(): Hono {
  return createTestHarness().app;
}
