import { Hono } from 'hono';
import {
  editDraftRequestSchema,
  listDraftsQuerySchema,
  reviewDraftRequestSchema,
} from '@wfm/shared';

import { parseJsonBody, parseOrBadRequest } from '../http/validate';
import type { DraftService } from '../services/draft-service';

export function draftRoutes(service: DraftService): Hono {
  const routes = new Hono();

  routes.get('/', async (c) => {
    const { status } = parseOrBadRequest(c.req.query(), listDraftsQuerySchema);
    return c.json(await service.list(status));
  });

  routes.get('/:draftId', async (c) => c.json(await service.get(c.req.param('draftId'))));

  routes.put('/:draftId/content', async (c) => {
    const request = await parseJsonBody(c, editDraftRequestSchema);
    return c.json(await service.edit(c.req.param('draftId'), request));
  });

  routes.post('/:draftId/review', async (c) => {
    const request = await parseJsonBody(c, reviewDraftRequestSchema);
    return c.json(await service.review(c.req.param('draftId'), request));
  });

  return routes;
}
