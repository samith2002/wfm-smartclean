import { z } from 'zod';

const idSchema = z.string().regex(/^[a-z0-9-]+$/, 'ids are lowercase slugs');

/** One line of the client's contract scope of work, kept verbatim. */
export const scopeLineSchema = z.object({
  id: idSchema,
  order: z.number().int().nonnegative(),
  /** Contract wording, never rewritten by the system. */
  text: z.string().min(1),
  /** Spanish rendering of `text`. Machine-translated until a person reviews it; null if not translated yet. */
  textEs: z.string().min(1).nullable(),
});
export type ScopeLine = z.infer<typeof scopeLineSchema>;

/** Whether an area has an approved, employee-facing manual yet. */
export const manualStatusSchema = z.enum(['none', 'draft', 'published']);
export type ManualStatus = z.infer<typeof manualStatusSchema>;

export const areaSchema = z.object({
  id: idSchema,
  departmentId: idSchema,
  propertyId: idSchema,
  /** Letter used in the contract, e.g. "A". Not unique: source documents repeat letters. */
  code: z.string().min(1),
  name: z.string().min(1),
  order: z.number().int().nonnegative(),
  scopeLines: z.array(scopeLineSchema),
  manualStatus: manualStatusSchema,
});
export type Area = z.infer<typeof areaSchema>;

export const departmentSchema = z.object({
  id: idSchema,
  propertyId: idSchema,
  name: z.string().min(1),
  order: z.number().int().nonnegative(),
});
export type Department = z.infer<typeof departmentSchema>;

export const propertySchema = z.object({
  id: idSchema,
  name: z.string().min(1),
  /** Free-text note from the contract that applies to the whole property. */
  schedulingNote: z.string().nullable(),
});
export type Property = z.infer<typeof propertySchema>;

/** A whole property as produced by a scope import and stored as seed data. */
export const propertySeedSchema = z.object({
  property: propertySchema,
  departments: z.array(departmentSchema),
  areas: z.array(areaSchema),
});
export type PropertySeed = z.infer<typeof propertySeedSchema>;
