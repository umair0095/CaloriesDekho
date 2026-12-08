import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { startDeviceStepWatch } from '../services/deviceStepSyncService';

export function useDeviceStepSync(enabled: boolean, onSynced?: () => void): void {
  const onSyncedRef = useRef(onSynced);
  onSyncedRef.current = onSynced;

  useEffect(() => {
    if (!enabled || Platform.OS === 'web') return;

    return startDeviceStepWatch(() => {
      onSyncedRef.current?.();
    });
  }, [enabled]);
}
