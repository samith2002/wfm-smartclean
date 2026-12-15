import type { Language, LocalizedText } from '@wfm/shared';

export function pick(text: LocalizedText, language: Language): string {
  return text[language];
}

/** 75 → "1:15". Used to point a manager at the moment in the recording. */
export function formatTimestamp(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  const megabytes = bytes / (1024 * 1024);
  return megabytes >= 1 ? `${megabytes.toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;
}
