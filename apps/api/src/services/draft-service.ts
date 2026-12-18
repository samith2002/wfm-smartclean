import type {
  Area,
  DraftStatus,
  EditDraftRequest,
  Language,
  LocalizedText,
  DraftSummary,
  GetDraftResponse,
  ListDraftsResponse,
  ManualDraft,
  PublishedManual,
  ReviewDraftRequest,
  ReviewDraftResponse,
} from '@wfm/shared';

import type { WalkthroughAi } from '../ai/walkthrough-ai';
import { BadRequestError, ConflictError, NotFoundError } from '../http/errors';
import type { ManualRepository } from '../repositories/manual-repository';
import type { PropertyRepository } from '../repositories/property-repository';
import type { WalkthroughRepository } from '../repositories/walkthrough-repository';

export type DraftServiceDependencies = Readonly<{
  properties: PropertyRepository;
  walkthroughs: WalkthroughRepository;
  manuals: ManualRepository;
  ai: WalkthroughAi;
  now: () => Date;
}>;

/** Manager-side flow: see drafts, read one against the contract, publish or reject it. */
export class DraftService {
  constructor(private readonly deps: DraftServiceDependencies) {}

  async list(status?: DraftStatus): Promise<ListDraftsResponse> {
    const drafts = await this.deps.manuals.listDrafts(status === undefined ? {} : { status });
    const summaries = await Promise.all(drafts.map((draft) => this.summarise(draft)));
    return { drafts: summaries.filter((summary) => summary !== null) };
  }

  async get(draftId: string): Promise<GetDraftResponse> {
    const draft = await this.requireDraft(draftId);
    const { properties, walkthroughs } = this.deps;
    const [property, area, walkthrough] = await Promise.all([
      properties.getProperty(draft.propertyId),
      properties.getArea(draft.propertyId, draft.areaId),
      walkthroughs.get(draft.walkthroughId),
    ]);
    if (!property || !area) throw new NotFoundError('Area');
    const department = await properties.getDepartment(draft.propertyId, area.departmentId);
    if (!department) throw new NotFoundError('Department');
    return { draft, property, department, area, transcript: walkthrough?.transcript ?? null };
  }

  /**
   * Applies a manager's edits to a draft that is still waiting for review.
   * The manager writes in one language; every text they changed is translated into the other,
   * so the two languages never drift apart. Unchanged texts keep their existing translation.
   * Steps can be reworded or removed but not added: a step only exists if the walkthrough
   * tied it to a contract scope line.
   */
  async edit(draftId: string, request: EditDraftRequest): Promise<ReviewDraftResponse> {
    const draft = await this.requirePending(draftId);
    const area = await this.deps.properties.getArea(draft.propertyId, draft.areaId);
    if (!area) throw new NotFoundError('Area');

    const { language } = request;
    const other: Language = language === 'en' ? 'es' : 'en';
    const changed: string[] = [];
    const pending: { text: string; apply: (translated: string) => void }[] = [];

    /** Returns the localized text to store, scheduling a translation if the wording changed. */
    const localize = (edited: string, previous: LocalizedText | null): LocalizedText => {
      if (previous && previous[language] === edited) return previous;
      const result = { ...(previous ?? { en: edited, es: edited }), [language]: edited };
      changed.push(edited);
      pending.push({ text: edited, apply: (translated) => (result[other] = translated) });
      return result;
    };

    const { content } = draft;
    const knownPhotoIds = new Set(content.photos.map((photo) => photo.id));
    const keptPhotoIds = new Set(request.photoIds.filter((id) => knownPhotoIds.has(id)));
    const steps = request.steps.map((edit) => {
      const step = content.steps.find((candidate) => candidate.id === edit.id);
      if (!step) throw new BadRequestError(`Unknown step "${edit.id}"`);
      const unknownPhoto = edit.photoIds.find((id) => !knownPhotoIds.has(id));
      if (unknownPhoto !== undefined) throw new BadRequestError(`Unknown photo "${unknownPhoto}"`);
      return {
        ...step,
        title: localize(edit.title, step.title),
        detail: localize(edit.detail, step.detail),
        // A photo the manager removed from the draft also leaves every step it was attached to.
        photoIds: [...new Set(edit.photoIds)].filter((id) => keptPhotoIds.has(id)),
      };
    });
    const editNotes = (
      kind: string,
      edits: EditDraftRequest['warnings'],
      existing: typeof content.warnings,
    ) =>
      edits.map((edit) => {
        const note = existing.find((candidate) => candidate.id === edit.id);
        if (!note) throw new BadRequestError(`Unknown ${kind} "${edit.id}"`);
        return { ...note, text: localize(edit.text, note.text) };
      });
    const warnings = editNotes('warning', request.warnings, content.warnings);
    const accessNotes = editNotes('access note', request.accessNotes, content.accessNotes);
    const summary = localize(request.summary, content.summary);
    const deadline =
      request.deadline === null ? null : localize(request.deadline, content.deadline);

    const translations = await this.deps.ai.translate({
      texts: changed,
      from: language,
      to: other,
    });
    pending.forEach((item, index) => {
      const translated = translations[index];
      if (!translated) throw new Error('Translation returned too few texts');
      item.apply(translated);
    });

    const edited: ManualDraft = {
      ...draft,
      content: {
        summary,
        estimatedMinutes: request.estimatedMinutes,
        deadline,
        steps: steps.map((step, order) => ({ ...step, order })),
        warnings,
        accessNotes,
        photos: content.photos.filter((photo) => keptPhotoIds.has(photo.id)),
      },
      scopeLinesNotCovered: uncoveredScopeLines(area, steps),
    };
    await this.deps.manuals.saveDraft(edited);
    return { draft: edited };
  }

