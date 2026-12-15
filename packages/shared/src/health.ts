import { z } from 'zod';

/** Response of `GET /health`. Shared so the app and API agree on its shape. */
export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
  version: z.string(),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
