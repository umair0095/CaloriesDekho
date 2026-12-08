import React, { useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Pressable,
  Platform,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { radius, elevation } from '../../styles/tokens';
import type { ThemeColors } from '../../theme/themes';
import type { User } from '../../types';
import Icon from '../Icon';
import { TabSectionHeading } from '../ui/TabScreenUi';
import { hapticSelection } from '../../utils/haptics';

const HERO_BG = '#1C1C1E';
const HERO_GOLD = '#D4A017';
const HERO_AVATAR_GRADIENT = ['#FAF3E3', '#E8D4A8'] as const;
const HERO_AVATAR_TEXT = '#2A1F14';

function AccountHeroGeometricPattern() {
  const tiles = useMemo(() => {
    const items: { key: string; left: number; top: number }[] = [];
    for (let row = 0; row < 7; row += 1) {
      for (let col = 0; col < 10; col += 1) {
        items.push({
          key: `${row}-${col}`,
          left: col * 26 - 6,
          top: row * 26 - 6,
        });
      }
    }
    return items;
  }, []);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {tiles.map((tile) => (
        <View
          key={tile.key}
          style={{
            position: 'absolute',
            left: tile.left,
            top: tile.top,
            width: 11,
            height: 11,
            borderWidth: 1,
            borderColor: 'rgba(212, 160, 23, 0.11)',
            transform: [{ rotate: '45deg' }],
          }}
        />
      ))}
    </View>
  );
}

function createUiStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screenGap: { gap: 12 },
    heroCard: {
      borderRadius: radius.xl,
      overflow: 'hidden',
      backgroundColor: HERO_BG,
      ...elevation.medium,
      shadowColor: colors.shadow,
    },
    heroInner: {
      paddingHorizontal: 18,
      paddingTop: 20,
      paddingBottom: 16,
    },
    heroProfileRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
    },
    heroAvatar: {
      width: 64,
      height: 64,
      borderRadius: 32,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    heroAvatarText: {
      fontSize: 28,
      fontWeight: '700',
      color: HERO_AVATAR_TEXT,
      fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: undefined }),
    },
    heroName: {
      fontSize: 22,
      fontWeight: '800',
      color: '#FFFFFF',
      letterSpacing: -0.4,
    },
    heroEmail: {
      fontSize: 13,
      color: 'rgba(255,255,255,0.82)',
      marginTop: 3,
    },
    heroActivityLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      marginTop: 10,
    },
    heroActivityText: {
      fontSize: 13,
      fontWeight: '600',
      color: 'rgba(255,255,255,0.95)',
    },
    heroDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: 'rgba(255,255,255,0.1)',
      marginTop: 18,
    },
    heroStatusBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingVertical: 14,
    },
    heroMemberRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    heroMemberIcon: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: 'rgba(0,0,0,0.35)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroMemberLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: HERO_GOLD,
    },
    heroOfferRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    heroOfferPill: {
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: 'rgba(212, 160, 23, 0.55)',
    },
    heroOfferText: {
      fontSize: 12,
      fontWeight: '600',
      color: '#FFFFFF',
    },
    quickGrid: {
      flexDirection: 'row',
      gap: 10,
    },
    quickTile: {
      flex: 1,
      backgroundColor: colors.card,
      borderRadius: radius.xl,
      paddingVertical: 18,
      paddingHorizontal: 12,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.divider,
      ...elevation.soft,
      shadowColor: colors.shadow,
    },
    quickTileIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 10,
    },
    quickTileLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    menuCard: {
      backgroundColor: colors.card,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.divider,
      overflow: 'hidden',
      ...elevation.soft,
      shadowColor: colors.shadow,
    },
    menuRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 15,
      paddingHorizontal: 16,
    },
    menuRowBorder: {
      borderTopWidth: 1,
      borderTopColor: colors.divider,
    },
    menuIcon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 14,
    },
    menuLabel: {
      flex: 1,
      fontSize: 15,
      fontWeight: '600',
      color: colors.text,
    },
    menuTextWrap: {
      flex: 1,
    },
    menuLabelStacked: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.text,
    },
    menuSubLabel: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
      lineHeight: 16,
    },
    statusPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.pill,
      marginRight: 8,
    },
    statusPillText: {
      fontSize: 11,
      fontWeight: '700',
    },
    actionButtonCard: {
      backgroundColor: colors.card,
      borderRadius: radius.xl,
      paddingHorizontal: 14,
      paddingVertical: 4,
      borderWidth: 1,
      borderColor: colors.divider,
      overflow: 'hidden',
      ...elevation.soft,
      shadowColor: colors.shadow,
    },
    footerNote: {
      fontSize: 12,
      color: colors.textLight,
      textAlign: 'center',
      lineHeight: 18,
      paddingHorizontal: 12,
    },
  });
}

