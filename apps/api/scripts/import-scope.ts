/**
 * Converts a WFM scope-of-work Word document into a seed JSON file.
 *
 * Usage: npm run import-scope -w @wfm/api -- <scope.docx> "<Property name>" <out.json>
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

import mammoth from 'mammoth';

import { parseScopeText } from '../src/scope-import/parse-scope';

async function main(): Promise<void> {
  const [docxPath, propertyName, outPath] = process.argv.slice(2);
  if (!docxPath || !propertyName || !outPath) {
    console.error('Usage: import-scope <scope.docx> "<Property name>" <out.json>');
    process.exit(2);
  }

  const { value: text } = await mammoth.extractRawText({ path: path.resolve(docxPath) });
  const { seed, warnings } = parseScopeText(text, propertyName);

  await writeFile(path.resolve(outPath), `${JSON.stringify(seed, null, 2)}\n`, 'utf8');

  const taskCount = seed.areas.reduce((sum, area) => sum + area.scopeLines.length, 0);
  console.log(
    `${seed.property.name}: ${seed.departments.length} departments, ${seed.areas.length} areas, ${taskCount} tasks -> ${outPath}`,
  );
  for (const warning of warnings) {
    console.warn(`warning (line ${warning.line}): ${warning.message}`);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
