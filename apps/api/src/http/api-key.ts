import { timingSafeEqual } from 'node:crypto';

import type { MiddlewareHandler } from 'hono';

import { UnauthorizedError } from './errors';

export const API_KEY_HEADER = 'x-api-key';
export const ADMIN_KEY_HEADER = 'x-admin-key';

/**
 * Rejects requests that do not carry the expected key in `header`.
 * The app key keeps casual traffic out of the proof of concept; it is not user sign-in.
 * The admin key guards routes that change site data and is never given to the app.
 */
export function requireKey(header: string, expected: string): MiddlewareHandler {
  const expectedBytes = Buffer.from(expected);
  return async (c, next) => {
    const given = Buffer.from(c.req.header(header) ?? '');
    if (given.length !== expectedBytes.length || !timingSafeEqual(given, expectedBytes)) {
      throw new UnauthorizedError();
    }
    await next();
  };
}
