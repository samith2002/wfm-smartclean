import type {
  AccessCode,
  CreateAccessCodeRequest,
  CreateEquipmentRequest,
  Equipment,
  Language,
  LocalizedText,
} from '@wfm/shared';

import type { WalkthroughAi } from '../ai/walkthrough-ai';
import { NotFoundError } from '../http/errors';
import type { PropertyRepository } from '../repositories/property-repository';
import type { SiteInfoRepository } from '../repositories/site-info-repository';

type Dependencies = Readonly<{
  properties: PropertyRepository;
  siteInfo: SiteInfoRepository;
  ai: WalkthroughAi;
  now: () => Date;
  newId: () => string;
}>;

/**
 * Equipment and access codes for a property. A manager types in one language and the other is
 * translated before anything is stored, so a record is never saved half readable.
 */
export class SiteInfoService {
  constructor(private readonly deps: Dependencies) {}

  async listEquipment(propertyId: string): Promise<Equipment[]> {
    await this.requireProperty(propertyId);
    return this.deps.siteInfo.listEquipment(propertyId);
  }

  async addEquipment(propertyId: string, request: CreateEquipmentRequest): Promise<Equipment> {
    await this.requireProperty(propertyId);
    const typed = [request.name, request.usage, request.maintenance].filter(
      (text): text is string => text !== null && text !== undefined,
    );
    const both = await this.localize(request.language, typed);
    const [name, usage] = both;
    if (!name || !usage) throw new Error('Translation did not return every field');
    const maintenance = request.maintenance ? (both[2] ?? null) : null;
    const equipment: Equipment = {
      id: this.deps.newId(),
      propertyId,
      name,
      usage,
      maintenance,
      createdAt: this.deps.now().toISOString(),
    };
    await this.deps.siteInfo.createEquipment(equipment);
    return equipment;
  }

  async deleteEquipment(propertyId: string, equipmentId: string): Promise<void> {
    await this.requireProperty(propertyId);
    if (!(await this.deps.siteInfo.deleteEquipment(propertyId, equipmentId))) {
      throw new NotFoundError('Equipment');
    }
  }

  async listAccessCodes(propertyId: string): Promise<AccessCode[]> {
    await this.requireProperty(propertyId);
    return this.deps.siteInfo.listAccessCodes(propertyId);
  }

  async addAccessCode(propertyId: string, request: CreateAccessCodeRequest): Promise<AccessCode> {
    await this.requireProperty(propertyId);
    const [label] = await this.localize(request.language, [request.label]);
    if (!label) throw new Error('Translation did not return the label');
    const accessCode: AccessCode = {
      id: this.deps.newId(),
      propertyId,
      label,
      code: request.code,
      createdAt: this.deps.now().toISOString(),
    };
    await this.deps.siteInfo.createAccessCode(accessCode);
    return accessCode;
  }

  async deleteAccessCode(propertyId: string, accessCodeId: string): Promise<void> {
    await this.requireProperty(propertyId);
    if (!(await this.deps.siteInfo.deleteAccessCode(propertyId, accessCodeId))) {
      throw new NotFoundError('Access code');
    }
  }

  /** Each typed text with its translation, in the same order. */
  private async localize(language: Language, texts: readonly string[]): Promise<LocalizedText[]> {
    const other: Language = language === 'en' ? 'es' : 'en';
    const translated = await this.deps.ai.translate({ texts, from: language, to: other });
    if (translated.length !== texts.length || translated.some((text) => !text.trim())) {
      throw new Error('Translation did not return one text per field');
    }
    return texts.map((typed, index) => {
      const other = (translated[index] ?? '').trim();
      return language === 'en' ? { en: typed, es: other } : { en: other, es: typed };
    });
  }

  private async requireProperty(propertyId: string): Promise<void> {
    if (!(await this.deps.properties.getProperty(propertyId))) throw new NotFoundError('Property');
  }
}
