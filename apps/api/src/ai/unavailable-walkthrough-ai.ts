import type { AiManualDraft, WalkthroughAi } from './walkthrough-ai';

/** Used on the in-memory backend, where no AI model is configured. Fails loudly, never fakes output. */
export class UnavailableWalkthroughAi implements WalkthroughAi {
  transcribe(): Promise<never> {
    return Promise.reject(new Error('No AI model is configured (BACKEND=memory)'));
  }

  draftManual(): Promise<AiManualDraft> {
    return Promise.reject(new Error('No AI model is configured (BACKEND=memory)'));
  }

  translate(): Promise<string[]> {
    return Promise.reject(new Error('No AI model is configured (BACKEND=memory)'));
  }
}
