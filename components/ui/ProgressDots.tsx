import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors } from '../../styles/commonStyles';

interface ProgressDotsProps {
  total: number;
  activeIndex: number;
}

export default function ProgressDots({ total, activeIndex }: ProgressDotsProps) {
  return (
    <View style={styles.row} accessibilityRole="progressbar" accessibilityLabel={`Step ${activeIndex + 1} of ${total}`}>
      {Array.from({ length: total }).map((_, index) => (
        <View key={index} style={[styles.dot, activeIndex === index && styles.dotActive]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  dotActive: {
    width: 22,
    borderRadius: 6,
    backgroundColor: colors.primary,
  },
});
