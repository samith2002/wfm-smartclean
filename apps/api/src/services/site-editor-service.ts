import { createHash } from 'node:crypto';

import {
  type Area,
  type CreateAreaRequest,
  type CreateAreaResponse,
  type CreateDepartmentRequest,
  type CreateDepartmentResponse,
  type CreatePropertyRequest,
  type CreatePropertyResponse,
  type Language,
  slugify,
} from '@wfm/shared';

import type { WalkthroughAi } from '../ai/walkthrough-ai';
import { ConflictError, NotFoundError } from '../http/errors';
import type { PropertyRepository, PropertyWriter } from '../repositories/property-repository';

type Dependencies = Readonly<{
  properties: PropertyRepository & PropertyWriter;
  ai: WalkthroughAi;
}>;

const TAKEN = {
  property: 'A property with this name already exists',
  department: 'This property already has a department with this name',
  area: 'This department already has an area with this name',
} as const;

/**
 * A readable id that is the same for the same name under the same parent, whatever its
 * capitals or outer spaces, and different for anything else.
 */
function siteId(parentId: string | null, name: string): string {
  const slug = slugify(name).slice(0, 40).replace(/-+$/, '') || 'site';
  const tail = createHash('sha256')
    .update(`${parentId ?? ''}\n${name.trim().toLocaleLowerCase()}`)
    .digest('hex')
    .slice(0, 10);
  return `${slug}-${tail}`;
}

const sameName = (a: string, b: string): boolean =>
  a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

const nextOrder = (items: readonly { order: number }[]): number =>
  items.reduce((highest, item) => Math.max(highest, item.order), -1) + 1;

/** The letter shown beside an area: A to Z, then AA, AB and so on. */
export function areaCode(order: number): string {
  let code = '';
  for (let n = order; n >= 0; n = Math.floor(n / 26) - 1) {
    code = String.fromCharCode(65 + (n % 26)) + code;
  }
  return code;
}

/**
 * Lets a manager add sites from the app: a property, its departments, and areas with their
 * task lines. Add-only; names must be unique within their parent.
 *
 * An item's id is derived from its parent and its name, and the store refuses an id that
 * is taken. So two saves of the same name can never both succeed, even at the same moment.
 */
export class SiteEditorService {
  constructor(private readonly deps: Dependencies) {}

  async createProperty(request: CreatePropertyRequest): Promise<CreatePropertyResponse> {
    const existing = await this.deps.properties.listProperties();
    if (existing.some((property) => sameName(property.name, request.name))) {
      throw new ConflictError(TAKEN.property);
    }
    const property = { id: siteId(null, request.name), name: request.name, schedulingNote: null };
    if (!(await this.deps.properties.createProperty(property)))
      throw new ConflictError(TAKEN.property);
    return { property };
  }

  async createDepartment(
    propertyId: string,
    request: CreateDepartmentRequest,
  ): Promise<CreateDepartmentResponse> {
    if (!(await this.deps.properties.getProperty(propertyId))) throw new NotFoundError('Property');
    const existing = await this.deps.properties.listDepartments(propertyId);
    if (existing.some((department) => sameName(department.name, request.name))) {
      throw new ConflictError(TAKEN.department);
    }
    const department = {
      id: siteId(propertyId, request.name),
      propertyId,
      name: request.name,
      order: nextOrder(existing),
    };
    if (!(await this.deps.properties.createDepartment(department))) {
      throw new ConflictError(TAKEN.department);
    }
    return { department };
  }

  async createArea(
    propertyId: string,
    departmentId: string,
    request: CreateAreaRequest,
  ): Promise<CreateAreaResponse> {
    if (!(await this.deps.properties.getDepartment(propertyId, departmentId))) {
      throw new NotFoundError('Department');
    }
    const existing = await this.deps.properties.listAreas(propertyId, departmentId);
    if (existing.some((area) => sameName(area.name, request.name))) {
      throw new ConflictError(TAKEN.area);
    }

    // Translate first, so an area is never stored with only half of its task lines usable.
    const other: Language = request.language === 'en' ? 'es' : 'en';
    const translated = await this.deps.ai.translate({
      texts: request.tasks,
      from: request.language,
      to: other,
    });
    if (translated.length !== request.tasks.length || translated.some((text) => !text.trim())) {
      throw new Error('Translation did not return one text per task line');
    }

    const id = siteId(departmentId, request.name);
    const order = nextOrder(existing);
    const area: Area = {
      id,
      propertyId,
      departmentId,
      code: areaCode(order),
      name: request.name,
      order,
      manualStatus: 'none',
      scopeLines: request.tasks.map((typed, index) => {
        const translation = (translated[index] ?? '').trim();
        return {
          id: `${id}-l${index + 1}`,
          order: index,
          text: request.language === 'en' ? typed : translation,
          textEs: request.language === 'es' ? typed : translation,
        };
      }),
    };
    if (!(await this.deps.properties.createArea(area))) throw new ConflictError(TAKEN.area);
    return { area };
  }
}
