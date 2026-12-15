import { Hono } from 'hono';
import type { HealthResponse } from '@wfm/shared';

import type { AppConfig } from '../config';

export function healthRoutes(config: AppConfig): Hono {
  const routes = new Hono();

  routes.get('/', (c) => {
    const body: HealthResponse = {
      status: 'ok',
      service: config.serviceName,
      version: config.version,
    };
    return c.json(body);
  });

  return routes;
}
