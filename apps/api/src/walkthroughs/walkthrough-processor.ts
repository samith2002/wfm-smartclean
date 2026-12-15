import type { WalkthroughFailureReason } from '@wfm/shared';

import type { WalkthroughAi } from '../ai/walkthrough-ai';
import { log } from '../http/logger';
import type { ManualRepository } from '../repositories/manual-repository';
import type { PropertyRepository } from '../repositories/property-repository';
import type { WalkthroughRepository } from '../repositories/walkthrough-repository';
import type { MediaStorage } from '../storage/media-storage';
import { buildDraft } from './build-draft';

export type ProcessorDependencies = Readonly<{
  properties: PropertyRepository;
  walkthroughs: WalkthroughRepository;
  manuals: ManualRepository;
  media: MediaStorage;
  ai: WalkthroughAi;
  now: () => Date;
  newId: () => string;
}>;

/** Raised for failures the supervisor can act on; anything else is a generic processing error. */
class ProcessingFailure extends Error {
  constructor(readonly reason: WalkthroughFailureReason) {
    super(reason);
  }
}

/**
 * Runs an uploaded recording through the pipeline:
 * transcribe, save the transcript, draft the manual, save the draft for review.
 * Each stage is written to the walkthrough so the app can show progress.
 */
export class WalkthroughProcessor {
  constructor(private readonly deps: ProcessorDependencies) {}

  /** Never rejects: a failure is recorded on the walkthrough and logged. */
  async process(walkthroughId: string): Promise<void> {
    try {
      await this.run(walkthroughId);
    } catch (error) {
      const reason: WalkthroughFailureReason =
        error instanceof ProcessingFailure ? error.reason : 'processing_error';
      log('ERROR', 'walkthrough processing failed', {
        walkthroughId,
        reason,
        error: error instanceof Error ? error.message : String(error),
      });
      await this.deps.walkthroughs
        .update(walkthroughId, { status: 'failed', failureReason: reason }, this.timestamp())
        .catch((updateError: unknown) => {
          log('ERROR', 'could not record walkthrough failure', {
            walkthroughId,
            error: String(updateError),
          });
        });
    }
  }

  private async run(walkthroughId: string): Promise<void> {
    const { properties, walkthroughs, manuals, media, ai } = this.deps;

    const walkthrough = await walkthroughs.get(walkthroughId);
    if (!walkthrough) throw new Error(`Walkthrough ${walkthroughId} does not exist`);
    const [property, area] = await Promise.all([
      properties.getProperty(walkthrough.propertyId),
      properties.getArea(walkthrough.propertyId, walkthrough.areaId),
    ]);
    if (!property || !area) throw new Error(`Area ${walkthrough.areaId} no longer exists`);
    const department = await properties.getDepartment(area.propertyId, area.departmentId);
    if (!department) throw new Error(`Department ${area.departmentId} no longer exists`);

    const transcript = await ai.transcribe({
      uri: media.modelUri(walkthrough.media.objectPath),
      contentType: walkthrough.media.contentType,
    });
    if (transcript.segments.length === 0) throw new ProcessingFailure('no_speech');
    const transcribed = await walkthroughs.update(
      walkthroughId,
      { status: 'drafting', transcript },
      this.timestamp(),
    );

    const reply = await ai.draftManual({
      propertyName: property.name,
      departmentName: department.name,
      areaName: area.name,
      scopeLines: area.scopeLines,
      transcript,
    });
    const draft = buildDraft({
      draftId: this.deps.newId(),
      walkthrough: transcribed,
      area,
      reply,
      createdAt: this.timestamp(),
    });
    await manuals.createDraft(draft);
    await walkthroughs.update(
      walkthroughId,
      { status: 'draft_ready', draftId: draft.id },
      this.timestamp(),
    );
    log('INFO', 'walkthrough draft ready', { walkthroughId, draftId: draft.id });
  }

  private timestamp(): string {
    return this.deps.now().toISOString();
  }
}
