import type { PropertySeed } from '@wfm/shared';

import { BadRequestError } from '../http/errors';
import type { PropertyWriter } from '../repositories/property-repository';

/** Returns the values that appear more than once. */
function duplicates(values: readonly string[]): string[] {
  const seen = new Set<string>();
  return [...new Set(values.filter((value) => seen.size === seen.add(value).size))];
}

/**
 * Checks that a property hangs together before it is stored: one property throughout,
 * every area in a department that exists, and no id used twice. Returns the problems found.
 */
export function findSeedProblems(seed: PropertySeed): string[] {
  const problems: string[] = [];
  const propertyId = seed.property.id;
  const departmentIds = new Set(seed.departments.map((department) => department.id));

  for (const department of seed.departments) {
    if (department.propertyId !== propertyId) {
      problems.push(`Department "${department.id}" belongs to another property`);
    }
  }
  for (const area of seed.areas) {
    if (area.propertyId !== propertyId) {
      problems.push(`Area "${area.id}" belongs to another property`);
    }
    if (!departmentIds.has(area.departmentId)) {
      problems.push(`Area "${area.id}" is in unknown department "${area.departmentId}"`);
    }
  }

  const repeated = [
    ...duplicates(seed.departments.map((department) => department.id)),
    ...duplicates(seed.areas.map((area) => area.id)),
    ...duplicates(seed.areas.flatMap((area) => area.scopeLines.map((line) => line.id))),
  ];
  for (const id of repeated) problems.push(`Id "${id}" is used more than once`);
  return problems;
}

/** Imports a site's contract scope, replacing any earlier version of that site. */
export class PropertyImportService {
  constructor(private readonly writer: PropertyWriter) {}

  async replace(
    propertyId: string,
    seed: PropertySeed,
  ): Promise<{ propertyId: string; departments: number; areas: number; tasks: number }> {
    const problems = findSeedProblems(seed);
    if (seed.property.id !== propertyId) {
      problems.unshift(`The body describes "${seed.property.id}", not "${propertyId}"`);
    }
    if (problems.length > 0) throw new BadRequestError(problems.slice(0, 10).join('; '));

    // What is stored is the contract only; whether an area has a manual is worked out on read.
    const areas = seed.areas.map((area) => ({ ...area, manualStatus: 'none' as const }));
    await this.writer.replaceProperty({ ...seed, areas });
    return {
      propertyId,
      departments: seed.departments.length,
      areas: areas.length,
      tasks: areas.reduce((sum, area) => sum + area.scopeLines.length, 0),
    };
  }
}
