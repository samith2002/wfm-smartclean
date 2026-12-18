import type { AccessCode, Equipment } from '@wfm/shared';

/** Storage for the notes a manager keeps about a property: its equipment and its access codes. */
export interface SiteInfoRepository {
  /** Equipment of one property, oldest first. */
  listEquipment(propertyId: string): Promise<Equipment[]>;
  createEquipment(equipment: Equipment): Promise<void>;
  /** Returns false when there was nothing to delete. */
  deleteEquipment(propertyId: string, equipmentId: string): Promise<boolean>;

  /** Access codes of one property, oldest first. */
  listAccessCodes(propertyId: string): Promise<AccessCode[]>;
  createAccessCode(accessCode: AccessCode): Promise<void>;
  /** Returns false when there was nothing to delete. */
  deleteAccessCode(propertyId: string, accessCodeId: string): Promise<boolean>;
}
