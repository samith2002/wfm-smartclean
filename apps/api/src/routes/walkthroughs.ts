import { Hono } from 'hono';
import { createWalkthroughRequestSchema } from '@wfm/shared';

import { parseJsonBody } from '../http/validate';
import type { WalkthroughService } from '../services/walkthrough-service';

export function walkthroughRoutes(service: WalkthroughService): Hono {
  const routes = new Hono();

  routes.post('/', async (c) => {
    const request = await parseJsonBody(c, createWalkthroughRequestSchema);
    return c.json(await service.create(request), 201);
  });

  routes.get('/', async (c) => c.json(await service.listRecent()));

  routes.get('/:walkthroughId/photos/:photoId', async (c) => {
    const photo = await service.getPhoto(c.req.param('walkthroughId'), c.req.param('photoId'));
    return c.body(new Uint8Array(photo.bytes), 200, {
      'Content-Type': photo.contentType,
      // A photo never changes once uploaded, and is only ever served to key holders.
      'Cache-Control': 'private, max-age=86400, immutable',
    });
  });

  routes.get('/:walkthroughId', async (c) =>
    c.json(await service.get(c.req.param('walkthroughId'))),
  );

  routes.post('/:walkthroughId/complete', async (c) =>
    c.json(await service.complete(c.req.param('walkthroughId')), 202),
  );

  return routes;
}