  /** A draft can be decided once. Publishing replaces the area's current manual. */
  async review(draftId: string, request: ReviewDraftRequest): Promise<ReviewDraftResponse> {
    const draft = await this.requirePending(draftId);
    if (request.decision === 'publish' && draft.content.steps.length === 0) {
      throw new BadRequestError('This draft has no steps that match the contract scope');
    }

    const reviewedAt = this.deps.now().toISOString();
    const reviewed: ManualDraft = {
      ...draft,
      status: request.decision === 'publish' ? 'published' : 'rejected',
      reviewedAt,
      reviewNote: request.note ? request.note : null,
    };
    const manual: PublishedManual | null =
      request.decision === 'publish'
        ? {
            areaId: draft.areaId,
            propertyId: draft.propertyId,
            draftId: draft.id,
            walkthroughId: draft.walkthroughId,
            content: draft.content,
            publishedAt: reviewedAt,
          }
        : null;
    await this.deps.manuals.recordReview(reviewed, manual);
    return { draft: reviewed };
  }

  private async summarise(draft: ManualDraft): Promise<DraftSummary | null> {
    const { properties } = this.deps;
    const [property, area] = await Promise.all([
      properties.getProperty(draft.propertyId),
      properties.getArea(draft.propertyId, draft.areaId),
    ]);
    // A draft whose area has since been removed cannot be reviewed, so it is left out.
    if (!property || !area) return null;
    const department = await properties.getDepartment(draft.propertyId, area.departmentId);
    if (!department) return null;
    return {
      id: draft.id,
      propertyId: draft.propertyId,
      areaId: draft.areaId,
      status: draft.status,
      createdAt: draft.createdAt,
      propertyName: property.name,
      departmentName: department.name,
      areaName: area.name,
      stepCount: draft.content.steps.length,
      openQuestionCount: draft.followUpQuestions.length,
    };
  }

  private async requirePending(draftId: string): Promise<ManualDraft> {
    const draft = await this.requireDraft(draftId);
    if (draft.status !== 'pending_review') {
      throw new ConflictError('This draft has already been reviewed');
    }
    return draft;
  }

  private async requireDraft(draftId: string): Promise<ManualDraft> {
    const draft = await this.deps.manuals.getDraft(draftId);
    if (!draft) throw new NotFoundError('Draft');
    return draft;
  }
}

function uncoveredScopeLines(area: Area, steps: readonly { scopeLineIds: string[] }[]): string[] {
  const covered = new Set(steps.flatMap((step) => step.scopeLineIds));
  return area.scopeLines.filter((line) => !covered.has(line.id)).map((line) => line.id);
}
