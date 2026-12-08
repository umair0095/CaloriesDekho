import React, { useMemo } from 'react';
import { View, Text, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import { radius, elevation, fonts } from '../../styles/tokens';
import type { ThemeColors } from '../../theme/themes';

export function createTabScreenStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screenGap: { gap: 12 },
    screenPaddingBottom: { paddingBottom: 108, paddingTop: 8 },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    headerTitle: {
      fontSize: 27,
      fontWeight: '700',
      fontFamily: fonts.serif,
      color: colors.text,
      letterSpacing: -0.6,
      lineHeight: 32,
      textTransform: 'capitalize',
    },
    headerSubtitle: {
      fontSize: 13,
      color: colors.textLight,
      marginTop: 4,
      lineHeight: 18,
      fontWeight: '500',
    },
    sectionHeadingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      marginTop: 6,
      marginBottom: 4,
      paddingHorizontal: 2,
    },
    sectionHeadingLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flex: 1,
      minWidth: 0,
    },
    sectionAccent: {
      width: 4,
      height: 18,
      borderRadius: 2,
    },
    sectionHeading: {
      fontSize: 17,
      fontWeight: '700',
      fontFamily: fonts.serif,
      color: colors.text,
      letterSpacing: -0.3,
      textTransform: 'capitalize',
    },
    softCard: {
      backgroundColor: colors.card,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.divider,
      padding: 16,
      overflow: 'hidden',
      ...elevation.soft,
      shadowColor: colors.shadow,
    },
    chipButton: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.divider,
    },
    groupLabel: {
      marginTop: 14,
      marginBottom: 8,
      color: colors.textLight,
      letterSpacing: 0.6,
      fontWeight: '600',
      fontSize: 11,
      textTransform: 'capitalize',
    },
    sectionEditBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: radius.pill,
      backgroundColor: colors.primaryMuted,
    },
    sectionEditText: {
      color: colors.primary,
      fontWeight: '700',
      fontSize: 12,
    },
  });
}

export type TabScreenStyles = ReturnType<typeof createTabScreenStyles>;

export function useTabScreenStyles() {
  const { colors } = useTheme();
  return useMemo(() => createTabScreenStyles(colors), [colors]);
}

export function TabScreenHeader({
  title,
  subtitle,
  right,
  style,
  capitalizeText = false,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  capitalizeText?: boolean;
}) {
  const tabStyles = useTabScreenStyles();
  const caseStyle = capitalizeText ? ({ textTransform: 'capitalize' } as const) : undefined;
  return (
    <View style={[tabStyles.headerRow, style]}>
      <View style={{ flex: 1, minWidth: 0, marginRight: right ? 12 : 0 }}>
        <Text style={[tabStyles.headerTitle, caseStyle]}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

export function TabSectionHeading({
  title,
  accentColor,
  right,
  style,
}: {
  title: string;
  accentColor: string;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const tabStyles = useTabScreenStyles();
  return (
    <View style={[tabStyles.sectionHeadingRow, style]}>
      <View style={tabStyles.sectionHeadingLeft}>
        <View style={[tabStyles.sectionAccent, { backgroundColor: accentColor }]} />
        <Text style={tabStyles.sectionHeading}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

export function TabSoftCard({
  children,
  style,
  noPadding,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  noPadding?: boolean;
}) {
  const tabStyles = useTabScreenStyles();
  return (
    <View style={[tabStyles.softCard, noPadding && { padding: 0 }, style]}>{children}</View>
  );
}
