import { type PropertySeed, propertySeedSchema } from '@wfm/shared';

import galpinMotors from '../seed/galpin-motors.json' with { type: 'json' };

/**
 * Sample sites for the in-memory backend (local development and tests), validated on load.
 * Deployed environments read sites from Firestore; see scripts/publish-property.ts.
 */
export function loadSeeds(): PropertySeed[] {
  return [propertySeedSchema.parse(galpinMotors)];
}
