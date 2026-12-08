import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Icon from '../../components/Icon';
import { useTheme } from '../../theme/useTheme';

interface OnboardingCardProps {
  icon: string;
  title: string;
  subtitle: string;
}

export default function OnboardingCard({ icon, title, subtitle }: OnboardingCardProps) {
  const { colors } = useTheme();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        card: {
          borderRadius: 18,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.backgroundAlt,
          padding: 15,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.05,
          shadowRadius: 8,
          elevation: 1,
        },
        iconWrap: {
          width: 46,
          height: 46,
          borderRadius: 23,
          backgroundColor: colors.primaryMuted,
          alignItems: 'center',
          justifyContent: 'center',
        },
        title: {
          fontSize: 15,
          fontWeight: '700',
          color: colors.text,
          marginBottom: 2,
          textTransform: 'capitalize',
        },
        subtitle: {
          fontSize: 13,
          color: colors.textSecondary,
          lineHeight: 18,
        },
      }),
    [colors],
  );

  return (
    <View style={styles.card}>
      <View style={styles.iconWrap}>
        <Icon name={icon as any} size={22} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
    </View>
  );
}
