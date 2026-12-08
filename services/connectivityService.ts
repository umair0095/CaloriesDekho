import { AppState, type AppStateStatus } from 'react-native';
import logger from '../utils/logger';

type Listener = (online: boolean) => void;

let online = true;
let started = false;
const listeners = new Set<Listener>();

function setOnline(next: boolean) {
  if (online === next) return;
  online = next;
  listeners.forEach((fn) => {
    try {
      fn(next);
    } catch (e) {
      logger.warn('connectivity listener error:', e);
    }
  });
}

/**
 * Subscribes to network state. Uses @react-native-community/netinfo when available.
 */
export function startConnectivityMonitoring(): () => void {
  if (started) {
    return () => {};
  }
  started = true;

  let netUnsub: (() => void) | null = null;
  let appSub: { remove: () => void } | null = null;

  void (async () => {
    try {
      const NetInfo = await import('@react-native-community/netinfo');
      netUnsub = NetInfo.addEventListener((state) => {
        const reachable =
          state.isConnected === true &&
          (state.isInternetReachable === null || state.isInternetReachable === true);
        setOnline(reachable);
      });
      const state = await NetInfo.fetch();
      const reachable =
        state.isConnected === true &&
        (state.isInternetReachable === null || state.isInternetReachable === true);
      setOnline(reachable);
    } catch (e) {
      logger.warn('NetInfo unavailable, assuming online:', e);
      setOnline(true);
    }
  })();

  appSub = AppState.addEventListener('change', (status: AppStateStatus) => {
    if (status === 'active') {
      void import('@react-native-community/netinfo')
        .then((NetInfo) => NetInfo.fetch())
        .then((state) => {
          const reachable =
            state.isConnected === true &&
            (state.isInternetReachable === null || state.isInternetReachable === true);
          setOnline(reachable);
        })
        .catch(() => {});
    }
  });

  return () => {
    netUnsub?.();
    appSub?.remove();
    started = false;
    listeners.clear();
  };
}

export function isOnline(): boolean {
  return online;
}

export function subscribeConnectivity(listener: Listener): () => void {
  listeners.add(listener);
  listener(online);
  return () => listeners.delete(listener);
}
