import type { Firestore, Query, WriteBatch } from '@google-cloud/firestore';
import {
  type Area,
  areaSchema,
  type Department,
  departmentSchema,
  type Property,
  type PropertySeed,
  propertySchema,
} from '@wfm/shared';
import type { z } from 'zod';

import type { PropertyRepository, PropertyWriter } from './property-repository';

const PROPERTIES = 'properties';
const DEPARTMENTS = 'departments';
const AREAS = 'areas';

/** Firestore accepts at most 500 writes per batch; stay under it. */
const BATCH_SIZE = 400;

/** gRPC status code Firestore reports when a document to be created is already there. */
const ALREADY_EXISTS = 6;

const byOrder = (a: { order: number }, b: { order: number }): number => a.order - b.order;

/**
 * Sites in Firestore: one document per property, department and area, keyed by id.
 * An area document carries its contract task lines. Every document is validated on the way out.
 */
export class FirestorePropertyRepository implements PropertyRepository, PropertyWriter {
  constructor(private readonly firestore: Firestore) {}

  async listProperties(): Promise<Property[]> {
    const properties = await this.query(this.firestore.collection(PROPERTIES), propertySchema);
    return properties.sort((a, b) => a.name.localeCompare(b.name));
  }

  getProperty(propertyId: string): Promise<Property | null> {
    return this.get(PROPERTIES, propertyId, propertySchema);
  }

  async listDepartments(propertyId: string): Promise<Department[]> {
    const departments = await this.query(
      this.firestore.collection(DEPARTMENTS).where('propertyId', '==', propertyId),
      departmentSchema,
    );
    return departments.sort(byOrder);
  }

  async getDepartment(propertyId: string, departmentId: string): Promise<Department | null> {
    const department = await this.get(DEPARTMENTS, departmentId, departmentSchema);
    return department?.propertyId === propertyId ? department : null;
  }

  async listAreas(propertyId: string, departmentId?: string): Promise<Area[]> {
    // Equality filters only, sorted here, so no composite index has to be deployed.
    let query: Query = this.firestore.collection(AREAS).where('propertyId', '==', propertyId);
    if (departmentId !== undefined) query = query.where('departmentId', '==', departmentId);
    return (await this.query(query, areaSchema)).sort(byOrder);
  }

  async getArea(propertyId: string, areaId: string): Promise<Area | null> {
    const area = await this.get(AREAS, areaId, areaSchema);
    return area?.propertyId === propertyId ? area : null;
  }

  async replaceProperty(seed: PropertySeed): Promise<void> {
    const propertyId = seed.property.id;
    const [staleDepartments, staleAreas] = await Promise.all([
      this.staleIds(DEPARTMENTS, propertyId, seed.departments),
      this.staleIds(AREAS, propertyId, seed.areas),
    ]);

    const writes: ((batch: WriteBatch) => void)[] = [
      (batch) => batch.set(this.firestore.collection(PROPERTIES).doc(propertyId), seed.property),
      ...seed.departments.map(
        (department) => (batch: WriteBatch) =>
          batch.set(this.firestore.collection(DEPARTMENTS).doc(department.id), department),
      ),
      ...seed.areas.map(
        (area) => (batch: WriteBatch) =>
          batch.set(this.firestore.collection(AREAS).doc(area.id), area),
      ),
      ...staleDepartments.map(
        (id) => (batch: WriteBatch) => batch.delete(this.firestore.collection(DEPARTMENTS).doc(id)),
      ),
      ...staleAreas.map(
        (id) => (batch: WriteBatch) => batch.delete(this.firestore.collection(AREAS).doc(id)),
      ),
    ];
    for (let start = 0; start < writes.length; start += BATCH_SIZE) {
      const batch = this.firestore.batch();
      for (const write of writes.slice(start, start + BATCH_SIZE)) write(batch);
      await batch.commit();
    }
  }

  createProperty(property: Property): Promise<boolean> {
    return this.create(PROPERTIES, property);
  }

  createDepartment(department: Department): Promise<boolean> {
    return this.create(DEPARTMENTS, department);
  }

  createArea(area: Area): Promise<boolean> {
    return this.create(AREAS, area);
  }

  /** Writes a new document; false if one with that id exists. The check and write are one step. */
  private async create(collection: string, item: { id: string }): Promise<boolean> {
    try {
      await this.firestore.collection(collection).doc(item.id).create(item);
      return true;
    } catch (error) {
      if ((error as { code?: unknown }).code === ALREADY_EXISTS) return false;
      throw error;
    }
  }

  /** Ids stored for the property that the new version no longer contains. */
  private async staleIds(
    collection: string,
    propertyId: string,
    current: readonly { id: string }[],
  ): Promise<string[]> {
    const keep = new Set(current.map((item) => item.id));
    const snapshot = await this.firestore
      .collection(collection)
      .where('propertyId', '==', propertyId)
      .select()
      .get();
    return snapshot.docs.map((doc) => doc.id).filter((id) => !keep.has(id));
  }

  private async get<Schema extends z.ZodType>(
    collection: string,
    id: string,
    schema: Schema,
  ): Promise<z.infer<Schema> | null> {
    const snapshot = await this.firestore.collection(collection).doc(id).get();
    return snapshot.exists ? schema.parse(snapshot.data()) : null;
  }

  private async query<Schema extends z.ZodType>(
    query: Query,
    schema: Schema,
  ): Promise<z.infer<Schema>[]> {
    const snapshot = await query.get();
    return snapshot.docs.map((doc) => schema.parse(doc.data()));
  }
}
