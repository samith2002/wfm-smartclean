import { Firestore } from '@google-cloud/firestore';
import { Storage } from '@google-cloud/storage';
import { GoogleAuth } from 'google-auth-library';

import { GeminiWalkthroughAi } from './ai/gemini-walkthrough-ai';
import { UnavailableWalkthroughAi } from './ai/unavailable-walkthrough-ai';
import { VertexGeminiClient } from './ai/vertex-gemini-client';
import type { AppDependencies } from './app';
import type { GcpConfig } from './config';
import { FirestoreManualRepository } from './repositories/firestore-manual-repository';
import { FirestorePropertyRepository } from './repositories/firestore-property-repository';
import { FirestoreWalkthroughRepository } from './repositories/firestore-walkthrough-repository';
import { InMemoryManualRepository } from './repositories/in-memory-manual-repository';
import { InMemoryPropertyRepository } from './repositories/in-memory-property-repository';
import { InMemoryWalkthroughRepository } from './repositories/in-memory-walkthrough-repository';
import { GcsMediaStorage } from './storage/gcs-media-storage';
import { loadSeeds } from './seed';
import { InMemoryMediaStorage } from './storage/in-memory-media-storage';

type Backend = Pick<
  AppDependencies,
  | 'propertyRepository'
  | 'walkthroughRepository'
  | 'manualRepository'
  | 'mediaStorage'
  | 'walkthroughAi'
>;

/**
 * Everything in process memory, with the bundled sample sites loaded.
 * Nothing leaves the machine and no Google credentials are read.
 */
export function createMemoryBackend(): Backend {
  return {
    propertyRepository: new InMemoryPropertyRepository(loadSeeds()),
    walkthroughRepository: new InMemoryWalkthroughRepository(),
    manualRepository: new InMemoryManualRepository(),
    mediaStorage: new InMemoryMediaStorage(),
    walkthroughAi: new UnavailableWalkthroughAi(),
  };
}

/**
 * Firestore, Cloud Storage and Gemini, all in one explicitly named project.
 * Credentials come from the environment the service runs in (its Cloud Run service account).
 */
export function createGcpBackend(gcp: GcpConfig): Backend {
  const firestore = new Firestore({ projectId: gcp.projectId });
  const storage = new Storage({ projectId: gcp.projectId });
  const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] });

  const gemini = new VertexGeminiClient({
    projectId: gcp.projectId,
    location: gcp.vertexLocation,
    model: gcp.geminiModel,
    getAccessToken: async () => {
      const token = await auth.getAccessToken();
      if (!token) throw new Error('Could not obtain a Google access token');
      return token;
    },
  });

  return {
    propertyRepository: new FirestorePropertyRepository(firestore),
    walkthroughRepository: new FirestoreWalkthroughRepository(firestore),
    manualRepository: new FirestoreManualRepository(firestore),
    mediaStorage: new GcsMediaStorage(storage, gcp.mediaBucket),
    walkthroughAi: new GeminiWalkthroughAi(gemini),
  };
}
