import {
  createAccessCodeRequestSchema,
  createAreaRequestSchema,
  createDepartmentRequestSchema,
  createEquipmentRequestSchema,
  createPropertyRequestSchema,
} from '@wfm/shared';
import { Hono } from 'hono';

import { parseJsonBody } from '../http/validate';
import type { PropertyService } from '../services/property-service';
import type { SiteInfoService } from '../services/site-info-service';
import type { SiteEditorService } from '../services/site-editor-service';

export function propertyRoutes(
  service: PropertyService,
  editor: SiteEditorService,
  siteInfo: SiteInfoService,
): Hono {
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

  routes.get('/:propertyId/equipment', async (c) =>
    c.json({ equipment: await siteInfo.listEquipment(c.req.param('propertyId')) }),
  );

  routes.post('/:propertyId/equipment', async (c) => {
    const request = await parseJsonBody(c, createEquipmentRequestSchema);
    const equipment = await siteInfo.addEquipment(c.req.param('propertyId'), request);
    return c.json({ equipment }, 201);
  });

  routes.delete('/:propertyId/equipment/:equipmentId', async (c) => {
    await siteInfo.deleteEquipment(c.req.param('propertyId'), c.req.param('equipmentId'));
    return c.json({ deleted: true });
  });

  routes.get('/:propertyId/access-codes', async (c) =>
    c.json({ accessCodes: await siteInfo.listAccessCodes(c.req.param('propertyId')) }),
  );

  routes.post('/:propertyId/access-codes', async (c) => {
    const request = await parseJsonBody(c, createAccessCodeRequestSchema);
    const accessCode = await siteInfo.addAccessCode(c.req.param('propertyId'), request);
    return c.json({ accessCode }, 201);
  });

  routes.delete('/:propertyId/access-codes/:accessCodeId', async (c) => {
    await siteInfo.deleteAccessCode(c.req.param('propertyId'), c.req.param('accessCodeId'));
    return c.json({ deleted: true });
  });

  return routes;
}
