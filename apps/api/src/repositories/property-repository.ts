import type { Area, Department, Property, PropertySeed } from '@wfm/shared';

/**
 * Read access to properties and their structure.
 * Routes and services depend on this interface only, so the storage engine can change.
 */
export interface PropertyRepository {
  listProperties(): Promise<Property[]>;
  getProperty(propertyId: string): Promise<Property | null>;
  listDepartments(propertyId: string): Promise<Department[]>;
  getDepartment(propertyId: string, departmentId: string): Promise<Department | null>;
  /** All areas of a property, optionally limited to one department, in document order. */
  listAreas(propertyId: string, departmentId?: string): Promise<Area[]>;
  getArea(propertyId: string, areaId: string): Promise<Area | null>;
}

/** Write access to properties: whole-site imports, and single items a manager adds. */
export interface PropertyWriter {
  /**
   * Stores a whole property, replacing any earlier version of it.
   * Departments and areas that are no longer in `seed` are removed.
   */
  replaceProperty(seed: PropertySeed): Promise<void>;
  /**
   * Each of these stores one new item under its id and resolves to true,
   * or stores nothing and resolves to false if that id is already taken.
   */
  createProperty(property: Property): Promise<boolean>;
  createDepartment(department: Department): Promise<boolean>;
  createArea(area: Area): Promise<boolean>;
}
