import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import { radius, elevation } from '../../styles/tokens';
import { TabSectionHeading } from './TabScreenUi';

interface ProgressCardProps {
  title: string;
  badge?: string;
  children: React.ReactNode;
  theme?: 'primary' | 'blue';
  accentColor?: string;
}

export default function ProgressCard({
  title,
  badge,
  children,
  theme = 'primary',
  accentColor,
}: ProgressCardProps) {
  const { colors } = useTheme();
  const tint = theme === 'blue' ? colors.info : colors.primary;
  const tintMuted = theme === 'blue' ? colors.infoMuted : colors.primaryMuted;
  const accent = accentColor ?? tint;

  const styles = useMemo(
    () =>
      StyleSheet.create({
        card: {
          backgroundColor: colors.card,
          borderRadius: radius.xl,
          padding: 16,
          marginTop: 4,
          borderWidth: 1,
          borderColor: colors.divider,
          ...elevation.soft,
          shadowColor: colors.shadow,
        },
        badge: {
          paddingHorizontal: 10,
          paddingVertical: 4,
          borderRadius: radius.pill,
          backgroundColor: tintMuted,
        },
        badgeText: {
          fontSize: 11,
          fontWeight: '700',
          color: tint,
        },
      }),
    [colors, tint, tintMuted],
  );

  return (
    <View style={styles.card}>
      <TabSectionHeading
        title={title}
        accentColor={accent}
        right={
          badge ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          ) : undefined
        }
        style={{ marginTop: 0, marginBottom: 12 }}
      />
      {children}
    </View>
  );
}
