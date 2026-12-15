import type { ApiError } from '@wfm/shared';

type ErrorCode = ApiError['error']['code'];

/** An error that is safe to show to API clients. Anything else becomes a 500. */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: 400 | 401 | 404 | 409 | 500,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class NotFoundError extends AppError {
  constructor(what: string) {
    super('not_found', 404, `${what} not found`);
    this.name = 'NotFoundError';
  }
}

export class BadRequestError extends AppError {
  constructor(message: string) {
    super('bad_request', 400, message);
    this.name = 'BadRequestError';
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super('conflict', 409, message);
    this.name = 'ConflictError';
  }
}

export class UnauthorizedError extends AppError {
  constructor() {
    super('unauthorized', 401, 'Missing or invalid API key');
    this.name = 'UnauthorizedError';
  }
}

export function errorBody(code: ErrorCode, message: string): ApiError {
  return { error: { code, message } };
}
