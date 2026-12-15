import { Hono } from 'hono';
import { propertySeedSchema } from '@wfm/shared';

import { parseJsonBody } from '../http/validate';
import type { PropertyImportService } from '../services/property-import-service';

/** Routes that change site data. Mounted behind the admin key. */
export function adminRoutes(service: PropertyImportService): Hono {
  const routes = new Hono();

  routes.put('/properties/:propertyId', async (c) => {
    const seed = await parseJsonBody(c, propertySeedSchema);
    return c.json(await service.replace(c.req.param('propertyId'), seed));
  });

  return routes;
}
