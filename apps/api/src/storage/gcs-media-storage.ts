import type { Bucket, Storage } from '@google-cloud/storage';

import type { MediaStorage } from './media-storage';

/**
 * Recordings in a private Cloud Storage bucket.
 * Uploads use a resumable session opened by the API: the session URL is the only
 * credential the phone gets, and it can write that one object and nothing else.
 */
export class GcsMediaStorage implements MediaStorage {
  private readonly bucket: Bucket;

  constructor(
    storage: Storage,
    private readonly bucketName: string,
  ) {
    this.bucket = storage.bucket(bucketName);
  }

  async createUploadSession(target: { objectPath: string; contentType: string }): Promise<string> {
    const [uploadUrl] = await this.bucket
      .file(target.objectPath)
      .createResumableUpload({ metadata: { contentType: target.contentType } });
    return uploadUrl;
  }

  async getObjectSize(objectPath: string): Promise<number | null> {
    const file = this.bucket.file(objectPath);
    const [exists] = await file.exists();
    if (!exists) return null;
    const [metadata] = await file.getMetadata();
    return Number(metadata.size);
  }

  async download(objectPath: string): Promise<Uint8Array | null> {
    const file = this.bucket.file(objectPath);
    const [exists] = await file.exists();
    if (!exists) return null;
    const [contents] = await file.download();
    return contents;
  }

  modelUri(objectPath: string): string {
    return `gs://${this.bucketName}/${objectPath}`;
  }
}