export function AccountProfileHero({
  user,
  colors,
  onViewActivity,
  memberLabel = 'Member',
  offerLabel,
  onOfferPress,
}: {
  user: User;
  colors: ThemeColors;
  onViewActivity?: () => void;
  memberLabel?: string;
  offerLabel?: string;
  onOfferPress?: () => void;
}) {
  const styles = useMemo(() => createUiStyles(colors), [colors]);
  const initial = user.name?.trim().charAt(0).toUpperCase() ?? '';
  const showOffer = Boolean(offerLabel && onOfferPress);

  return (
    <View style={styles.heroCard}>
      <AccountHeroGeometricPattern />
      <View style={styles.heroInner}>
        <View style={styles.heroProfileRow}>
          <View style={styles.heroAvatar}>
            <LinearGradient
              colors={[...HERO_AVATAR_GRADIENT]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            {initial ? (
              <Text style={styles.heroAvatarText}>{initial}</Text>
            ) : (
              <Icon name="person-outline" size={28} color={HERO_AVATAR_TEXT} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroName} numberOfLines={1}>
              {user.name || 'Your Profile'}
            </Text>
            <Text style={styles.heroEmail} numberOfLines={1}>
              {user.email || 'Add your email'}
            </Text>
            {onViewActivity ? (
              <TouchableOpacity
                style={styles.heroActivityLink}
                onPress={() => {
                  void hapticSelection();
                  onViewActivity();
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.heroActivityText}>View activity</Text>
                <Icon name="play" size={11} color="rgba(255,255,255,0.95)" />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </View>
      <View style={styles.heroDivider} />
      <View style={styles.heroStatusBar}>
        <View style={styles.heroMemberRow}>
          <View style={styles.heroMemberIcon}>
            <MaterialCommunityIcons name="crown" size={11} color={HERO_GOLD} />
          </View>
          <Text style={styles.heroMemberLabel}>{memberLabel}</Text>
        </View>
        {showOffer ? (
          <TouchableOpacity
            style={styles.heroOfferRow}
            onPress={() => {
              void hapticSelection();
              onOfferPress?.();
            }}
            activeOpacity={0.85}
          >
            <View style={styles.heroOfferPill}>
              <Text style={styles.heroOfferText}>{offerLabel}</Text>
            </View>
            <Icon name="chevron-forward" size={14} color={HERO_GOLD} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

export function AccountQuickActions({
  colors,
  actions,
}: {
  colors: ThemeColors;
  actions: { icon: string; label: string; iconBg: string; iconColor: string; onPress: () => void }[];
}) {
  const styles = useMemo(() => createUiStyles(colors), [colors]);
  return (
    <View style={styles.quickGrid}>
      {actions.map((action) => (
        <TouchableOpacity
          key={action.label}
          style={styles.quickTile}
          onPress={() => {
            void hapticSelection();
            action.onPress();
          }}
          activeOpacity={0.88}
        >
          <View style={[styles.quickTileIcon, { backgroundColor: action.iconBg }]}>
            <Icon name={action.icon as 'heart-outline'} size={22} color={action.iconColor} />
          </View>
          <Text style={styles.quickTileLabel}>{action.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

export function AccountMenuRow({
  colors,
  icon,
  label,
  badge,
  badgeBg,
  badgeColor,
  onPress,
  style,
}: {
  colors: ThemeColors;
  icon: string;
  label: string;
  badge?: string;
  badgeBg?: string;
  badgeColor?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useMemo(() => createUiStyles(colors), [colors]);
  const inner = (
    <>
      <View style={styles.menuIcon}>
        <Icon name={icon as 'person-outline'} size={18} color={colors.textSecondary} />
      </View>
      <Text style={styles.menuLabel}>{label}</Text>
      {badge ? (
        <View style={[styles.statusPill, { backgroundColor: badgeBg ?? colors.surface }]}>
          <Text style={[styles.statusPillText, { color: badgeColor ?? colors.textSecondary }]}>
            {badge}
          </Text>
        </View>
      ) : null}
      {onPress ? <Icon name="chevron-forward-outline" size={18} color={colors.textMuted} /> : null}
    </>
  );

  if (!onPress) {
    return (
      <View style={[styles.menuCard, style]}>
        <View style={styles.menuRow}>{inner}</View>
      </View>
    );
  }

  return (
    <Pressable
      style={({ pressed }) => [styles.menuCard, style, pressed && { opacity: 0.92 }]}
      onPress={() => {
        void hapticSelection();
        onPress();
      }}
    >
      <View style={styles.menuRow}>{inner}</View>
    </Pressable>
  );
}

export type AccountMenuGroupItem = {
  key: string;
  icon: string;
  label: string;
  subtitle?: string;
  badge?: string;
  badgeBg?: string;
  badgeColor?: string;
  onPress?: () => void;
};

export function AccountMenuGroup({
  colors,
  title,
  accentColor,
  items,
}: {
  colors: ThemeColors;
  title: string;
  accentColor: string;
  items: AccountMenuGroupItem[];
}) {
  const styles = useMemo(() => createUiStyles(colors), [colors]);

  return (
    <View>
      <TabSectionHeading title={title} accentColor={accentColor} />
      <View style={styles.menuCard}>
        {items.map((item, index) => (
          <Pressable
            key={item.key}
            style={({ pressed }) => [
              styles.menuRow,
              index > 0 && styles.menuRowBorder,
              pressed && item.onPress && { opacity: 0.92 },
            ]}
            onPress={
              item.onPress
                ? () => {
                    void hapticSelection();
                    item.onPress?.();
                  }
                : undefined
            }
            disabled={!item.onPress}
          >
            <View style={styles.menuIcon}>
              <Icon name={item.icon as 'person-outline'} size={18} color={colors.textSecondary} />
            </View>
            {item.subtitle ? (
              <View style={styles.menuTextWrap}>
                <Text style={styles.menuLabelStacked}>{item.label}</Text>
                <Text style={styles.menuSubLabel}>{item.subtitle}</Text>
              </View>
            ) : (
              <Text style={styles.menuLabel}>{item.label}</Text>
            )}
            {item.badge ? (
              <View style={[styles.statusPill, { backgroundColor: item.badgeBg ?? colors.surface }]}>
                <Text style={[styles.statusPillText, { color: item.badgeColor ?? colors.textSecondary }]}>
                  {item.badge}
                </Text>
              </View>
            ) : null}
            {item.onPress ? (
              <Icon name="chevron-forward-outline" size={18} color={colors.textMuted} />
            ) : null}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function accountUiStyles(colors: ThemeColors) {
  return createUiStyles(colors);
}
