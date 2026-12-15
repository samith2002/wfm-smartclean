import type {
  CreateWalkthroughResponse,
  ListWalkthroughsResponse,
  PhotoContentType,
  Walkthrough,
  WalkthroughContentType,
  WalkthroughResponse,
  WalkthroughSummary,
  createWalkthroughRequestSchema,
} from '@wfm/shared';
import type { z } from 'zod';

import { BadRequestError, NotFoundError } from '../http/errors';
import type { PropertyRepository } from '../repositories/property-repository';
import type { WalkthroughRepository } from '../repositories/walkthrough-repository';
import type { MediaStorage } from '../storage/media-storage';

const EXTENSIONS: Record<WalkthroughContentType, string> = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
  'video/3gpp': '3gp',
};

const PHOTO_EXTENSIONS: Record<PhotoContentType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/heic': 'heic',
  'image/webp': 'webp',
};

const RECENT_LIMIT = 30;

/** A create request after validation, with defaults filled in. */
type CreateWalkthroughInput = z.output<typeof createWalkthroughRequestSchema>;

export type WalkthroughServiceDependencies = Readonly<{
  properties: PropertyRepository;
  walkthroughs: WalkthroughRepository;
  media: MediaStorage;
  /** Starts processing without making the caller wait for it. */
  startProcessing: (walkthroughId: string) => void;
  now: () => Date;
  newId: () => string;
}>;

/** Supervisor-side flow: register a recording, upload it, hand it to processing. */
export class WalkthroughService {
  constructor(private readonly deps: WalkthroughServiceDependencies) {}

  async create(request: CreateWalkthroughInput): Promise<CreateWalkthroughResponse> {
    const area = await this.deps.properties.getArea(request.propertyId, request.areaId);
    if (!area) throw new NotFoundError('Area');

    const id = this.deps.newId();
    const timestamp = this.deps.now().toISOString();
    const walkthrough: Walkthrough = {
      id,
      propertyId: area.propertyId,
      departmentId: area.departmentId,
      areaId: area.id,
      status: 'awaiting_upload',
      media: {
        objectPath: `walkthroughs/${id}/recording.${EXTENSIONS[request.contentType]}`,
        contentType: request.contentType,
        sizeBytes: request.sizeBytes,
      },
      photos: request.photos.map((photo, index) => ({
        id: `photo-${index + 1}`,
        objectPath: `walkthroughs/${id}/photo-${index + 1}.${PHOTO_EXTENSIONS[photo.contentType]}`,
        contentType: photo.contentType,
        sizeBytes: photo.sizeBytes,
      })),
      transcript: null,
      draftId: null,
      failureReason: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const [uploadUrl, photoUploads] = await Promise.all([
      this.deps.media.createUploadSession(walkthrough.media),
      Promise.all(
        walkthrough.photos.map(async (photo) => ({
          photoId: photo.id,
          uploadUrl: await this.deps.media.createUploadSession(photo),
        })),
      ),
    ]);
    await this.deps.walkthroughs.create(walkthrough);
    return { walkthrough, uploadUrl, photoUploads };
  }

  /**
   * Called by the app once the upload has finished. Safe to call again:
   * a walkthrough that is already past the upload stage is returned unchanged.
   */
  async complete(walkthroughId: string): Promise<WalkthroughResponse> {
    const walkthrough = await this.require(walkthroughId);
    if (walkthrough.status !== 'awaiting_upload') return { walkthrough };

    const storedBytes = await this.deps.media.getObjectSize(walkthrough.media.objectPath);
    if (storedBytes === null) throw new BadRequestError('The recording has not been uploaded yet');

    // A photo that never arrived is dropped rather than failing the whole walkthrough.
    const photoSizes = await Promise.all(
      walkthrough.photos.map((photo) => this.deps.media.getObjectSize(photo.objectPath)),
    );
    const photos = walkthrough.photos.filter((_, index) => photoSizes[index] !== null);

    const updated = await this.deps.walkthroughs.update(
      walkthroughId,
      { status: 'transcribing', photos },
      this.deps.now().toISOString(),
    );
    this.deps.startProcessing(walkthroughId);
    return { walkthrough: updated };
  }

  async get(walkthroughId: string): Promise<WalkthroughResponse> {
    return { walkthrough: await this.require(walkthroughId) };
  }

  async listRecent(): Promise<ListWalkthroughsResponse> {
    const walkthroughs = await this.deps.walkthroughs.listRecent(RECENT_LIMIT);
    const summaries = await Promise.all(walkthroughs.map((item) => this.summarise(item)));
    return { walkthroughs: summaries.filter((summary) => summary !== null) };
  }

  /** The bytes of one uploaded reference photo. */
  async getPhoto(
    walkthroughId: string,
    photoId: string,
  ): Promise<{ bytes: Uint8Array; contentType: PhotoContentType }> {
    const walkthrough = await this.require(walkthroughId);
    const photo = walkthrough.photos.find((candidate) => candidate.id === photoId);
    const bytes = photo ? await this.deps.media.download(photo.objectPath) : null;
    if (!photo || !bytes) throw new NotFoundError('Photo');
    return { bytes, contentType: photo.contentType };
  }

  private async summarise(walkthrough: Walkthrough): Promise<WalkthroughSummary | null> {
    const { properties } = this.deps;
    const [property, area] = await Promise.all([
      properties.getProperty(walkthrough.propertyId),
      properties.getArea(walkthrough.propertyId, walkthrough.areaId),
    ]);
    if (!property || !area) return null;
    const department = await properties.getDepartment(walkthrough.propertyId, area.departmentId);
    if (!department) return null;
    return {
      id: walkthrough.id,
      propertyId: walkthrough.propertyId,
      areaId: walkthrough.areaId,
      status: walkthrough.status,
      failureReason: walkthrough.failureReason,
      createdAt: walkthrough.createdAt,
      propertyName: property.name,
      departmentName: department.name,
      areaName: area.name,
    };
  }

  private async require(walkthroughId: string): Promise<Walkthrough> {
    const walkthrough = await this.deps.walkthroughs.get(walkthroughId);
    if (!walkthrough) throw new NotFoundError('Walkthrough');
    return walkthrough;
  }
}
