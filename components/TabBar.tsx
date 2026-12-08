import React, { useMemo } from 'react';
import { View, Pressable, StyleSheet, Text } from 'react-native';
import Icon, { IconProps } from './Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hapticSelection } from '../utils/haptics';
import { useSupabaseAuth } from '../hooks/useSupabaseAuth';
import { InboxService } from '../services/inboxService';
import { paper, paperFont, usePaperTheme } from './paper/paperTheme';
import { usePaperFonts } from './paper/usePaperFonts';

interface TabBarProps {
  activeTab: string;
  onTabPress: (tab: string) => void;
  /** Bumped when inbox data changes on the server (Realtime); refreshes Community unread badge. */
  inboxRealtimeSignal?: number;
}

export default function TabBar({ activeTab, onTabPress, inboxRealtimeSignal = 0 }: TabBarProps) {
  usePaperTheme();
  const colors = {
    card: paper.surface,
    divider: paper.border,
    primary: paper.accent,
    background: '#FFFFFF',
    textMuted: paper.muted5,
    error: paper.destructive,
  };
  const ready = usePaperFonts();
  const tabFont = ready ? paperFont.tab : undefined;
  const insets = useSafeAreaInsets();
  const { user } = useSupabaseAuth();
  const [communityUnread, setCommunityUnread] = React.useState(0);
  React.useEffect(() => {
    let cancelled = false;
    if (!user?.id) {
      setCommunityUnread(0);
      return;
    }
    void InboxService.getUnreadCount(user.id).then((c) => {
      if (!cancelled) setCommunityUnread(c);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id, inboxRealtimeSignal]);
  const styles = useMemo(() => StyleSheet.create({
    container: {
      position: 'absolute',
      left: 16,
      right: 16,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: 26,
      paddingVertical: 5,
      paddingHorizontal: 6,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.divider,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.14,
      shadowRadius: 18,
      elevation: 14,
    },
    tab: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 3,
    },
    iconContainer: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'transparent',
      borderWidth: 2,
      borderColor: 'transparent',
    },
    iconContainerActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.25,
      shadowRadius: 6,
      elevation: 4,
    },
    tabLabel: {
      fontSize: 10,
      marginTop: 3,
      color: colors.textMuted,
      fontFamily: tabFont,
      letterSpacing: 0.1,
    },
    tabLabelActive: {
      color: colors.primary,
    },
    badgeDot: {
      position: 'absolute',
      top: -1,
      right: -2,
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.error,
      borderWidth: 2,
      borderColor: colors.card,
    },
    addTabWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    addButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.40,
      shadowRadius: 10,
      elevation: 8,
    },
    addButtonActive: {
      backgroundColor: colors.primary,
    },
  }), [colors]);
  const tabs: { key: string; label: string; icon: IconProps['name']; activeIcon: IconProps['name']; }[] = [
    { key: 'daily', label: 'Daily', icon: 'calendar-outline', activeIcon: 'calendar' },
    { key: 'progress', label: 'Progress', icon: 'trending-up-outline', activeIcon: 'trending-up' },
    { key: 'add', label: 'Add', icon: 'add', activeIcon: 'add' },
    { key: 'community', label: 'Community', icon: 'people-outline', activeIcon: 'people' },
    { key: 'account', label: 'Account', icon: 'person-outline', activeIcon: 'person' },
  ];

  return (
    <View style={[styles.container, { bottom: Math.max(insets.bottom, 12) }]}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;

        if (tab.key === 'add') {
          return (
            <Pressable
              key={tab.key}
              style={({ pressed }) => [styles.addTabWrap, { transform: [{ scale: pressed ? 0.93 : 1 }] }]}
              onPress={() => {
                void hapticSelection();
                onTabPress(tab.key);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${tab.label} tab`}
            >
              <View style={[styles.addButton, isActive && styles.addButtonActive]}>
                <Icon name="add" size={20} color="#FFFFFF" />
              </View>
            </Pressable>
          );
        }

        return (
          <Pressable
            key={tab.key}
            style={({ pressed }) => [
              styles.tab,
              { transform: [{ scale: pressed ? 0.95 : 1 }] },
            ]}
            onPress={() => {
              void hapticSelection();
              onTabPress(tab.key);
            }}
            accessibilityRole="button"
            accessibilityLabel={`${tab.label} tab`}
          >
            <View style={[styles.iconContainer, isActive && styles.iconContainerActive]}>
              <Icon
                name={isActive ? tab.activeIcon : tab.icon}
                size={16}
                color={isActive ? colors.background : colors.textMuted}
              />
              {tab.key === 'community' && communityUnread > 0 ? <View style={styles.badgeDot} /> : null}
            </View>
            <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]} numberOfLines={1}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
