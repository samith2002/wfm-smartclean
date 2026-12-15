import type { z } from 'zod';

export type AccessTokenProvider = () => Promise<string>;

export type VertexGeminiOptions = Readonly<{
  projectId: string;
  /** Vertex AI location, e.g. "global" or "us-central1". */
  location: string;
  model: string;
  getAccessToken: AccessTokenProvider;
  fetchImpl?: typeof fetch;
}>;

/** A piece of model input: plain text, or a file already in Cloud Storage. */
export type GeminiPart =
  Readonly<{ text: string }> | Readonly<{ fileData: { fileUri: string; mimeType: string } }>;

export class GeminiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'GeminiError';
  }
}

/**
 * Minimal client for Gemini on Vertex AI that only ever returns validated JSON.
 * The model is told the JSON shape, and the reply is checked against a zod schema
 * before it is returned, so callers never handle free-form model text.
 */
export class VertexGeminiClient {
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: VertexGeminiOptions) {
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async generateJson<Schema extends z.ZodType>(request: {
    systemInstruction: string;
    parts: readonly GeminiPart[];
    /** JSON Schema describing the reply, sent to the model. */
    responseJsonSchema: Record<string, unknown>;
    /** Validates the reply. Must describe the same shape as `responseJsonSchema`. */
    schema: Schema;
    /** Gives up with a timeout error after this long. Omit for calls that read a recording. */
    timeoutMs?: number;
  }): Promise<z.infer<Schema>> {
    const { projectId, location, model } = this.options;
    const host =
      location === 'global' ? 'aiplatform.googleapis.com' : `${location}-aiplatform.googleapis.com`;
    const url = `https://${host}/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent`;

    const response = await this.fetchImpl(url, {
      method: 'POST',
      ...(request.timeoutMs ? { signal: AbortSignal.timeout(request.timeoutMs) } : {}),
      headers: {
        Authorization: `Bearer ${await this.options.getAccessToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: request.systemInstruction }] },
        contents: [{ role: 'user', parts: request.parts }],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
          responseJsonSchema: request.responseJsonSchema,
        },
      }),
    });

    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      throw new GeminiError(`Gemini request failed: ${JSON.stringify(body)}`, response.status);
    }

    const text = extractText(body);
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new GeminiError('Gemini returned text that is not valid JSON');
    }
    const parsed = request.schema.safeParse(json);
    if (!parsed.success) {
      throw new GeminiError(
        `Gemini reply did not match the expected shape: ${parsed.error.message}`,
      );
    }
    return parsed.data;
  }
}

function extractText(body: unknown): string {
  const candidates = (body as { candidates?: unknown })?.candidates;
  const first: unknown = Array.isArray(candidates) ? candidates[0] : undefined;
  const parts = (first as { content?: { parts?: unknown } })?.content?.parts;
  if (!Array.isArray(parts)) {
    throw new GeminiError(`Gemini returned no content: ${JSON.stringify(body).slice(0, 500)}`);
  }
  return parts
    .map((part: unknown) => (part as { text?: unknown }).text)
    .filter((text): text is string => typeof text === 'string')
    .join('');
}
