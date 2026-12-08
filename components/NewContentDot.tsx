import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors } from '../styles/commonStyles';

interface NewContentDotProps {
  visible: boolean;
  size?: number;
}

export default function NewContentDot({ visible, size = 8 }: NewContentDotProps) {
  if (!visible) return null;

  return (
    <View
      style={[
        styles.dot,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  dot: {
    backgroundColor: '#22C55E',
    position: 'absolute',
    top: -2,
    right: -10,
  },
});
