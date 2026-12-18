import type { Area, ManualDraft, ManualNote, ManualStep, Walkthrough } from '@wfm/shared';

import type { AiManualDraft } from '../ai/walkthrough-ai';

type AiNote = AiManualDraft['warnings'][number];

function toNotes(prefix: string, notes: readonly AiNote[]): ManualNote[] {
  return notes.map((note, index) => ({ id: `${prefix}-${index + 1}`, ...note }));
}

/**
 * Turns the model's reply into a draft, enforcing the rules the model was only asked to follow:
 *  - a step must point at real contract scope lines of this area, otherwise it is demoted
 *    to "said but not in scope" and can never be published as an instruction;
 *  - which scope lines went unmentioned is computed here, not taken from the model.
 */
export function buildDraft(input: {
  draftId: string;
  walkthrough: Walkthrough;
  area: Area;
  reply: AiManualDraft;
  createdAt: string;
}): ManualDraft {
  const { area, reply, walkthrough } = input;
  const steps: ManualStep[] = [];
  const demoted: AiNote[] = [];
  const covered = new Set<string>();

  for (const step of reply.steps) {
    const scopeLineIds = [
      ...new Set(
        step.scopeLineIndexes
          .map((index) => area.scopeLines[index]?.id)
          .filter((id): id is string => id !== undefined),
      ),
    ];
    if (scopeLineIds.length === 0) {
      demoted.push({ text: step.title, sourceTimestampSeconds: step.sourceTimestampSeconds });
      continue;
    }
    for (const id of scopeLineIds) covered.add(id);
    steps.push({
      id: `step-${steps.length + 1}`,
      order: steps.length,
      title: step.title,
      detail: step.detail,
      scopeLineIds,
      photoIds: [],
      sourceTimestampSeconds: step.sourceTimestampSeconds,
    });
  }

  return {
    id: input.draftId,
    walkthroughId: walkthrough.id,
    propertyId: area.propertyId,
    departmentId: area.departmentId,
    areaId: area.id,
    status: 'pending_review',
    content: {
      summary: reply.summary,
      estimatedMinutes: reply.estimatedMinutes,
      deadline: reply.deadline,
      steps,
      warnings: toNotes('warning', reply.warnings),
      accessNotes: toNotes('access', reply.accessNotes),
      photos: walkthrough.photos.map((photo) => ({
        id: photo.id,
        walkthroughId: walkthrough.id,
        contentType: photo.contentType,
      })),
    },
    followUpQuestions: reply.followUpQuestions,
    scopeLinesNotCovered: area.scopeLines
      .filter((line) => !covered.has(line.id))
      .map((line) => line.id),
    saidButNotInScope: toNotes('extra', [...reply.saidButNotInScope, ...demoted]),
    createdAt: input.createdAt,
    reviewedAt: null,
    reviewNote: null,
  };
}
