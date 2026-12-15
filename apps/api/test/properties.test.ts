import {
  apiErrorSchema,
  getAreaResponseSchema,
  listAreasResponseSchema,
  listDepartmentsResponseSchema,
  listPropertiesResponseSchema,
} from '@wfm/shared';
import { describe, expect, it } from 'vitest';

import { createTestApp } from './helpers';

const app = createTestApp();

async function getJson(path: string): Promise<{ status: number; body: unknown }> {
  const res = await app.request(path);
  return { status: res.status, body: await res.json() };
}

describe('property routes (Galpin Motors seed)', () => {
  it('lists properties', async () => {
    const { status, body } = await getJson('/v1/properties');
    expect(status).toBe(200);
    expect(listPropertiesResponseSchema.parse(body).properties.map((p) => p.id)).toEqual([
      'galpin-motors',
    ]);
  });

  it('lists the nine departments in contract order with area counts', async () => {
    const { body } = await getJson('/v1/properties/galpin-motors/departments');
    const { departments } = listDepartmentsResponseSchema.parse(body);
    expect(departments.map((d) => [d.name, d.areaCount])).toEqual([
      ['Ford Showroom', 7],
      ['Ford Service', 6],
      ['Executive Office', 5],
      ['Horseless Carriage', 3],
      ['Mustang Building', 9],
      ['Ford Parts', 4],
      ['Maintenance and IT Building', 2],
      ['Advertising', 5],
      ['Ford Used Cars', 4],
    ]);
  });

  it('lists area summaries for a department without task lines', async () => {
    const { body } = await getJson(
      '/v1/properties/galpin-motors/departments/galpin-motors-horseless-carriage/areas',
    );
    const { areas, department } = listAreasResponseSchema.parse(body);
    expect(department.name).toBe('Horseless Carriage');
    expect(areas.map((a) => [a.code, a.name, a.taskCount])).toEqual([
      ['A', 'The Red Room Conference Area', 6],
      ['B', 'Horseless Carriage Restaurant Area', 6],
      ['C', 'Patio Restaurant Area', 6],
    ]);
    expect(areas[0]).not.toHaveProperty('scopeLines');
  });

  it('returns one area with its contract task lines', async () => {
    const { body } = await getJson(
      '/v1/properties/galpin-motors/areas/galpin-motors-mustang-building-pastry-kitchen',
    );
    const { area, department } = getAreaResponseSchema.parse(body);
    expect(department.name).toBe('Mustang Building');
    expect(area.scopeLines.map((l) => l.text)).toEqual([
      'Empty waste receptacles and replace liners.',
      'Sweep and mop hard-surface floors.',
    ]);
  });

  it('serves all 45 areas and 238 tasks', async () => {
    const { body } = await getJson('/v1/properties/galpin-motors/departments');
    const { departments } = listDepartmentsResponseSchema.parse(body);
    let areaCount = 0;
    let taskCount = 0;
    for (const department of departments) {
      const res = await getJson(`/v1/properties/galpin-motors/departments/${department.id}/areas`);
      for (const area of listAreasResponseSchema.parse(res.body).areas) {
        areaCount += 1;
        taskCount += area.taskCount;
      }
    }
    expect([areaCount, taskCount]).toEqual([45, 238]);
  });

  it.each([
    ['/v1/properties/nope/departments', 'Property not found'],
    ['/v1/properties/galpin-motors/departments/nope/areas', 'Department not found'],
    ['/v1/properties/galpin-motors/areas/nope', 'Area not found'],
  ])('returns 404 for %s', async (path, message) => {
    const { status, body } = await getJson(path);
    expect(status).toBe(404);
    expect(apiErrorSchema.parse(body).error).toEqual({ code: 'not_found', message });
  });
});
