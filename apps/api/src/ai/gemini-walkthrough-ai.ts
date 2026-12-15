import { type Language, type Transcript, transcriptSchema } from '@wfm/shared';
import { z } from 'zod';

import type { VertexGeminiClient } from './vertex-gemini-client';
import {
  type AiManualDraft,
  aiManualDraftSchema,
  type DraftManualInput,
  type WalkthroughAi,
} from './walkthrough-ai';

const TRANSCRIBE_INSTRUCTION = `You transcribe recordings made by janitorial supervisors walking through a building.
Write down exactly what is said, in the language it is spoken (English or Spanish). Do not translate, summarise, correct or add anything.
Split the speech into short segments of one or two sentences, each with its start and end time in seconds from the beginning of the recording.
If nothing is said, return an empty list of segments. Never invent speech.`;

const DRAFT_INSTRUCTION = `You turn a janitorial supervisor's walkthrough transcript into draft cleaning instructions for one area of a building. A manager reviews your draft before any employee sees it.

Rules you must never break:
1. The numbered CONTRACT SCOPE lines are the only tasks the cleaning company is obliged to do. Every step you write must carry out at least one of them: list their numbers in scopeLineIndexes.
2. Use only what the supervisor actually said. Do not add cleaning methods, chemicals, products, dilution ratios, safety precautions, times or locations that are not in the transcript.
3. If the supervisor mentions work that matches no contract scope line, do not make it a step. Put it in saidButNotInScope.
4. warnings are things the supervisor said to avoid or be careful about. accessNotes are things the supervisor said about getting in, keys, or where supplies are kept. Only include what was said.
5. Set estimatedMinutes and deadline only if the supervisor stated them; otherwise null.
6. If something a cleaner would need is unclear or contradictory in the transcript, ask about it in followUpQuestions instead of guessing.
7. Do not list contract scope lines the supervisor skipped; the system works that out itself.

Writing style: short, plain sentences a new cleaner can follow. Give every text in both English ("en") and neutral Latin American Spanish with formal "usted" imperatives ("es"), with the same meaning in both.
Order the steps the way the supervisor said to do them. sourceTimestampSeconds is the start time of the transcript segment the item comes from.`;

const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  es: 'neutral Latin American Spanish with formal "usted" imperatives',
};

/** Translations normally take a few seconds; two attempts fit inside the app's own limit. */
const TRANSLATE_TIMEOUT_MS = 25_000;

const translateInstruction = (from: Language, to: Language) =>
  `You translate janitorial cleaning instructions from ${LANGUAGE_NAMES[from]} to ${LANGUAGE_NAMES[to]}.
Translate faithfully: do not add, remove, soften or explain anything. Do not name chemicals, products or brands that are not in the source.`;

const translationReplySchema = z.object({
  translations: z.array(z.object({ index: z.number().int(), text: z.string().min(1) })),
});

const TRANSLATION_JSON_SCHEMA = {
  type: 'object',
  properties: {
    translations: {
      type: 'array',
      items: {
        type: 'object',
        properties: { index: { type: 'integer' }, text: { type: 'string' } },
        required: ['index', 'text'],
      },
    },
  },
  required: ['translations'],
};

const localized = {
  type: 'object',
  properties: { en: { type: 'string' }, es: { type: 'string' } },
  required: ['en', 'es'],
};
const timestamp = { type: ['number', 'null'] };
const noteList = {
  type: 'array',
  items: {
    type: 'object',
    properties: { text: localized, sourceTimestampSeconds: timestamp },
    required: ['text', 'sourceTimestampSeconds'],
  },
};

const TRANSCRIPT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    segments: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          startSeconds: { type: 'number' },
          endSeconds: { type: 'number' },
          language: { type: 'string', enum: ['en', 'es', 'other'] },
          text: { type: 'string' },
        },
        required: ['startSeconds', 'endSeconds', 'language', 'text'],
      },
    },
  },
  required: ['segments'],
};

const DRAFT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    summary: localized,
    estimatedMinutes: { type: ['integer', 'null'] },
    deadline: { anyOf: [localized, { type: 'null' }] },
    steps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: localized,
          detail: localized,
          scopeLineIndexes: { type: 'array', items: { type: 'integer' } },
          sourceTimestampSeconds: timestamp,
        },
        required: ['title', 'detail', 'scopeLineIndexes', 'sourceTimestampSeconds'],
      },
    },
    warnings: noteList,
    accessNotes: noteList,
    saidButNotInScope: noteList,
    followUpQuestions: { type: 'array', items: localized },
  },
  required: [
    'summary',
    'estimatedMinutes',
    'deadline',
    'steps',
    'warnings',
    'accessNotes',
    'saidButNotInScope',
    'followUpQuestions',
  ],
};

/** Builds the text the drafting model sees. Exported so tests can pin the wording. */
export function buildDraftPrompt(input: DraftManualInput): string {
  const scope = input.scopeLines.map((line, index) => `${index}: ${line.text}`).join('\n');
  const transcript = input.transcript.segments
    .map((segment) => `[${segment.startSeconds.toFixed(1)}s] ${segment.text}`)
    .join('\n');
  return [
    `PROPERTY: ${input.propertyName}`,
    `DEPARTMENT: ${input.departmentName}`,
    `AREA: ${input.areaName}`,
    '',
    'CONTRACT SCOPE:',
    scope,
    '',
    'TRANSCRIPT:',
    transcript,
  ].join('\n');
}

/** The walkthrough AI steps, run on Gemini through Vertex AI. */
export class GeminiWalkthroughAi implements WalkthroughAi {
  constructor(private readonly client: VertexGeminiClient) {}

  transcribe(recording: { uri: string; contentType: string }): Promise<Transcript> {
    return this.client.generateJson({
      systemInstruction: TRANSCRIBE_INSTRUCTION,
      parts: [
        { fileData: { fileUri: recording.uri, mimeType: recording.contentType } },
        { text: 'Transcribe this recording.' },
      ],
      responseJsonSchema: TRANSCRIPT_JSON_SCHEMA,
      schema: transcriptSchema,
    });
  }

  draftManual(input: DraftManualInput): Promise<AiManualDraft> {
    return this.client.generateJson({
      systemInstruction: DRAFT_INSTRUCTION,
      parts: [{ text: buildDraftPrompt(input) }],
      responseJsonSchema: DRAFT_JSON_SCHEMA,
      schema: aiManualDraftSchema,
    });
  }

  async translate(request: {
    texts: readonly string[];
    from: Language;
    to: Language;
  }): Promise<string[]> {
    if (request.texts.length === 0) return [];
    const ask = () =>
      this.client.generateJson({
        timeoutMs: TRANSLATE_TIMEOUT_MS,
        systemInstruction: translateInstruction(request.from, request.to),
        parts: [
          {
            text: `Translate each numbered text. Return one entry per text with the same index.\n\n${request.texts
              .map((text, index) => `${index}: ${text}`)
              .join('\n')}`,
          },
        ],
        responseJsonSchema: TRANSLATION_JSON_SCHEMA,
        schema: translationReplySchema,
      });
    // A person is waiting on this, so a stalled call is cut short and tried once more.
    const reply = await ask().catch((error: unknown) => {
      if (error instanceof Error && error.name === 'TimeoutError') return ask();
      throw error;
    });
    const byIndex = new Map(reply.translations.map((entry) => [entry.index, entry.text.trim()]));
    // A partial reply would leave one language stale, so it is treated as a failure.
    return request.texts.map((_, index) => {
      const translated = byIndex.get(index);
      if (!translated) throw new Error(`Translation is missing text ${index}`);
      return translated;
    });
  }
}
