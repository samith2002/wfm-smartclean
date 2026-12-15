import type {
  Department,
  GetAreaResponse,
  ListAreasResponse,
  ListDepartmentsResponse,
  ListPropertiesResponse,
  ManualStatus,
  Property,
} from '@wfm/shared';

import { NotFoundError } from '../http/errors';
import type { ManualRepository } from '../repositories/manual-repository';
import type { PropertyRepository } from '../repositories/property-repository';

/** Business logic for browsing a property's structure. Knows nothing about HTTP. */
export class PropertyService {
  constructor(
    private readonly repository: PropertyRepository,
    private readonly manuals: ManualRepository,
  ) {}

  async listProperties(): Promise<ListPropertiesResponse> {
    return { properties: await this.repository.listProperties() };
  }

  async listDepartments(propertyId: string): Promise<ListDepartmentsResponse> {
    const property = await this.requireProperty(propertyId);
    const [departments, areas] = await Promise.all([
      this.repository.listDepartments(propertyId),
      this.repository.listAreas(propertyId),
    ]);
    const areaCounts = new Map<string, number>();
    for (const area of areas) {
      areaCounts.set(area.departmentId, (areaCounts.get(area.departmentId) ?? 0) + 1);
    }
    return {
      property,
      departments: departments.map((department) => ({
        ...department,
        areaCount: areaCounts.get(department.id) ?? 0,
      })),
    };
  }

  async listAreas(propertyId: string, departmentId: string): Promise<ListAreasResponse> {
    const property = await this.requireProperty(propertyId);
    const department = await this.requireDepartment(propertyId, departmentId);
    const [areas, statusOf] = await Promise.all([
      this.repository.listAreas(propertyId, departmentId),
      this.manualStatuses(propertyId),
    ]);
    return {
      property,
      department,
      areas: areas.map(({ scopeLines, ...area }) => ({
        ...area,
        manualStatus: statusOf(area.id),
        taskCount: scopeLines.length,
      })),
    };
  }

  async getArea(propertyId: string, areaId: string): Promise<GetAreaResponse> {
    const property = await this.requireProperty(propertyId);
    const area = await this.repository.getArea(propertyId, areaId);
    if (!area) throw new NotFoundError('Area');
    const [department, manual, statusOf] = await Promise.all([
      this.requireDepartment(propertyId, area.departmentId),
      this.manuals.getManual(areaId),
      this.manualStatuses(propertyId),
    ]);
    return { property, department, area: { ...area, manualStatus: statusOf(areaId) }, manual };
  }

  /**
   * Works out each area's manual status from what is stored:
   * a published manual wins, then a draft awaiting review, otherwise contract scope only.
   */
  private async manualStatuses(propertyId: string): Promise<(areaId: string) => ManualStatus> {
    const [manuals, pendingDrafts] = await Promise.all([
      this.manuals.listManuals(propertyId),
      this.manuals.listDrafts({ propertyId, status: 'pending_review' }),
    ]);
    const published = new Set(manuals.map((manual) => manual.areaId));
    const pending = new Set(pendingDrafts.map((draft) => draft.areaId));
    return (areaId) =>
      published.has(areaId) ? 'published' : pending.has(areaId) ? 'draft' : 'none';
  }

  private async requireProperty(propertyId: string): Promise<Property> {
    const property = await this.repository.getProperty(propertyId);
    if (!property) throw new NotFoundError('Property');
    return property;
  }

  private async requireDepartment(propertyId: string, departmentId: string): Promise<Department> {
    const department = await this.repository.getDepartment(propertyId, departmentId);
    if (!department) throw new NotFoundError('Department');
    return department;
  }
}
