/**
 * Publishes a site's contract scope to a running API, which stores it in its database.
 * Publishing the same site again replaces it; departments and areas no longer in the file
 * are removed.
 *
 * Usage:
 *   API_URL=https://<service-url> ADMIN_API_KEY=<admin key> \
 *     npm run publish-property -w @wfm/api -- seed/<file>.json
 *
 * It talks to the API rather than to the database, so it needs no Google credentials
 * and every site goes through the same validation.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { propertySeedSchema } from '@wfm/shared';

async function main(): Promise<void> {
  const [seedPath] = process.argv.slice(2);
  const apiUrl = process.env.API_URL?.replace(/\/+$/, '');
  const adminKey = process.env.ADMIN_API_KEY;
  if (!seedPath || !apiUrl || !adminKey) {
    console.error('Usage: API_URL=… ADMIN_API_KEY=… publish-property <seed.json>');
    process.exit(2);
  }

  const seed = propertySeedSchema.parse(JSON.parse(await readFile(path.resolve(seedPath), 'utf8')));
  const response = await fetch(
    `${apiUrl}/v1/admin/properties/${encodeURIComponent(seed.property.id)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
      body: JSON.stringify(seed),
    },
  );
  const body = await response.text();
  if (!response.ok) {
    console.error(`Publishing failed with HTTP ${response.status}: ${body}`);
    process.exit(1);
  }
  console.log(`Published ${seed.property.name}: ${body}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
