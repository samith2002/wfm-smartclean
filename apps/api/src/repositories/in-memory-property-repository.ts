import type { Area, Department, Property, PropertySeed } from '@wfm/shared';

import type { PropertyRepository, PropertyWriter } from './property-repository';

const byOrder = (a: { order: number }, b: { order: number }): number => a.order - b.order;

/** Keeps properties in memory. Used for local development and tests. */
export class InMemoryPropertyRepository implements PropertyRepository, PropertyWriter {
  private readonly seeds: Map<string, PropertySeed>;

  constructor(seeds: readonly PropertySeed[]) {
    this.seeds = new Map(seeds.map((seed) => [seed.property.id, seed]));
  }

  async replaceProperty(seed: PropertySeed): Promise<void> {
    this.seeds.set(seed.property.id, seed);
  }

  async createProperty(property: Property): Promise<boolean> {
    if (this.seeds.has(property.id)) return false;
    this.seeds.set(property.id, { property, departments: [], areas: [] });
    return true;
  }

  async createDepartment(department: Department): Promise<boolean> {
    const seed = this.requireSeed(department.propertyId);
    if (this.hasId(department.id)) return false;
    this.seeds.set(seed.property.id, { ...seed, departments: [...seed.departments, department] });
    return true;
  }

  async createArea(area: Area): Promise<boolean> {
    const seed = this.requireSeed(area.propertyId);
    if (this.hasId(area.id)) return false;
    this.seeds.set(seed.property.id, { ...seed, areas: [...seed.areas, area] });
    return true;
  }

  /** Ids are unique across all properties, as they are in the database. */
  private hasId(id: string): boolean {
    return [...this.seeds.values()].some(
      (seed) =>
        seed.departments.some((department) => department.id === id) ||
        seed.areas.some((area) => area.id === id),
    );
  }

  private requireSeed(propertyId: string): PropertySeed {
    const seed = this.seeds.get(propertyId);
    if (!seed) throw new Error(`Property "${propertyId}" does not exist`);
    return seed;
  }

  async listProperties(): Promise<Property[]> {
    return [...this.seeds.values()]
      .map((seed) => seed.property)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async getProperty(propertyId: string): Promise<Property | null> {
    return this.seeds.get(propertyId)?.property ?? null;
  }

  async listDepartments(propertyId: string): Promise<Department[]> {
    return [...(this.seeds.get(propertyId)?.departments ?? [])].sort(byOrder);
  }

  async getDepartment(propertyId: string, departmentId: string): Promise<Department | null> {
    return this.seeds.get(propertyId)?.departments.find((d) => d.id === departmentId) ?? null;
  }

  async listAreas(propertyId: string, departmentId?: string): Promise<Area[]> {
    const areas = this.seeds.get(propertyId)?.areas ?? [];
    return areas
      .filter((area) => departmentId === undefined || area.departmentId === departmentId)
      .sort(byOrder);
  }

  async getArea(propertyId: string, areaId: string): Promise<Area | null> {
    return this.seeds.get(propertyId)?.areas.find((area) => area.id === areaId) ?? null;
  }
}
