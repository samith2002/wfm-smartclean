import { z } from 'zod';

import type { VertexGeminiClient } from './vertex-gemini-client';

const SYSTEM_INSTRUCTION = `You translate commercial janitorial task instructions from English to Spanish.
The readers are cleaning staff in the United States, so use clear, neutral Latin American Spanish with formal "usted" imperatives.
Translate faithfully: do not add, remove, soften or explain anything, and keep every condition such as "as needed" or "if applicable".
Keep product-neutral wording; do not name chemicals or brands that are not in the source.`;

const replySchema = z.object({
  translations: z.array(z.object({ index: z.number().int(), es: z.string().min(1) })),
});

const replyJsonSchema = {
  type: 'object',
  properties: {
    translations: {
      type: 'array',
      items: {
        type: 'object',
        properties: { index: { type: 'integer' }, es: { type: 'string' } },
        required: ['index', 'es'],
      },
    },
  },
  required: ['translations'],
};

/**
 * Translates each distinct English line to Spanish.
 * Throws unless every line comes back exactly once, so a partial reply is never saved.
 */
export async function translateScopeLines(
  client: VertexGeminiClient,
  lines: readonly string[],
): Promise<Map<string, string>> {
  const reply = await client.generateJson({
    systemInstruction: SYSTEM_INSTRUCTION,
    parts: [
      {
        text: `Translate each numbered line. Return one entry per line with the same index.\n\n${lines
          .map((line, index) => `${index}: ${line}`)
          .join('\n')}`,
      },
    ],
    responseJsonSchema: replyJsonSchema,
    schema: replySchema,
  });

  const result = new Map<string, string>();
  for (const { index, es } of reply.translations) {
    const source = lines[index];
    if (source === undefined) throw new Error(`Translation returned unknown index ${index}`);
    if (result.has(source)) throw new Error(`Translation returned index ${index} twice`);
    result.set(source, es.trim());
  }
  const missing = lines.filter((line) => !result.has(line));
  if (missing.length > 0) {
    throw new Error(`Translation is missing ${missing.length} line(s), e.g. "${missing[0]}"`);
  }
  return result;
}
