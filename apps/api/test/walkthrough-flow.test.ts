import {
  apiErrorSchema,
  createWalkthroughResponseSchema,
  getAreaResponseSchema,
  getDraftResponseSchema,
  listAreasResponseSchema,
  listDraftsResponseSchema,
  listWalkthroughsResponseSchema,
  reviewDraftResponseSchema,
  walkthroughResponseSchema,
} from '@wfm/shared';
import { describe, expect, it } from 'vitest';

import { createTestHarness, type TestHarness, TRANSCRIPT } from './helpers';

const PROPERTY = 'galpin-motors';
const AREA = 'galpin-motors-ford-showroom-restroom-s-inside-and-back-area';
const AREA_PATH = `/v1/properties/${PROPERTY}/areas/${AREA}`;

async function call(harness: TestHarness, method: 'GET' | 'POST', path: string, body?: unknown) {
  const res = await harness.app.request(path, {
    method,
    ...(body === undefined
      ? {}
      : { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
  });
  return { status: res.status, body: (await res.json()) as unknown };
}

async function createWalkthrough(harness: TestHarness) {
  const res = await call(harness, 'POST', '/v1/walkthroughs', {
    propertyId: PROPERTY,
    areaId: AREA,
    contentType: 'video/mp4',
    sizeBytes: 1000,
  });
  expect(res.status).toBe(201);
  return createWalkthroughResponseSchema.parse(res.body);
}

/** Creates, "uploads" and processes a walkthrough; returns the id of the resulting draft. */
async function processedDraftId(harness: TestHarness): Promise<string> {
  const { walkthrough } = await createWalkthrough(harness);
  harness.media.markUploaded(walkthrough.media.objectPath, 1000);
  await call(harness, 'POST', `/v1/walkthroughs/${walkthrough.id}/complete`);
  await harness.settle();
  const res = await call(harness, 'GET', `/v1/walkthroughs/${walkthrough.id}`);
  const processed = walkthroughResponseSchema.parse(res.body).walkthrough;
  expect(processed.status).toBe('draft_ready');
  return processed.draftId ?? '';
}

describe('walkthrough upload', () => {
  it('registers a recording and returns an upload URL', async () => {
    const harness = createTestHarness();
    const { walkthrough, uploadUrl } = await createWalkthrough(harness);
    expect(walkthrough).toMatchObject({
      status: 'awaiting_upload',
      areaId: AREA,
      departmentId: 'galpin-motors-ford-showroom',
      media: { objectPath: `walkthroughs/${walkthrough.id}/recording.mp4` },
    });
    expect(uploadUrl).toContain(walkthrough.media.objectPath);
  });

  it.each([
    [{ propertyId: PROPERTY, areaId: AREA, contentType: 'image/png', sizeBytes: 10 }, 400],
    [{ propertyId: PROPERTY, areaId: AREA, contentType: 'video/mp4', sizeBytes: 6e8 }, 400],
    [{ propertyId: PROPERTY, areaId: 'nope', contentType: 'video/mp4', sizeBytes: 10 }, 404],
  ])('rejects an invalid request %#', async (body, status) => {
    const res = await call(createTestHarness(), 'POST', '/v1/walkthroughs', body);
    expect(res.status).toBe(status);
    apiErrorSchema.parse(res.body);
  });

  it('refuses to start processing before the recording is uploaded', async () => {
    const harness = createTestHarness();
    const { walkthrough } = await createWalkthrough(harness);
    const res = await call(harness, 'POST', `/v1/walkthroughs/${walkthrough.id}/complete`);
    expect(res.status).toBe(400);
    expect(harness.ai.transcribed).toEqual([]);
  });
});

describe('walkthrough processing', () => {
  it('transcribes the stored recording once, even if complete is called twice', async () => {
    const harness = createTestHarness();
    const { walkthrough } = await createWalkthrough(harness);
    harness.media.markUploaded(walkthrough.media.objectPath, 1000);

    const first = await call(harness, 'POST', `/v1/walkthroughs/${walkthrough.id}/complete`);
    expect(first.status).toBe(202);
    await call(harness, 'POST', `/v1/walkthroughs/${walkthrough.id}/complete`);
    await harness.settle();

    expect(harness.ai.transcribed).toEqual([
      { uri: `memory://${walkthrough.media.objectPath}`, contentType: 'video/mp4' },
    ]);
    const res = await call(harness, 'GET', `/v1/walkthroughs/${walkthrough.id}`);
    expect(walkthroughResponseSchema.parse(res.body).walkthrough).toMatchObject({
      status: 'draft_ready',
      transcript: TRANSCRIPT,
      failureReason: null,
    });
  });

  it('marks the walkthrough failed when nothing was said', async () => {
    const harness = createTestHarness();
    harness.ai.transcript = { segments: [] };
    const { walkthrough } = await createWalkthrough(harness);
    harness.media.markUploaded(walkthrough.media.objectPath, 1000);
    await call(harness, 'POST', `/v1/walkthroughs/${walkthrough.id}/complete`);
    await harness.settle();

    const res = await call(harness, 'GET', `/v1/walkthroughs/${walkthrough.id}`);
    expect(walkthroughResponseSchema.parse(res.body).walkthrough).toMatchObject({
      status: 'failed',
      failureReason: 'no_speech',
      draftId: null,
    });
  });

  it('marks the walkthrough failed when the model errors, without leaking the cause', async () => {
    const harness = createTestHarness();
    harness.ai.failTranscription = true;
    const { walkthrough } = await createWalkthrough(harness);
    harness.media.markUploaded(walkthrough.media.objectPath, 1000);
    await call(harness, 'POST', `/v1/walkthroughs/${walkthrough.id}/complete`);
    await harness.settle();

    const res = await call(harness, 'GET', `/v1/walkthroughs/${walkthrough.id}`);
    expect(walkthroughResponseSchema.parse(res.body).walkthrough).toMatchObject({
      status: 'failed',
      failureReason: 'processing_error',
    });
  });
});

describe('draft review', () => {
  it('keeps out-of-scope work away from the steps and lists uncovered scope lines', async () => {
    const harness = createTestHarness();
    const draftId = await processedDraftId(harness);

    const res = await call(harness, 'GET', `/v1/drafts/${draftId}`);
    const { draft, area, transcript } = getDraftResponseSchema.parse(res.body);
    expect(transcript).toEqual(TRANSCRIPT);
    expect(draft.status).toBe('pending_review');
    expect(draft.content.steps).toHaveLength(1);
    expect(draft.content.steps[0]).toMatchObject({
      id: 'step-1',
      title: { en: 'Empty the bins' },
      scopeLineIds: [`${AREA}-l4`],
    });
    expect(draft.saidButNotInScope.map((note) => note.text.en)).toEqual([
      'Water the plant',
      'Polish the door handle',
    ]);
    expect(draft.scopeLinesNotCovered).toEqual(
      area.scopeLines.filter((line) => line.id !== `${AREA}-l4`).map((line) => line.id),
    );
  });

  it('shows the draft in the inbox and marks the area as "draft"', async () => {
    const harness = createTestHarness();
    const draftId = await processedDraftId(harness);

    const inbox = await call(harness, 'GET', '/v1/drafts?status=pending_review');
    expect(listDraftsResponseSchema.parse(inbox.body).drafts).toEqual([
      expect.objectContaining({
        id: draftId,
        propertyName: 'Galpin Motors',
        departmentName: 'Ford Showroom',
        stepCount: 1,
        openQuestionCount: 1,
      }),
    ]);

    const area = getAreaResponseSchema.parse((await call(harness, 'GET', AREA_PATH)).body);
    expect(area.area.manualStatus).toBe('draft');
    expect(area.manual).toBeNull();
  });

  it('publishes an approved draft to employees, once', async () => {
    const harness = createTestHarness();
    const draftId = await processedDraftId(harness);

    const review = await call(harness, 'POST', `/v1/drafts/${draftId}/review`, {
      decision: 'publish',
      note: 'Looks right',
    });
    expect(reviewDraftResponseSchema.parse(review.body).draft).toMatchObject({
      status: 'published',
      reviewNote: 'Looks right',
    });

    const area = getAreaResponseSchema.parse((await call(harness, 'GET', AREA_PATH)).body);
    expect(area.area.manualStatus).toBe('published');
    expect(area.manual?.content.steps.map((step) => step.title.en)).toEqual(['Empty the bins']);
    expect(JSON.stringify(area.manual)).not.toContain('Water the plant');

    const list = await call(
      harness,
      'GET',
      `/v1/properties/${PROPERTY}/departments/galpin-motors-ford-showroom/areas`,
    );
    const statuses = listAreasResponseSchema.parse(list.body).areas.map((a) => a.manualStatus);
    expect(statuses.filter((status) => status === 'published')).toHaveLength(1);

    const again = await call(harness, 'POST', `/v1/drafts/${draftId}/review`, {
      decision: 'reject',
    });
    expect(again.status).toBe(409);
    const inbox = await call(harness, 'GET', '/v1/drafts?status=pending_review');
    expect(listDraftsResponseSchema.parse(inbox.body).drafts).toEqual([]);
  });

  it('publishes nothing when a draft is rejected', async () => {
    const harness = createTestHarness();
    const draftId = await processedDraftId(harness);
    const review = await call(harness, 'POST', `/v1/drafts/${draftId}/review`, {
      decision: 'reject',
    });
    expect(reviewDraftResponseSchema.parse(review.body).draft.status).toBe('rejected');

    const area = getAreaResponseSchema.parse((await call(harness, 'GET', AREA_PATH)).body);
    expect(area.area.manualStatus).toBe('none');
    expect(area.manual).toBeNull();
  });

  it('refuses to publish a draft with no contract-backed steps', async () => {
    const harness = createTestHarness();
    harness.ai.draft = { ...harness.ai.draft, steps: [] };
    const draftId = await processedDraftId(harness);
    const review = await call(harness, 'POST', `/v1/drafts/${draftId}/review`, {
      decision: 'publish',
    });
    expect(review.status).toBe(400);
  });

  it('returns 404 for an unknown draft and 400 for a bad decision', async () => {
    const harness = createTestHarness();
    expect((await call(harness, 'GET', '/v1/drafts/nope')).status).toBe(404);
    const draftId = await processedDraftId(harness);
    const res = await call(harness, 'POST', `/v1/drafts/${draftId}/review`, { decision: 'maybe' });
    expect(res.status).toBe(400);
  });
});

describe('API key', () => {
  const env = { API_KEY: 'test-key-0123456789' };

  it('rejects /v1 requests without the key but leaves /health open', async () => {
    const { app } = createTestHarness(env);
    expect((await app.request('/v1/properties')).status).toBe(401);
    expect(
      (await app.request('/v1/properties', { headers: { 'x-api-key': 'wrong' } })).status,
    ).toBe(401);
    expect((await app.request('/health')).status).toBe(200);
  });

  it('accepts the right key', async () => {
    const { app } = createTestHarness(env);
    const res = await app.request('/v1/properties', { headers: { 'x-api-key': env.API_KEY } });
    expect(res.status).toBe(200);
  });
});

describe('reference photos', () => {
  it('uploads photos with a walkthrough and carries them into the published manual', async () => {
    const harness = createTestHarness();
    const res = await call(harness, 'POST', '/v1/walkthroughs', {
      propertyId: PROPERTY,
      areaId: AREA,
      contentType: 'video/mp4',
      sizeBytes: 1000,
      photos: [
        { contentType: 'image/jpeg', sizeBytes: 3 },
        { contentType: 'image/png', sizeBytes: 3 },
      ],
    });
    const { walkthrough, photoUploads } = createWalkthroughResponseSchema.parse(res.body);
    expect(photoUploads.map((upload) => upload.photoId)).toEqual(['photo-1', 'photo-2']);

    // Only the first photo arrives; the second is dropped instead of failing the walkthrough.
    harness.media.markUploaded(walkthrough.media.objectPath, 1000);
    harness.media.markUploaded(
      walkthrough.photos[0]?.objectPath ?? '',
      3,
      new Uint8Array([1, 2, 3]),
    );
    await call(harness, 'POST', `/v1/walkthroughs/${walkthrough.id}/complete`);
    await harness.settle();

    const processed = walkthroughResponseSchema.parse(
      (await call(harness, 'GET', `/v1/walkthroughs/${walkthrough.id}`)).body,
    ).walkthrough;
    await call(harness, 'POST', `/v1/drafts/${processed.draftId}/review`, { decision: 'publish' });
    const area = getAreaResponseSchema.parse((await call(harness, 'GET', AREA_PATH)).body);
    expect(area.manual?.content.photos).toEqual([
      { id: 'photo-1', walkthroughId: walkthrough.id, contentType: 'image/jpeg' },
    ]);

    const photo = await harness.app.request(`/v1/walkthroughs/${walkthrough.id}/photos/photo-1`);
    expect(photo.status).toBe(200);
    expect(photo.headers.get('content-type')).toBe('image/jpeg');
    expect([...new Uint8Array(await photo.arrayBuffer())]).toEqual([1, 2, 3]);
    const missing = await harness.app.request(`/v1/walkthroughs/${walkthrough.id}/photos/photo-2`);
    expect(missing.status).toBe(404);
  });

  it('rejects more photos than allowed', async () => {
    const res = await call(createTestHarness(), 'POST', '/v1/walkthroughs', {
      propertyId: PROPERTY,
      areaId: AREA,
      contentType: 'video/mp4',
      sizeBytes: 1000,
      photos: Array.from({ length: 7 }, () => ({ contentType: 'image/jpeg', sizeBytes: 3 })),
    });
    expect(res.status).toBe(400);
  });
});

describe('walkthrough list', () => {
  it('lists recent walkthroughs with their area names', async () => {
    const harness = createTestHarness();
    await processedDraftId(harness);
    const res = await call(harness, 'GET', '/v1/walkthroughs');
    expect(listWalkthroughsResponseSchema.parse(res.body).walkthroughs).toEqual([
      expect.objectContaining({
        status: 'draft_ready',
        areaName: 'Restroom(s) / Inside and Back Area)',
        departmentName: 'Ford Showroom',
        propertyName: 'Galpin Motors',
      }),
    ]);
  });
});

describe('draft editing', () => {
  async function put(harness: TestHarness, draftId: string, body: unknown) {
    const res = await harness.app.request(`/v1/drafts/${draftId}/content`, {
      method: 'PUT',
      body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json' },
    });
    return { status: res.status, body: (await res.json()) as unknown };
  }

  const edit = {
    language: 'en',
    summary: 'Restroom routine',
    estimatedMinutes: 25,
    deadline: 'Before 9:00',
    steps: [
      { id: 'step-1', title: 'Empty every bin', detail: 'Empty both bins and replace the liners.' },
    ],
    warnings: [],
    accessNotes: [],
    photoIds: [],
  };

  it('translates only the texts the manager changed', async () => {
    const harness = createTestHarness();
    const draftId = await processedDraftId(harness);
    const res = await put(harness, draftId, edit);
    expect(res.status).toBe(200);
    const { draft } = reviewDraftResponseSchema.parse(res.body);

    expect(harness.ai.translated).toEqual([['Empty every bin', 'Before 9:00']]);
    expect(draft.content.steps[0]).toMatchObject({
      title: { en: 'Empty every bin', es: 'Empty every bin [es]' },
      // Untouched text keeps the translation it already had.
      detail: {
        en: 'Empty both bins and replace the liners.',
        es: 'Empty both bins and replace the liners. (es)',
      },
      scopeLineIds: [`${AREA}-l4`],
    });
    expect(draft.content.summary.es).toBe('Restroom routine (es)');
    expect(draft.content.deadline).toEqual({ en: 'Before 9:00', es: 'Before 9:00 [es]' });
    expect(draft.content.estimatedMinutes).toBe(25);
    expect(draft.content.warnings).toEqual([]);
  });

  /** A processed draft whose walkthrough carried two uploaded reference photos. */
  async function draftWithPhotos(harness: TestHarness): Promise<string> {
    const res = await call(harness, 'POST', '/v1/walkthroughs', {
      propertyId: PROPERTY,
      areaId: AREA,
      contentType: 'video/mp4',
      sizeBytes: 1000,
      photos: [
        { contentType: 'image/jpeg', sizeBytes: 3 },
        { contentType: 'image/jpeg', sizeBytes: 3 },
      ],
    });
    const { walkthrough } = createWalkthroughResponseSchema.parse(res.body);
    harness.media.markUploaded(walkthrough.media.objectPath, 1000);
    for (const photo of walkthrough.photos) {
      harness.media.markUploaded(photo.objectPath, 3, new Uint8Array([1, 2, 3]));
    }
    await call(harness, 'POST', `/v1/walkthroughs/${walkthrough.id}/complete`);
    await harness.settle();
    const processed = walkthroughResponseSchema.parse(
      (await call(harness, 'GET', `/v1/walkthroughs/${walkthrough.id}`)).body,
    ).walkthrough;
    return processed.draftId ?? '';
  }

  const withPhotos = (stepPhotoIds: string[], photoIds = ['photo-1', 'photo-2']) => ({
    ...edit,
    steps: [{ ...edit.steps[0], photoIds: stepPhotoIds }],
    photoIds,
  });

  it('starts every step with no photos attached', async () => {
    const harness = createTestHarness();
    const draftId = await draftWithPhotos(harness);
    const { draft } = getDraftResponseSchema.parse(
      (await call(harness, 'GET', `/v1/drafts/${draftId}`)).body,
    );
    expect(draft.content.photos).toHaveLength(2);
    expect(draft.content.steps.map((step) => step.photoIds)).toEqual([[]]);
  });

  it('attaches photos to a step and shows them to employees once published', async () => {
    const harness = createTestHarness();
    const draftId = await draftWithPhotos(harness);
    const res = await put(harness, draftId, withPhotos(['photo-2', 'photo-2', 'photo-1']));
    expect(res.status).toBe(200);
    expect(reviewDraftResponseSchema.parse(res.body).draft.content.steps[0]?.photoIds).toEqual([
      'photo-2',
      'photo-1',
    ]);

    await call(harness, 'POST', `/v1/drafts/${draftId}/review`, { decision: 'publish' });
    const area = getAreaResponseSchema.parse((await call(harness, 'GET', AREA_PATH)).body);
    expect(area.manual?.content.steps[0]?.photoIds).toEqual(['photo-2', 'photo-1']);
  });

  it('rejects a step photo that is not one of the draft photos', async () => {
    const harness = createTestHarness();
    const draftId = await draftWithPhotos(harness);
    const res = await put(harness, draftId, withPhotos(['photo-9']));
    expect(res.status).toBe(400);
    const after = getDraftResponseSchema.parse(
      (await call(harness, 'GET', `/v1/drafts/${draftId}`)).body,
    );
    expect(after.draft.content.steps[0]?.photoIds).toEqual([]);
  });

  it('takes a removed photo off every step it was attached to', async () => {
    const harness = createTestHarness();
    const draftId = await draftWithPhotos(harness);
    const res = await put(harness, draftId, withPhotos(['photo-1', 'photo-2'], ['photo-1']));
    const { draft } = reviewDraftResponseSchema.parse(res.body);
    expect(draft.content.photos.map((photo) => photo.id)).toEqual(['photo-1']);
    expect(draft.content.steps[0]?.photoIds).toEqual(['photo-1']);
  });

  it('recomputes uncovered scope lines when a step is removed', async () => {
    const harness = createTestHarness();
    const draftId = await processedDraftId(harness);
    const res = await put(harness, draftId, { ...edit, steps: [] });
    const { draft } = reviewDraftResponseSchema.parse(res.body);
    expect(draft.content.steps).toEqual([]);
    expect(draft.scopeLinesNotCovered).toHaveLength(5);
  });

  it('rejects unknown steps, and edits after review', async () => {
    const harness = createTestHarness();
    const draftId = await processedDraftId(harness);
    const unknown = await put(harness, draftId, {
      ...edit,
      steps: [{ id: 'step-9', title: 'New work', detail: 'Not in the contract' }],
    });
    expect(unknown.status).toBe(400);

    await call(harness, 'POST', `/v1/drafts/${draftId}/review`, { decision: 'publish' });
    expect((await put(harness, draftId, edit)).status).toBe(409);
  });
});
