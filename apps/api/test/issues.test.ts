import {
  apiErrorSchema,
  createIssueResponseSchema,
  listIssuesResponseSchema,
  resolveIssueResponseSchema,
} from '@wfm/shared';
import { describe, expect, it } from 'vitest';

import { createTestHarness, type TestHarness } from './helpers';

const PROPERTY = 'galpin-motors';
const AREA = 'galpin-motors-ford-showroom-restroom-s-inside-and-back-area';

async function call(harness: TestHarness, method: 'GET' | 'POST', path: string, body?: unknown) {
  const res = await harness.app.request(path, {
    method,
    ...(body === undefined
      ? {}
      : { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
  });
  return { status: res.status, body: (await res.json()) as unknown };
}

const report = (extra: Record<string, unknown> = {}) => ({
  propertyId: PROPERTY,
  areaId: AREA,
  note: 'The paper towel dispenser is broken',
  ...extra,
});

describe('problem reports', () => {
  it('records a report without a photo as open, with the names a list needs', async () => {
    const harness = createTestHarness();
    const res = await call(harness, 'POST', '/v1/issues', report({ note: '  Tap is leaking  ' }));
    expect(res.status).toBe(201);
    const { issue, photoUploadUrl } = createIssueResponseSchema.parse(res.body);
    expect(photoUploadUrl).toBeNull();
    expect(issue).toMatchObject({
      status: 'open',
      note: 'Tap is leaking',
      hasPhoto: false,
      resolvedAt: null,
      areaId: AREA,
      propertyName: 'Galpin Motors',
      departmentName: 'Ford Showroom',
    });
    expect(JSON.stringify(res.body)).not.toContain('objectPath');
  });

  it('hands out an upload URL for a photo and shows the photo only once it has arrived', async () => {
    const harness = createTestHarness();
    const res = await call(
      harness,
      'POST',
      '/v1/issues',
      report({ photo: { contentType: 'image/jpeg', sizeBytes: 3 } }),
    );
    const { issue, photoUploadUrl } = createIssueResponseSchema.parse(res.body);
    expect(photoUploadUrl).toContain(`issues/${issue.id}/photo.jpg`);
    expect(issue.hasPhoto).toBe(false);

    const missing = await harness.app.request(`/v1/issues/${issue.id}/photo`);
    expect(missing.status).toBe(404);

    harness.media.markUploaded(`issues/${issue.id}/photo.jpg`, 3, new Uint8Array([7, 8, 9]));
    const list = await call(harness, 'GET', '/v1/issues');
    expect(listIssuesResponseSchema.parse(list.body).issues[0]?.hasPhoto).toBe(true);

    const photo = await harness.app.request(`/v1/issues/${issue.id}/photo`);
    expect(photo.status).toBe(200);
    expect(photo.headers.get('content-type')).toBe('image/jpeg');
    expect([...new Uint8Array(await photo.arrayBuffer())]).toEqual([7, 8, 9]);
  });

  it('answers 404 for a photo of a report that has none', async () => {
    const harness = createTestHarness();
    const { issue } = createIssueResponseSchema.parse(
      (await call(harness, 'POST', '/v1/issues', report())).body,
    );
    expect((await harness.app.request(`/v1/issues/${issue.id}/photo`)).status).toBe(404);
  });

  it.each([
    ['an empty note', report({ note: '   ' }), 400],
    ['a note that is too long', report({ note: 'x'.repeat(1001) }), 400],
    [
      'a photo that is not an image',
      report({ photo: { contentType: 'video/mp4', sizeBytes: 3 } }),
      400,
    ],
    [
      'a photo that is too large',
      report({ photo: { contentType: 'image/png', sizeBytes: 2e7 } }),
      400,
    ],
    ['an unknown area', report({ areaId: 'nope' }), 404],
  ])('rejects %s', async (_name, body, status) => {
    const res = await call(createTestHarness(), 'POST', '/v1/issues', body);
    expect(res.status).toBe(status);
    apiErrorSchema.parse(res.body);
  });

  it('lists newest first and can show only open reports', async () => {
    const harness = createTestHarness();
    const first = createIssueResponseSchema.parse(
      (await call(harness, 'POST', '/v1/issues', report({ note: 'First' }))).body,
    ).issue;
    harness.advanceClock(1000);
    const second = createIssueResponseSchema.parse(
      (await call(harness, 'POST', '/v1/issues', report({ note: 'Second' }))).body,
    ).issue;

    const all = await call(harness, 'GET', '/v1/issues');
    expect(listIssuesResponseSchema.parse(all.body).issues.map((issue) => issue.note)).toEqual([
      'Second',
      'First',
    ]);

    await call(harness, 'POST', `/v1/issues/${second.id}/resolve`);
    const open = await call(harness, 'GET', '/v1/issues?status=open');
    expect(listIssuesResponseSchema.parse(open.body).issues.map((issue) => issue.id)).toEqual([
      first.id,
    ]);
    const resolved = await call(harness, 'GET', '/v1/issues?status=resolved');
    expect(listIssuesResponseSchema.parse(resolved.body).issues.map((issue) => issue.id)).toEqual([
      second.id,
    ]);
    expect((await call(harness, 'GET', '/v1/issues?status=maybe')).status).toBe(400);
  });

  it('closes a report once, and closing it again changes nothing', async () => {
    const harness = createTestHarness();
    const { issue } = createIssueResponseSchema.parse(
      (await call(harness, 'POST', '/v1/issues', report())).body,
    );
    harness.advanceClock(5000);
    const closed = resolveIssueResponseSchema.parse(
      (await call(harness, 'POST', `/v1/issues/${issue.id}/resolve`)).body,
    ).issue;
    expect(closed).toMatchObject({ status: 'resolved', resolvedAt: '2026-12-16T10:00:05.000Z' });

    harness.advanceClock(5000);
    const again = resolveIssueResponseSchema.parse(
      (await call(harness, 'POST', `/v1/issues/${issue.id}/resolve`)).body,
    ).issue;
    expect(again.resolvedAt).toBe(closed.resolvedAt);
    expect((await call(harness, 'POST', '/v1/issues/nope/resolve')).status).toBe(404);
  });

  it('is behind the same API key as the rest of /v1', async () => {
    const harness = createTestHarness({ API_KEY: 'test-key-0123456789' });
    expect((await harness.app.request('/v1/issues')).status).toBe(401);
  });
});
