import type { Context } from 'hono';
import { z } from 'zod';

import { BadRequestError } from './errors';

/** Reads and validates a JSON request body, turning any problem into a 400. */
export async function parseJsonBody<Schema extends z.ZodType>(
  c: Context,
  schema: Schema,
): Promise<z.infer<Schema>> {
  const raw: unknown = await c.req.json().catch(() => {
    throw new BadRequestError('Request body must be valid JSON');
  });
  return parseOrBadRequest(raw, schema);
}

export function parseOrBadRequest<Schema extends z.ZodType>(
  value: unknown,
  schema: Schema,
): z.infer<Schema> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new BadRequestError(z.prettifyError(parsed.error));
  return parsed.data;
}
