import {
  accessCodeResponseSchema,
  apiErrorSchema,
  equipmentResponseSchema,
  listAccessCodesResponseSchema,
  listEquipmentResponseSchema,
} from '@wfm/shared';
import { describe, expect, it } from 'vitest';

import { createTestHarness, type TestHarness } from './helpers';

const PROPERTY = 'galpin-motors';

async function call(
  harness: TestHarness,
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  body?: unknown,
) {
  const res = await harness.app.request(path, {
    method,
    ...(body === undefined
      ? {}
      : { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
  });
  return { status: res.status, body: (await res.json()) as unknown };
}

describe('equipment', () => {
  const scrubber = {
    language: 'en',
    name: 'Auto scrubber',
    usage: 'Fill the tank, then scrub in straight lines',
    maintenance: 'Empty and rinse the tank after every use',
  };

  it('starts empty and keeps what a manager adds, in both languages', async () => {
    const harness = createTestHarness();
    const empty = await call(harness, 'GET', `/v1/properties/${PROPERTY}/equipment`);
    expect(listEquipmentResponseSchema.parse(empty.body).equipment).toEqual([]);

    const added = await call(harness, 'POST', `/v1/properties/${PROPERTY}/equipment`, scrubber);
    expect(added.status).toBe(201);
    const { equipment } = equipmentResponseSchema.parse(added.body);
    expect(equipment.name).toEqual({ en: 'Auto scrubber', es: 'Auto scrubber [es]' });
    expect(equipment.maintenance?.es).toBe('Empty and rinse the tank after every use [es]');

    const listed = await call(harness, 'GET', `/v1/properties/${PROPERTY}/equipment`);
    expect(listEquipmentResponseSchema.parse(listed.body).equipment).toEqual([equipment]);
  });

  it('treats text typed in Spanish as the Spanish version', async () => {
    const harness = createTestHarness();
    const res = await call(harness, 'POST', `/v1/properties/${PROPERTY}/equipment`, {
      ...scrubber,
      language: 'es',
      maintenance: null,
    });
    const { equipment } = equipmentResponseSchema.parse(res.body);
    expect(equipment.name.es).toBe('Auto scrubber');
    expect(equipment.name.en).toBe('Auto scrubber [en]');
    expect(equipment.maintenance).toBeNull();
    expect(harness.ai.translated.at(-1)).toHaveLength(2);
  });

  it('lists oldest first and deletes only from its own property', async () => {
    const harness = createTestHarness();
    const first = equipmentResponseSchema.parse(
      (await call(harness, 'POST', `/v1/properties/${PROPERTY}/equipment`, scrubber)).body,
    ).equipment;
    harness.advanceClock(1000);
    const second = equipmentResponseSchema.parse(
      (
        await call(harness, 'POST', `/v1/properties/${PROPERTY}/equipment`, {
          ...scrubber,
          name: 'Vacuum',
        })
      ).body,
    ).equipment;
    const listed = await call(harness, 'GET', `/v1/properties/${PROPERTY}/equipment`);
    expect(listEquipmentResponseSchema.parse(listed.body).equipment.map((e) => e.id)).toEqual([
      first.id,
      second.id,
    ]);

    const wrongProperty = await call(
      harness,
      'DELETE',
      `/v1/properties/sample-home/equipment/${first.id}`,
    );
    expect(wrongProperty.status).toBe(404);

    const deleted = await call(
      harness,
      'DELETE',
      `/v1/properties/${PROPERTY}/equipment/${first.id}`,
    );
    expect(deleted).toEqual({ status: 200, body: { deleted: true } });
    const after = await call(harness, 'GET', `/v1/properties/${PROPERTY}/equipment`);
    expect(listEquipmentResponseSchema.parse(after.body).equipment.map((e) => e.id)).toEqual([
      second.id,
    ]);
  });

  it.each([
    ['an empty name', { ...scrubber, name: '  ' }, 400],
    ['no usage text', { ...scrubber, usage: '' }, 400],
    ['an unknown language', { ...scrubber, language: 'fr' }, 400],
  ])('rejects %s', async (_name, body, status) => {
    const res = await call(
      createTestHarness(),
      'POST',
      `/v1/properties/${PROPERTY}/equipment`,
      body,
    );
    expect(res.status).toBe(status);
    apiErrorSchema.parse(res.body);
  });

  it('answers 404 for an unknown property', async () => {
    const harness = createTestHarness();
    expect((await call(harness, 'GET', '/v1/properties/nope/equipment')).status).toBe(404);
    expect((await call(harness, 'POST', '/v1/properties/nope/equipment', scrubber)).status).toBe(
      404,
    );
    expect(
      (await call(harness, 'DELETE', `/v1/properties/${PROPERTY}/equipment/nope`)).status,
    ).toBe(404);
  });
});

describe('access codes', () => {
  it('keeps codes per property and never translates the code itself', async () => {
    const harness = createTestHarness();
    const res = await call(harness, 'POST', `/v1/properties/${PROPERTY}/access-codes`, {
      language: 'en',
      label: 'Back door',
      code: ' 4821# ',
    });
    expect(res.status).toBe(201);
    const { accessCode } = accessCodeResponseSchema.parse(res.body);
    expect(accessCode).toMatchObject({
      propertyId: PROPERTY,
      label: { en: 'Back door', es: 'Back door [es]' },
      code: '4821#',
    });
    expect(harness.ai.translated.at(-1)).toEqual(['Back door']);

    const mine = await call(harness, 'GET', `/v1/properties/${PROPERTY}/access-codes`);
    expect(listAccessCodesResponseSchema.parse(mine.body).accessCodes).toEqual([accessCode]);
    const other = await call(harness, 'GET', '/v1/properties/sample-home/access-codes');
    expect(
      other.status === 404 ||
        listAccessCodesResponseSchema.parse(other.body).accessCodes.length === 0,
    ).toBe(true);
  });

  it('deletes a code and rejects bad input', async () => {
    const harness = createTestHarness();
    const { accessCode } = accessCodeResponseSchema.parse(
      (
        await call(harness, 'POST', `/v1/properties/${PROPERTY}/access-codes`, {
          language: 'es',
          label: 'Puerta de atrás',
          code: '1234',
        })
      ).body,
    );
    expect(accessCode.label.es).toBe('Puerta de atrás');
    expect(
      (await call(harness, 'DELETE', `/v1/properties/${PROPERTY}/access-codes/${accessCode.id}`))
        .status,
    ).toBe(200);
    expect(
      (await call(harness, 'DELETE', `/v1/properties/${PROPERTY}/access-codes/${accessCode.id}`))
        .status,
    ).toBe(404);
    for (const body of [
      { language: 'en', label: '', code: '1' },
      { language: 'en', label: 'Gate', code: '' },
      { language: 'en', label: 'Gate', code: 'x'.repeat(61) },
    ]) {
      expect(
        (await call(harness, 'POST', `/v1/properties/${PROPERTY}/access-codes`, body)).status,
      ).toBe(400);
    }
  });
});
