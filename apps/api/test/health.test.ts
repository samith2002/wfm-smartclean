import { healthResponseSchema } from '@wfm/shared';
import { describe, expect, it } from 'vitest';

import { loadConfig } from '../src/config';
import { createTestApp } from './helpers';

const app = createTestApp();

describe('GET /health', () => {
  it('returns a body matching the shared schema', async () => {
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    expect(healthResponseSchema.parse(await res.json()).status).toBe('ok');
  });

  it('returns a structured 404 for unknown routes', async () => {
    const res = await app.request('/nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: { code: 'not_found', message: 'Route not found' },
    });
  });
});

describe('loadConfig', () => {
  it('rejects an invalid port', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(/Invalid environment configuration/);
  });
});
