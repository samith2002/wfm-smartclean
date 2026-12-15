import { z } from 'zod';

export const languageSchema = z.enum(['en', 'es']);
export type Language = z.infer<typeof languageSchema>;

export const LANGUAGES: readonly Language[] = languageSchema.options;

/** Text held in every supported language. */
export const localizedTextSchema = z.object({
  en: z.string().min(1),
  es: z.string().min(1),
});
export type LocalizedText = z.infer<typeof localizedTextSchema>;
