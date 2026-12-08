import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import { radius } from '../../styles/tokens';
import Icon, { IconProps } from '../Icon';
import { PROGRESS_TITLE_CASE } from './progressTextStyles';

export const PROGRESS_CARD_RADIUS = 28;

export function progressCardShadow(shadowColor: string) {
  return {
    shadowColor,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3,
  };
}

type ProgressCardLayout = 'half' | 'full';
type ProgressValueSize = 'medium' | 'large';

export interface ProgressPanelCardProps {
  title: string;
  value: string;
  footer?: string;
  icon?: IconProps['name'];
  iconColor?: string;
  layout?: ProgressCardLayout;
  valueSize?: ProgressValueSize;
  /** Centered title layout; hides the “Log today” pill only. */
  minimal?: boolean;
  expanded?: boolean;
  onPress?: () => void;
  linkLabel?: string;
  onLinkPress?: () => void;
  onLogPress?: () => void;
  bottomDecoration?: React.ReactNode;
  children?: React.ReactNode;
}

export function ProgressPanelCard({
  title,
  value,
  footer,
  icon,
  iconColor,
  layout = 'half',
  valueSize = 'medium',
  minimal = false,
  expanded,
  onPress,
  linkLabel,
  onLinkPress,
  onLogPress,
  bottomDecoration,
  children,
}: ProgressPanelCardProps) {
  const { colors } = useTheme();
  const tint = iconColor ?? colors.primary;
  const interactive = !!(onPress || onLinkPress);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        card: {
          backgroundColor: colors.card,
          borderRadius: PROGRESS_CARD_RADIUS,
          paddingHorizontal: 16,
          paddingTop: 14,
          paddingBottom: 14,
          minHeight: layout === 'full' && valueSize === 'large' ? undefined : 132,
        },
        half: {
          flex: 1,
          minWidth: '46%',
        },
        full: {
          width: '100%',
        },
        header: {
          position: 'relative',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 20,
          marginBottom: minimal ? 10 : 0,
        },
        headerAction: {
          position: 'absolute',
          right: 0,
          top: 0,
          bottom: 0,
          justifyContent: 'center',
        },
        title: {
          fontSize: 13,
          fontWeight: '600',
          color: colors.text,
          letterSpacing: -0.2,
          textAlign: 'center',
          width: '100%',
          ...PROGRESS_TITLE_CASE,
        },
        link: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 2,
        },
        linkText: {
          fontSize: 12,
          fontWeight: '500',
          color: colors.textSecondary,
          ...PROGRESS_TITLE_CASE,
        },
        body: {
          justifyContent: 'center',
          alignItems: 'center',
          paddingVertical: minimal ? 4 : layout === 'full' && valueSize === 'large' ? 10 : 8,
          flexDirection: minimal ? 'column' : layout === 'full' && valueSize === 'large' ? 'row' : 'column',
          gap: minimal ? 0 : layout === 'full' && valueSize === 'large' ? 14 : 6,
          width: '100%',
        },
        iconWrap: {
          width: 46,
          height: 46,
          borderRadius: 14,
          backgroundColor: colors.surface,
          alignItems: 'center',
          justifyContent: 'center',
        },
        iconWrapTinted: {
          backgroundColor: `${tint}18`,
        },
        valueMedium: {
          fontSize: 24,
          fontWeight: '800',
          color: colors.text,
          letterSpacing: -0.6,
          textAlign: 'center',
          ...PROGRESS_TITLE_CASE,
        },
        valueLarge: {
          fontSize: 36,
          fontWeight: '800',
          color: colors.text,
          letterSpacing: -1.2,
          lineHeight: 40,
          ...PROGRESS_TITLE_CASE,
        },
        footer: {
          fontSize: 10,
          color: colors.textMuted,
          marginTop: 2,
          lineHeight: 14,
          textAlign: 'center',
          ...PROGRESS_TITLE_CASE,
        },
        logPill: {
          alignSelf: 'flex-start',
          marginTop: 8,
          paddingHorizontal: 12,
          paddingVertical: 6,
          borderRadius: radius.pill,
          backgroundColor: colors.surface,
        },
        logPillText: {
          fontSize: 10,
          fontWeight: '700',
          color: colors.text,
        },
        expandPanel: {
          marginTop: 12,
          paddingTop: 12,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.divider,
        },
      }),
    [colors, layout, valueSize, tint]
  );

  const layoutStyle: ViewStyle = layout === 'full' ? styles.full : styles.half;
  const valueStyle = valueSize === 'large' ? styles.valueLarge : styles.valueMedium;

  const headerRight = linkLabel && onLinkPress ? (
    <TouchableOpacity onPress={onLinkPress} activeOpacity={0.7} style={styles.link}>
      <Text style={styles.linkText}>{linkLabel}</Text>
      <Icon name="chevron-forward" size={14} color={colors.textSecondary} />
    </TouchableOpacity>
  ) : onPress ? (
    <Icon name="chevron-forward" size={14} color={colors.textSecondary} />
  ) : null;

  const showIcon = !!icon;
  const showFooter = !!footer;

  const bodyContent = (
    <>
      <View style={styles.body}>
        {showIcon ? (
          <View style={[styles.iconWrap, iconColor ? styles.iconWrapTinted : null]}>
            <Icon name={icon} size={22} color={tint} />
          </View>
        ) : null}
        <Text
          style={[
            valueStyle,
            minimal || (layout !== 'full' || valueSize !== 'large')
              ? { textAlign: 'center', width: '100%' }
              : { flex: 1 },
          ]}
          numberOfLines={valueSize === 'large' ? 1 : 2}
          adjustsFontSizeToFit={valueSize === 'medium'}
          minimumFontScale={0.65}
        >
          {value}
        </Text>
      </View>
      {showFooter ? (
        <Text style={styles.footer} numberOfLines={2}>
          {footer}
        </Text>
      ) : null}
    </>
  );

  return (
    <View
      style={[
        styles.card,
        layoutStyle,
        progressCardShadow(colors.shadow),
        expanded && { borderWidth: 1, borderColor: `${tint}44` },
      ]}
    >
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        {headerRight ? <View style={styles.headerAction}>{headerRight}</View> : null}
      </View>

      {onPress ? (
        <TouchableOpacity
          onPress={onPress}
          activeOpacity={0.9}
          accessibilityState={{ expanded }}
          accessibilityRole="button"
        >
          {bodyContent}
        </TouchableOpacity>
      ) : (
        bodyContent
      )}

      {bottomDecoration}
      {onLogPress && !minimal ? (
        <TouchableOpacity onPress={onLogPress} activeOpacity={0.85} style={styles.logPill}>
          <Text style={styles.logPillText}>Log today</Text>
        </TouchableOpacity>
      ) : null}
      {expanded && children ? <View style={styles.expandPanel}>{children}</View> : null}
    </View>
  );
}

