import type { MediaStorage } from './media-storage';

/** Stand-in for tests and offline development. */
export class InMemoryMediaStorage implements MediaStorage {
  private readonly objects = new Map<string, { sizeBytes: number; bytes: Uint8Array | null }>();

  async createUploadSession(target: { objectPath: string }): Promise<string> {
    return `https://uploads.invalid/${target.objectPath}`;
  }

  async getObjectSize(objectPath: string): Promise<number | null> {
    return this.objects.get(objectPath)?.sizeBytes ?? null;
  }

  async download(objectPath: string): Promise<Uint8Array | null> {
    return this.objects.get(objectPath)?.bytes ?? null;
  }

  modelUri(objectPath: string): string {
    return `memory://${objectPath}`;
  }

  /** Test hook: pretend the app finished uploading. */
  markUploaded(objectPath: string, sizeBytes: number, bytes: Uint8Array | null = null): void {
    this.objects.set(objectPath, { sizeBytes, bytes });
  }
}
