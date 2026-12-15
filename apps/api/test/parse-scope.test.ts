import { describe, expect, it } from 'vitest';

import { parseScopeText } from '../src/scope-import/parse-scope';

const SAMPLE = `
WFM  |  FACILITIES MANAGEMENT
SCOPE OF WORK
Ford Showroom
A.  Main Entrance Area(s)-Show Room
Dust and wipe window sills as needed.
Empty waste receptacles and replace liners ; return receptacles to their original locations.
C.  Restroom(s)
Sweep and mop all restroom floors.
G.  Restroom(s)
Sweep and mop all restroom floors.
WFM  |  FACILITIES MANAGEMENT
SCOPE OF WORK
Executive Office
D.  Gym
Clean drinking fountains.
D.  Floors
Machine-clean carpets/ floors twice yearly.
Scheduling and Prioritization  Day porter duties will be prioritized.
`;

describe('parseScopeText', () => {
  const { seed, warnings } = parseScopeText(SAMPLE, 'Galpin Motors');

  it('builds the property, departments and areas in document order', () => {
    expect(seed.property).toEqual({
      id: 'galpin-motors',
      name: 'Galpin Motors',
      schedulingNote: 'Day porter duties will be prioritized.',
    });
    expect(seed.departments.map((d) => d.name)).toEqual(['Ford Showroom', 'Executive Office']);
    expect(seed.areas.map((a) => `${a.code} ${a.name}`)).toEqual([
      'A Main Entrance Area(s)-Show Room',
      'C Restroom(s)',
      'G Restroom(s)',
      'D Gym',
      'D Floors',
    ]);
  });

  it('keeps contract wording, normalising only whitespace', () => {
    expect(seed.areas[0]?.scopeLines.map((l) => l.text)).toEqual([
      'Dust and wipe window sills as needed.',
      'Empty waste receptacles and replace liners; return receptacles to their original locations.',
    ]);
  });

  it('gives same-named areas distinct ids', () => {
    const ids = seed.areas.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('galpin-motors-ford-showroom-restroom-s');
    expect(ids).toContain('galpin-motors-ford-showroom-restroom-s-2');
  });

  it('warns about a repeated area letter instead of dropping the area', () => {
    expect(warnings).toEqual([
      { line: 17, message: 'Area letter "D" is used more than once in Executive Office' },
    ]);
  });

  it('reports tasks that appear before any area', () => {
    const result = parseScopeText('SCOPE OF WORK\nLobby\nStray task.\n', 'P');
    expect(result.warnings[0]?.message).toMatch(/Task with no area in Lobby/);
  });
});
