/**
 * Builds a stable, URL-safe identifier from a human-readable name.
 * Used so seed imports are idempotent: the same name always yields the same id.
 */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
