import { reportError } from '../lib/observability/telemetry';

export function makeRefCode(): string {
  const t = Date.now().toString(36);
  const r = Math.random().toString(36).slice(2, 6);
  return `CD-${t}-${r}`;
}

export function reportIssue(
  refCode: string,
  context: string,
  error: unknown,
  options?: { userId?: string | null },
): void {
  const msg = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;
  const line = `[CaloriesDekho] ${refCode} ${context}: ${msg}`;
  try {
    console.error(line);
    if (stack && typeof __DEV__ !== 'undefined' && __DEV__) {
      console.error(stack);
    }
  } catch {
    /* ignore */
  }

  reportError({
    refCode,
    context,
    message: msg,
    stack,
    userId: options?.userId ?? null,
    error,
  });
}
