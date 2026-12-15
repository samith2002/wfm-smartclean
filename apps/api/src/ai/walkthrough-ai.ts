import type { Language, ScopeLine, Transcript } from '@wfm/shared';
import { z } from 'zod';

const localized = z.object({ en: z.string().min(1), es: z.string().min(1) });
const timestamp = z.number().nonnegative().nullable();
const note = z.object({ text: localized, sourceTimestampSeconds: timestamp });

/**
 * What the model returns when asked to draft a manual.
 * Scope lines are referred to by their position in the list it was given, never by free text,
 * so the server can check every reference.
 */
export const aiManualDraftSchema = z.object({
  summary: localized,
  estimatedMinutes: z.number().int().positive().nullable(),
  deadline: localized.nullable(),
  steps: z.array(
    z.object({
      title: localized,
      detail: localized,
      scopeLineIndexes: z.array(z.number().int()),
      sourceTimestampSeconds: timestamp,
    }),
  ),
  warnings: z.array(note),
  accessNotes: z.array(note),
  saidButNotInScope: z.array(note),
  followUpQuestions: z.array(localized),
});
export type AiManualDraft = z.infer<typeof aiManualDraftSchema>;

export type DraftManualInput = Readonly<{
  propertyName: string;
  departmentName: string;
  areaName: string;
  scopeLines: readonly ScopeLine[];
  transcript: Transcript;
}>;

/** The AI steps of the pipeline. Kept behind an interface so tests never call a model. */
export interface WalkthroughAi {
  /** Writes down what is said in a recording, verbatim, with timings. */
  transcribe(recording: { uri: string; contentType: string }): Promise<Transcript>;
  /** Turns a transcript into draft instructions for one area. */
  draftManual(input: DraftManualInput): Promise<AiManualDraft>;
  /** Translates instruction texts; returns one translation per input, in the same order. */
  translate(request: { texts: readonly string[]; from: Language; to: Language }): Promise<string[]>;
}
