import type { AccessCode, Equipment } from '@wfm/shared';

import type { SiteInfoRepository } from './site-info-repository';

const oldestFirst = <T extends { createdAt: string }>(items: T[]): T[] =>
  items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

export class InMemorySiteInfoRepository implements SiteInfoRepository {
  private readonly equipment = new Map<string, Equipment>();
  private readonly accessCodes = new Map<string, AccessCode>();

  async listEquipment(propertyId: string): Promise<Equipment[]> {
    return oldestFirst([...this.equipment.values()].filter((e) => e.propertyId === propertyId));
  }

  async createEquipment(equipment: Equipment): Promise<void> {
    this.equipment.set(equipment.id, equipment);
  }

  async deleteEquipment(propertyId: string, equipmentId: string): Promise<boolean> {
    const found = this.equipment.get(equipmentId);
    if (!found || found.propertyId !== propertyId) return false;
    return this.equipment.delete(equipmentId);
  }

  async listAccessCodes(propertyId: string): Promise<AccessCode[]> {
    return oldestFirst([...this.accessCodes.values()].filter((c) => c.propertyId === propertyId));
  }

  async createAccessCode(accessCode: AccessCode): Promise<void> {
    this.accessCodes.set(accessCode.id, accessCode);
  }

  async deleteAccessCode(propertyId: string, accessCodeId: string): Promise<boolean> {
    const found = this.accessCodes.get(accessCodeId);
    if (!found || found.propertyId !== propertyId) return false;
    return this.accessCodes.delete(accessCodeId);
  }
}
