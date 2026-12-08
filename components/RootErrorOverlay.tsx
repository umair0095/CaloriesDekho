import React, { useSyncExternalStore } from 'react';
import { Modal, View, StyleSheet, useWindowDimensions } from 'react-native';
import {
  clearErrorOverlay,
  getErrorOverlaySnapshot,
  subscribeErrorOverlay,
  type OverlayErrorPayload,
} from '../lib/errorOverlayStore';
import AppErrorScreen from './AppErrorScreen';
import { useTheme } from '../theme/useTheme';

function subscribe(cb: () => void) {
  return subscribeErrorOverlay(cb);
}

function getSnapshot(): OverlayErrorPayload | null {
  return getErrorOverlaySnapshot();
}

export default function RootErrorOverlay() {
  const error = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const { colors } = useTheme();
  const { height } = useWindowDimensions();

  if (!error) return null;

  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={clearErrorOverlay}>
      <View style={[styles.wrap, { backgroundColor: colors.card ?? '#fafafa', minHeight: height }]}>
        <AppErrorScreen
          error={{
            refCode: error.refCode,
            title: error.title,
            message: error.message,
            detail: error.detail,
          }}
          onRetry={() => clearErrorOverlay()}
          retryLabel="Dismiss"
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
  },
});
