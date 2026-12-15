/**
 * Fills in machine Spanish translations for every task line of a seed file.
 *
 * Usage:
 *   GOOGLE_ACCESS_TOKEN=$(gcloud auth print-access-token) GOOGLE_CLOUD_PROJECT=<project> \
 *     npm run translate-seed -w @wfm/api -- seed/<file>.json
 *
 * The token is passed in explicitly so the script never falls back to whatever
 * default credentials happen to be on the machine.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { propertySeedSchema } from '@wfm/shared';

import { translateScopeLines } from '../src/ai/translate-scope-lines';
import { VertexGeminiClient } from '../src/ai/vertex-gemini-client';

async function main(): Promise<void> {
  const [seedPath] = process.argv.slice(2);
  const token = process.env.GOOGLE_ACCESS_TOKEN;
  const projectId = process.env.GOOGLE_CLOUD_PROJECT;
  if (!seedPath || !token || !projectId) {
    console.error('Usage: GOOGLE_ACCESS_TOKEN=… GOOGLE_CLOUD_PROJECT=… translate-seed <seed.json>');
    process.exit(2);
  }

  const file = path.resolve(seedPath);
  const seed = propertySeedSchema.parse(JSON.parse(await readFile(file, 'utf8')));
  const distinct = [...new Set(seed.areas.flatMap((area) => area.scopeLines.map((l) => l.text)))];

  const client = new VertexGeminiClient({
    projectId,
    location: process.env.VERTEX_LOCATION ?? 'global',
    model: process.env.GEMINI_MODEL ?? 'gemini-3.8-flash',
    getAccessToken: async () => token,
  });
  const translations = await translateScopeLines(client, distinct);

  for (const area of seed.areas) {
    for (const line of area.scopeLines) {
      line.textEs = translations.get(line.text) ?? null;
    }
  }
  await writeFile(file, `${JSON.stringify(propertySeedSchema.parse(seed), null, 2)}\n`, 'utf8');
  console.log(`Translated ${distinct.length} distinct lines in ${seedPath}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
