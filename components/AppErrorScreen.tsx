import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import SmoothScrollView from './ui/SmoothScrollView';
import Icon from './Icon';
import type { FormattedAppError } from '../lib/formatAppError';

type Props = {
  error: FormattedAppError;
  onRetry?: () => void;
  retryLabel?: string;
};

export default function AppErrorScreen({ error, onRetry, retryLabel = 'Try again' }: Props) {
  const showTech = typeof __DEV__ !== 'undefined' && __DEV__;

  return (
    <View style={styles.root}>
      <SmoothScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.iconWrap}>
          <Icon name="warning" size={56} color="#c62828" />
        </View>
        <Text style={styles.title}>{error.title}</Text>
        <Text style={styles.body}>{error.message}</Text>
        <View style={styles.codeBox}>
          <Text style={styles.codeLabel}>Reference</Text>
          <Text style={styles.code}>{error.refCode}</Text>
        </View>
        {showTech ? (
          <View style={styles.techBox}>
            <Text style={styles.techTitle}>Details (dev)</Text>
            <Text style={styles.techText}>{error.detail}</Text>
          </View>
        ) : null}
        {onRetry ? (
          <TouchableOpacity style={styles.button} onPress={onRetry} activeOpacity={0.88}>
            <Text style={styles.buttonText}>{retryLabel}</Text>
          </TouchableOpacity>
        ) : null}
      </SmoothScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#fafafa',
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingBottom: 32,
  },
  iconWrap: {
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    color: '#111',
    marginBottom: 8,
  },
  body: {
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
    color: '#444',
    marginBottom: 20,
  },
  codeBox: {
    alignSelf: 'center',
    backgroundColor: '#eee',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginBottom: 16,
  },
  codeLabel: {
    fontSize: 11,
    color: '#666',
    textAlign: 'center',
    marginBottom: 4,
    letterSpacing: 0.6,
  },
  code: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  techBox: {
    marginBottom: 20,
    padding: 12,
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  techTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
    color: '#333',
  },
  techText: {
    fontSize: 12,
    color: '#555',
  },
  button: {
    backgroundColor: '#1976d2',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 12,
    alignItems: 'center',
    alignSelf: 'center',
    minWidth: 200,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
