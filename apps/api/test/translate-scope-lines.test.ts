import { describe, expect, it } from 'vitest';

import { translateScopeLines } from '../src/ai/translate-scope-lines';
import { GeminiError, VertexGeminiClient } from '../src/ai/vertex-gemini-client';

function clientReplying(reply: unknown, status = 200): VertexGeminiClient {
  const fetchImpl: typeof fetch = async () =>
    new Response(
      JSON.stringify(
        status === 200
          ? { candidates: [{ content: { parts: [{ text: JSON.stringify(reply) }] } }] }
          : reply,
      ),
      { status },
    );
  return new VertexGeminiClient({
    projectId: 'p',
    location: 'global',
    model: 'm',
    getAccessToken: async () => 'token',
    fetchImpl,
  });
}

describe('translateScopeLines', () => {
  const lines = ['Sweep floors.', 'Empty bins.'];

  it('maps each source line to its translation', async () => {
    const client = clientReplying({
      translations: [
        { index: 1, es: 'Vacíe los botes.' },
        { index: 0, es: ' Barra los pisos. ' },
      ],
    });
    expect(Object.fromEntries(await translateScopeLines(client, lines))).toEqual({
      'Sweep floors.': 'Barra los pisos.',
      'Empty bins.': 'Vacíe los botes.',
    });
  });

  it('rejects a reply that leaves a line out', async () => {
    const client = clientReplying({ translations: [{ index: 0, es: 'Barra los pisos.' }] });
    await expect(translateScopeLines(client, lines)).rejects.toThrow(/missing 1 line/);
  });

  it('rejects a reply with the wrong shape', async () => {
    const client = clientReplying({ translations: [{ index: 0 }] });
    await expect(translateScopeLines(client, lines)).rejects.toBeInstanceOf(GeminiError);
  });

  it('surfaces an HTTP failure from the model service', async () => {
    const client = clientReplying({ error: { message: 'quota' } }, 429);
    await expect(translateScopeLines(client, lines)).rejects.toMatchObject({ status: 429 });
  });
});
