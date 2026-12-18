import { createIssueRequestSchema, listIssuesQuerySchema } from '@wfm/shared';
import { Hono } from 'hono';

import { parseJsonBody, parseOrBadRequest } from '../http/validate';
import type { IssueService } from '../services/issue-service';

export function issueRoutes(service: IssueService): Hono {
  const routes = new Hono();

  routes.post('/', async (c) => {
    const request = await parseJsonBody(c, createIssueRequestSchema);
    return c.json(await service.create(request), 201);
  });

  routes.get('/', async (c) => {
    const { status } = parseOrBadRequest(c.req.query(), listIssuesQuerySchema);
    return c.json(await service.list(status));
  });

  routes.get('/:issueId/photo', async (c) => {
    const photo = await service.getPhoto(c.req.param('issueId'));
    return c.body(new Uint8Array(photo.bytes), 200, {
      'Content-Type': photo.contentType,
      'Cache-Control': 'private, max-age=86400, immutable',
    });
  });

  routes.post('/:issueId/resolve', async (c) =>
    c.json(await service.resolve(c.req.param('issueId'))),
  );

  return routes;
}