interface ProgressGoalHeroCardProps {
  pct: number | null;
  subtitle?: string;
  icon?: IconProps['name'];
  iconColor?: string;
  linkLabel?: string;
  onLinkPress?: () => void;
}

export function ProgressGoalHeroCard({
  pct,
  subtitle,
  icon = 'trending-up-outline',
  iconColor,
  linkLabel,
  onLinkPress,
}: ProgressGoalHeroCardProps) {
  const { colors } = useTheme();
  const barFillPct = pct != null ? Math.min(100, Math.max(0, pct)) : 0;
  const fillColor =
    pct == null
      ? colors.textMuted
      : pct < 0
        ? colors.warning
        : pct >= 100
          ? colors.success
          : pct >= 50
            ? colors.primary
            : colors.info;

  const bar = (
    <View
      style={{
        height: 10,
        borderRadius: 999,
        backgroundColor: colors.surface,
        overflow: 'hidden',
        marginTop: 4,
        width: '100%',
      }}
    >
      <View
        style={{
          height: '100%',
          width: `${barFillPct}%`,
          borderRadius: 999,
          backgroundColor: fillColor,
        }}
      />
    </View>
  );

  return (
    <ProgressPanelCard
      title="Goal progress"
      value={pct != null ? `${pct}%` : '—'}
      footer={subtitle}
      icon={icon}
      iconColor={iconColor ?? colors.primary}
      layout="full"
      valueSize="large"
      linkLabel={linkLabel}
      onLinkPress={onLinkPress}
      bottomDecoration={bar}
    />
  );
}

/** @deprecated Use ProgressPanelCard */
export function ProgressGridTile(props: ProgressPanelCardProps) {
  return <ProgressPanelCard layout="half" {...props} />;
}

export function ProgressGridRow({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: 10 }}>{children}</View>;
}

export function ProgressWeekPanel({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderRadius: PROGRESS_CARD_RADIUS,
        padding: 14,
        marginTop: 10,
        ...progressCardShadow(colors.shadow),
      }}
    >
      {children}
    </View>
  );
}
