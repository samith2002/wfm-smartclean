import {
  apiErrorSchema,
  createAreaResponseSchema,
  createDepartmentResponseSchema,
  createPropertyResponseSchema,
  listAreasResponseSchema,
  listPropertiesResponseSchema,
} from '@wfm/shared';
import type { Hono } from 'hono';
import { describe, expect, it } from 'vitest';

import { areaCode } from '../src/services/site-editor-service';
import { createTestHarness } from './helpers';

const post = (app: Hono, path: string, body: unknown) =>
  app.request(path, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });

async function createHome(app: Hono) {
  const property = createPropertyResponseSchema.parse(
    await (await post(app, '/v1/properties', { name: "  Khushi's Home " })).json(),
  ).property;
  const department = createDepartmentResponseSchema.parse(
    await (
      await post(app, `/v1/properties/${property.id}/departments`, { name: 'Ground floor' })
    ).json(),
  ).department;
  return { property, department };
}

describe('manager adds a site', () => {
  it('creates a property, a department and an area that can then be browsed', async () => {
    const { app, ai } = createTestHarness();
    const { property, department } = await createHome(app);
    expect(property).toMatchObject({ name: "Khushi's Home", schedulingNote: null });
    expect(property.id).toMatch(/^khushi-s-home-[a-z0-9]+$/);
    expect(department).toMatchObject({ propertyId: property.id, order: 0 });

    const base = `/v1/properties/${property.id}/departments/${department.id}/areas`;
    const res = await post(app, base, {
      name: 'Kitchen',
      language: 'en',
      tasks: ['Wipe the counters.', ' Empty the bin. '],
    });
    expect(res.status).toBe(201);
    const { area } = createAreaResponseSchema.parse(await res.json());
    expect(area).toMatchObject({ code: 'A', order: 0, manualStatus: 'none' });
    expect(area.scopeLines).toEqual([
      {
        id: `${area.id}-l1`,
        order: 0,
        text: 'Wipe the counters.',
        textEs: 'Wipe the counters. [es]',
      },
      { id: `${area.id}-l2`, order: 1, text: 'Empty the bin.', textEs: 'Empty the bin. [es]' },
    ]);
    expect(ai.translated).toEqual([['Wipe the counters.', 'Empty the bin.']]);

    const second = await post(app, base, { name: 'Pantry', language: 'en', tasks: ['Sweep.'] });
    expect(createAreaResponseSchema.parse(await second.json()).area).toMatchObject({
      code: 'B',
      order: 1,
    });

    const listed = listAreasResponseSchema.parse(await (await app.request(base)).json());
    expect(listed.areas.map((item) => [item.name, item.taskCount])).toEqual([
      ['Kitchen', 2],
      ['Pantry', 1],
    ]);
    const properties = listPropertiesResponseSchema.parse(
      await (await app.request('/v1/properties')).json(),
    );
    expect(properties.properties.map((item) => item.name)).toContain("Khushi's Home");
  });

  it('keeps Spanish as typed and writes the English', async () => {
    const { app } = createTestHarness();
    const { property, department } = await createHome(app);
    const res = await post(
      app,
      `/v1/properties/${property.id}/departments/${department.id}/areas`,
      { name: 'Cocina', language: 'es', tasks: ['Limpie la mesa.'] },
    );
    expect(createAreaResponseSchema.parse(await res.json()).area.scopeLines[0]).toMatchObject({
      text: 'Limpie la mesa. [en]',
      textEs: 'Limpie la mesa.',
    });
  });

  it('refuses a name already used in the same place', async () => {
    const { app } = createTestHarness();
    const { property, department } = await createHome(app);
    const again = await post(app, '/v1/properties', { name: "khushi's home" });
    expect(again.status).toBe(409);
    expect(apiErrorSchema.parse(await again.json()).error.code).toBe('conflict');
    expect(
      (await post(app, `/v1/properties/${property.id}/departments`, { name: 'GROUND FLOOR' }))
        .status,
    ).toBe(409);

    const base = `/v1/properties/${property.id}/departments/${department.id}/areas`;
    const body = { name: 'Kitchen', language: 'en', tasks: ['Sweep.'] };
    expect((await post(app, base, body)).status).toBe(201);
    expect((await post(app, base, body)).status).toBe(409);
  });

  it('lets only one of two simultaneous saves of the same area through', async () => {
    const { app } = createTestHarness();
    const { property, department } = await createHome(app);
    const base = `/v1/properties/${property.id}/departments/${department.id}/areas`;
    const body = { name: 'Kitchen', language: 'en', tasks: ['Sweep.'] };
    const statuses = await Promise.all([post(app, base, body), post(app, base, body)]);
    expect(statuses.map((res) => res.status).sort()).toEqual([201, 409]);
    expect(
      listAreasResponseSchema.parse(await (await app.request(base)).json()).areas,
    ).toHaveLength(1);
  });

  it('rejects empty names, areas without tasks and unknown parents', async () => {
    const { app } = createTestHarness();
    const { property, department } = await createHome(app);
    expect((await post(app, '/v1/properties', { name: '   ' })).status).toBe(400);
    const base = `/v1/properties/${property.id}/departments`;
    expect(
      (
        await post(app, `${base}/${department.id}/areas`, {
          name: 'Hall',
          language: 'en',
          tasks: [],
        })
      ).status,
    ).toBe(400);
    expect((await post(app, '/v1/properties/nope/departments', { name: 'Lobby' })).status).toBe(
      404,
    );
    expect(
      (await post(app, `${base}/nope/areas`, { name: 'Hall', language: 'en', tasks: ['Sweep.'] }))
        .status,
    ).toBe(404);
  });

  it('stores nothing when the translation fails', async () => {
    const { app, ai } = createTestHarness();
    const { property, department } = await createHome(app);
    ai.translate = () => Promise.reject(new Error('model unavailable'));
    const base = `/v1/properties/${property.id}/departments/${department.id}/areas`;
    const res = await post(app, base, { name: 'Kitchen', language: 'en', tasks: ['Sweep.'] });
    expect(res.status).toBe(500);
    expect(listAreasResponseSchema.parse(await (await app.request(base)).json()).areas).toEqual([]);
  });
});

describe('areaCode', () => {
  it('counts A to Z, then AA', () => {
    expect([0, 1, 25, 26, 27, 52].map(areaCode)).toEqual(['A', 'B', 'Z', 'AA', 'AB', 'BA']);
  });
});
