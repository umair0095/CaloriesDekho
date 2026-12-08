import type { FormattedAppError } from './formatAppError';

export type OverlayErrorPayload = FormattedAppError & {
  /** Original context string */
  context: string;
};

let payload: OverlayErrorPayload | null = null;
const listeners = new Set<() => void>();

export function subscribeErrorOverlay(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function getErrorOverlaySnapshot(): OverlayErrorPayload | null {
  return payload;
}

export function pushErrorOverlay(next: OverlayErrorPayload): void {
  payload = next;
  listeners.forEach((l) => l());
}

export function clearErrorOverlay(): void {
  payload = null;
  listeners.forEach((l) => l());
}
