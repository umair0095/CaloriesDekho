import { useEffect, useState } from 'react';
import { isOnline, subscribeConnectivity } from '../services/connectivityService';

/**
 * Reactive online/offline flag backed by the app's connectivity monitor.
 * Use to gate UI (e.g. hide search, show an offline hint) without making
 * any network calls.
 */
export function useOnline(): boolean {
  const [online, setOnline] = useState<boolean>(() => isOnline());
  useEffect(() => subscribeConnectivity(setOnline), []);
  return online;
}
