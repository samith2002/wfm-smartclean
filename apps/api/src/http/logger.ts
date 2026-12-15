type Severity = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR';

/** Writes one JSON line per entry, in the shape Cloud Logging parses natively. */
export function log(
  severity: Severity,
  message: string,
  fields: Record<string, unknown> = {},
): void {
  const line = JSON.stringify({ severity, message, ...fields });
  if (severity === 'ERROR') {
    console.error(line);
  } else {
    console.log(line);
  }
}
