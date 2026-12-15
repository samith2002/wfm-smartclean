import { describe, expect, it } from 'vitest';

import { loadConfig } from '../src/config';

describe('loadConfig', () => {
  it('defaults to the in-memory backend with no Google settings', () => {
    expect(loadConfig({})).toMatchObject({ gcp: null, apiKey: null, port: 8080 });
  });

  it('requires project, bucket and API key on the gcp backend', () => {
    expect(() => loadConfig({ BACKEND: 'gcp' })).toThrow(/GOOGLE_CLOUD_PROJECT/);
    expect(() =>
      loadConfig({ BACKEND: 'gcp', GOOGLE_CLOUD_PROJECT: 'p', MEDIA_BUCKET: 'b' }),
    ).toThrow(/API_KEY/);
  });

  it('reads the gcp backend settings', () => {
    const config = loadConfig({
      BACKEND: 'gcp',
      GOOGLE_CLOUD_PROJECT: 'p',
      MEDIA_BUCKET: 'b',
      API_KEY: 'k'.repeat(16),
      ADMIN_API_KEY: 'a'.repeat(24),
    });
    expect(config.gcp).toEqual({
      projectId: 'p',
      mediaBucket: 'b',
      vertexLocation: 'global',
      geminiModel: 'gemini-3.8-flash',
    });
  });
});
