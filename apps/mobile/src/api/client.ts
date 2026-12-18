import { apiErrorSchema } from '@wfm/shared';
import type { z } from 'zod';

import { getApiBaseUrl, getApiKey } from '@/config/env';

const REQUEST_TIMEOUT_MS = 20_000;

export type ApiFailureKind = 'network' | 'not_found' | 'conflict' | 'server' | 'invalid_response';

/** A failed API call, classified so screens can show the right message. */
export class ApiRequestError extends Error {
  constructor(
    readonly kind: ApiFailureKind,
    message: string,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

const FAILURE_BY_STATUS: Partial<Record<number, ApiFailureKind>> = {
  404: 'not_found',
  409: 'conflict',
};

/**
 * Calls the API and validates the body against `schema`.
 * Every response is checked at the boundary so screens only ever see well-formed data.
 */
async function apiRequest<Schema extends z.ZodType>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  schema: Schema,
  options: { body?: unknown; signal?: AbortSignal | undefined; timeoutMs?: number } = {},
): Promise<z.infer<Schema>> {
  const timeout = AbortSignal.timeout(options.timeoutMs ?? REQUEST_TIMEOUT_MS);
  const apiKey = getApiKey();
  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(apiKey ? { 'x-api-key': apiKey } : {}),
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
    });
  } catch (cause) {
    throw new ApiRequestError('network', cause instanceof Error ? cause.message : 'Network error');
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const parsedError = apiErrorSchema.safeParse(body);
    const message = parsedError.success
      ? parsedError.data.error.message
      : `HTTP ${response.status}`;
    throw new ApiRequestError(FAILURE_BY_STATUS[response.status] ?? 'server', message);
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiRequestError('invalid_response', `Unexpected response shape from ${path}`);
  }
  return parsed.data;
}

export function apiGet<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
  signal?: AbortSignal,
): Promise<z.infer<Schema>> {
  return apiRequest('GET', path, schema, { signal });
}

export function apiPost<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
  body?: unknown,
  /** For calls that wait on the AI model and can outlast the usual limit. */
  timeoutMs?: number,
): Promise<z.infer<Schema>> {
  return apiRequest('POST', path, schema, { body, ...(timeoutMs ? { timeoutMs } : {}) });
}

export function apiPut<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
  body: unknown,
): Promise<z.infer<Schema>> {
  return apiRequest('PUT', path, schema, { body });
}

export function apiDelete<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
): Promise<z.infer<Schema>> {
  return apiRequest('DELETE', path, schema, {});
}

/** Address and headers for an image the API serves, in the shape image components expect. */
export function apiImageSource(path: string): { uri: string; headers: Record<string, string> } {
  const apiKey = getApiKey();
  return { uri: `${getApiBaseUrl()}${path}`, headers: apiKey ? { 'x-api-key': apiKey } : {} };
}
