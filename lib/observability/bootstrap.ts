import { initSentry } from './sentry';
import { initFirebase } from './firebase';

let bootstrapped = false;

/** Call once at app root before rendering user-facing UI. */
export function bootstrapObservability(): void {
  if (bootstrapped) return;
  bootstrapped = true;
  initSentry();
  initFirebase();
}
