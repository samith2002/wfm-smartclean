import {
  createAreaRequestSchema,
  createDepartmentRequestSchema,
  createPropertyRequestSchema,
} from '@wfm/shared';
import { Hono } from 'hono';

import { parseJsonBody } from '../http/validate';
import type { PropertyService } from '../services/property-service';
import type { SiteEditorService } from '../services/site-editor-service';

export function propertyRoutes(service: PropertyService, editor: SiteEditorService): Hono {
  const routes = new Hono();

  routes.get('/', async (c) => c.json(await service.listProperties()));

  routes.get('/:propertyId/departments', async (c) =>
    c.json(await service.listDepartments(c.req.param('propertyId'))),
  );

  routes.get('/:propertyId/departments/:departmentId/areas', async (c) =>
    c.json(await service.listAreas(c.req.param('propertyId'), c.req.param('departmentId'))),
  );

  routes.get('/:propertyId/areas/:areaId', async (c) =>
    c.json(await service.getArea(c.req.param('propertyId'), c.req.param('areaId'))),
  );

  routes.post('/', async (c) => {
    const request = await parseJsonBody(c, createPropertyRequestSchema);
    return c.json(await editor.createProperty(request), 201);
  });

  routes.post('/:propertyId/departments', async (c) => {
    const request = await parseJsonBody(c, createDepartmentRequestSchema);
    return c.json(await editor.createDepartment(c.req.param('propertyId'), request), 201);
  });

  routes.post('/:propertyId/departments/:departmentId/areas', async (c) => {
    const request = await parseJsonBody(c, createAreaRequestSchema);
    return c.json(
      await editor.createArea(c.req.param('propertyId'), c.req.param('departmentId'), request),
      201,
    );
  });

  return routes;
}
