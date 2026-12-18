import { z } from 'zod';

import { localizedTextSchema } from './localized';

/** Longest text a manager can type for one equipment field. */
export const MAX_SITE_INFO_TEXT_LENGTH = 1000;

/** A machine or tool kept at a property, such as an auto scrubber, with how to use and look after it. */
export const equipmentSchema = z.object({
  id: z.string().min(1),
  propertyId: z.string().min(1),
  name: localizedTextSchema,
  usage: localizedTextSchema,
  /** Null when no maintenance instructions were given. */
  maintenance: localizedTextSchema.nullable(),
  createdAt: z.string().datetime(),
});
export type Equipment = z.infer<typeof equipmentSchema>;

/** A door, gate or alarm code for one property, e.g. "Back door". */
export const accessCodeSchema = z.object({
  id: z.string().min(1),
  propertyId: z.string().min(1),
  label: localizedTextSchema,
  /** The code itself, shown as typed. Never translated. */
  code: z.string().min(1).max(60),
  createdAt: z.string().datetime(),
});
export type AccessCode = z.infer<typeof accessCodeSchema>;
