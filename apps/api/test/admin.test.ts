import {
  apiErrorSchema,
  listDepartmentsResponseSchema,
  listPropertiesResponseSchema,
  type PropertySeed,
} from '@wfm/shared';
import { describe, expect, it } from 'vitest';

import { findSeedProblems } from '../src/services/property-import-service';
import { createTestHarness } from './helpers';

const ADMIN_KEY = 'admin-key-0123456789abcdef';
const APP_KEY = 'test-key-0123456789';

const seed: PropertySeed = {
  property: { id: 'acme-tower', name: 'Acme Tower', schedulingNote: null },
  departments: [{ id: 'acme-tower-lobby', propertyId: 'acme-tower', name: 'Lobby', order: 0 }],
  areas: [
    {
      id: 'acme-tower-lobby-desk',
      departmentId: 'acme-tower-lobby',
      propertyId: 'acme-tower',
      code: 'A',
      name: 'Front Desk',
      order: 0,
      manualStatus: 'published',
      scopeLines: [
        { id: 'acme-tower-lobby-desk-l1', order: 0, text: 'Dust the desk.', textEs: null },
      ],
    },
  ],
};

function put(
  app: ReturnType<typeof createTestHarness>['app'],
  id: string,
  body: unknown,
  key?: string,
) {
  return app.request(`/v1/admin/properties/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', ...(key ? { 'x-admin-key': key } : {}) },
  });
}

describe('admin: publish a property', () => {
  const env = { ADMIN_API_KEY: ADMIN_KEY, API_KEY: APP_KEY };

  it('stores a new property that the app can then browse', async () => {
    const { app } = createTestHarness(env);
    const res = await put(app, 'acme-tower', seed, ADMIN_KEY);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      propertyId: 'acme-tower',
      departments: 1,
      areas: 1,
      tasks: 1,
    });

    const headers = { 'x-api-key': APP_KEY };
    const properties = await app.request('/v1/properties', { headers });
    expect(
      listPropertiesResponseSchema.parse(await properties.json()).properties.map((p) => p.id),
    ).toEqual(['acme-tower', 'galpin-motors']);
    const departments = await app.request('/v1/properties/acme-tower/departments', { headers });
    expect(listDepartmentsResponseSchema.parse(await departments.json()).departments).toEqual([
      expect.objectContaining({ name: 'Lobby', areaCount: 1 }),
    ]);
  });

  it('never trusts the manual status in an import', async () => {
    const { app } = createTestHarness(env);
    await put(app, 'acme-tower', seed, ADMIN_KEY);
    const res = await app.request('/v1/properties/acme-tower/areas/acme-tower-lobby-desk', {
      headers: { 'x-api-key': APP_KEY },
    });
    expect(((await res.json()) as { area: { manualStatus: string } }).area.manualStatus).toBe(
      'none',
    );
  });

  it('accepts only the admin key', async () => {
    const { app } = createTestHarness(env);
    expect((await put(app, 'acme-tower', seed)).status).toBe(401);
    expect((await put(app, 'acme-tower', seed, APP_KEY)).status).toBe(401);
    const withAppKey = await app.request('/v1/admin/properties/acme-tower', {
      method: 'PUT',
      body: JSON.stringify(seed),
      headers: { 'Content-Type': 'application/json', 'x-api-key': APP_KEY },
    });
    expect(withAppKey.status).toBe(401);
  });

  it('does not exist when no admin key is configured', async () => {
    const { app } = createTestHarness();
    expect((await put(app, 'acme-tower', seed, ADMIN_KEY)).status).toBe(404);
  });

  it('rejects a body for a different property or with broken references', async () => {
    const { app } = createTestHarness(env);
    expect((await put(app, 'other', seed, ADMIN_KEY)).status).toBe(400);

    const broken = { ...seed, areas: [{ ...seed.areas[0], departmentId: 'missing' }] };
    const res = await put(app, 'acme-tower', broken, ADMIN_KEY);
    expect(res.status).toBe(400);
    expect(apiErrorSchema.parse(await res.json()).error.message).toContain('unknown department');
  });
});

describe('findSeedProblems', () => {
  it('accepts a consistent property', () => {
    expect(findSeedProblems(seed)).toEqual([]);
  });

  it('reports ids used twice', () => {
    const doubled = { ...seed, areas: [...seed.areas, ...seed.areas] };
    expect(findSeedProblems(doubled)).toEqual([
      'Id "acme-tower-lobby-desk" is used more than once',
      'Id "acme-tower-lobby-desk-l1" is used more than once',
    ]);
  });
});
