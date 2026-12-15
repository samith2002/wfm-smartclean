import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(8080),
    /** "memory" keeps everything in the process; "gcp" uses Firestore, Cloud Storage and Gemini. */
    BACKEND: z.enum(['memory', 'gcp']).default('memory'),
    GOOGLE_CLOUD_PROJECT: z.string().min(1).optional(),
    MEDIA_BUCKET: z.string().min(1).optional(),
    VERTEX_LOCATION: z.string().min(1).default('global'),
    GEMINI_MODEL: z.string().min(1).default('gemini-3.8-flash'),
    /** When set, every /v1 request must send it in the x-api-key header. */
    API_KEY: z.string().min(16).optional(),
    /** Enables the /v1/admin routes, which require it in the x-admin-key header. Never shipped in the app. */
    ADMIN_API_KEY: z.string().min(24).optional(),
  })
  .superRefine((env, ctx) => {
    if (env.BACKEND !== 'gcp') return;
    for (const key of [
      'GOOGLE_CLOUD_PROJECT',
      'MEDIA_BUCKET',
      'API_KEY',
      'ADMIN_API_KEY',
    ] as const) {
      if (!env[key]) {
        ctx.addIssue({ code: 'custom', path: [key], message: 'required when BACKEND=gcp' });
      }
    }
  });

export type GcpConfig = Readonly<{
  projectId: string;
  mediaBucket: string;
  vertexLocation: string;
  geminiModel: string;
}>;

export type AppConfig = Readonly<{
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  serviceName: string;
  version: string;
  apiKey: string | null;
  /** Null disables the admin routes entirely. */
  adminApiKey: string | null;
  /** Null when running on the in-memory backend. */
  gcp: GcpConfig | null;
}>;

/**
 * Reads and validates configuration from the environment.
 * Throws at startup on invalid values so a bad deploy fails fast.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration: ${z.prettifyError(parsed.error)}`);
  }
  const data = parsed.data;
  return {
    nodeEnv: data.NODE_ENV,
    port: data.PORT,
    serviceName: 'wfm-smartclean-api',
    version: env.npm_package_version ?? '0.1.0',
    apiKey: data.API_KEY ?? null,
    adminApiKey: data.ADMIN_API_KEY ?? null,
    gcp:
      data.BACKEND === 'gcp' && data.GOOGLE_CLOUD_PROJECT && data.MEDIA_BUCKET
        ? {
            projectId: data.GOOGLE_CLOUD_PROJECT,
            mediaBucket: data.MEDIA_BUCKET,
            vertexLocation: data.VERTEX_LOCATION,
            geminiModel: data.GEMINI_MODEL,
          }
        : null,
  };
}
