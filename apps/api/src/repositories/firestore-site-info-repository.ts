import type { DocumentReference, Firestore } from '@google-cloud/firestore';
import { type AccessCode, accessCodeSchema, type Equipment, equipmentSchema } from '@wfm/shared';

import type { SiteInfoRepository } from './site-info-repository';

const EQUIPMENT = 'equipment';
const ACCESS_CODES = 'accessCodes';

/** Equipment and access codes in Firestore. Documents are validated on the way out. */
export class FirestoreSiteInfoRepository implements SiteInfoRepository {
  constructor(private readonly firestore: Firestore) {}

  async listEquipment(propertyId: string): Promise<Equipment[]> {
    // One equality filter, sorted here, so no composite index has to be deployed.
    const snapshot = await this.firestore
      .collection(EQUIPMENT)
      .where('propertyId', '==', propertyId)
      .get();
    return snapshot.docs
      .map((doc) => equipmentSchema.parse(doc.data()))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async createEquipment(equipment: Equipment): Promise<void> {
    await this.firestore.collection(EQUIPMENT).doc(equipment.id).create(equipment);
  }

  deleteEquipment(propertyId: string, equipmentId: string): Promise<boolean> {
    return this.deleteOwned(this.firestore.collection(EQUIPMENT).doc(equipmentId), propertyId);
  }

  async listAccessCodes(propertyId: string): Promise<AccessCode[]> {
    const snapshot = await this.firestore
      .collection(ACCESS_CODES)
      .where('propertyId', '==', propertyId)
      .get();
    return snapshot.docs
      .map((doc) => accessCodeSchema.parse(doc.data()))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async createAccessCode(accessCode: AccessCode): Promise<void> {
    await this.firestore.collection(ACCESS_CODES).doc(accessCode.id).create(accessCode);
  }

  deleteAccessCode(propertyId: string, accessCodeId: string): Promise<boolean> {
    return this.deleteOwned(this.firestore.collection(ACCESS_CODES).doc(accessCodeId), propertyId);
  }

  /** Deletes one document, but only if it belongs to the given property. */
  private deleteOwned(ref: DocumentReference, propertyId: string): Promise<boolean> {
    return this.firestore.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists || snapshot.get('propertyId') !== propertyId) return false;
      transaction.delete(ref);
      return true;
    });
  }
}
