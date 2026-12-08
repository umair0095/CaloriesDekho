import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Icon from '../components/Icon';
import { AUTH } from './authTheme';
import { hapticSelection } from '../utils/haptics';

interface AuthHeroScreenProps {
  /** Ionicons name shown in the glowing tile up top. */
  icon: string;
  /** Rendered uppercase, huge and centered (use \n for a manual break). */
  title: string;
  body: string;
  /** Optional extra content between body and buttons (e.g. links). */
  children?: React.ReactNode;
  primaryLabel: string;
  onPrimary: () => void;
  primaryBusy?: boolean;
  secondaryLabel?: string;
  onSecondary?: () => void;
  onBack?: () => void;
}

/**
 * Revolut-style full-bleed hero screen: back arrow, a large icon tile, a huge
 * centered uppercase title, muted body copy, and pinned white primary + frosted
 * secondary buttons. Used for consent / permission moments (TOS, notifications).
 */
export default function AuthHeroScreen({
  icon,
  title,
  body,
  children,
  primaryLabel,
  onPrimary,
  primaryBusy = false,
  secondaryLabel,
  onSecondary,
  onBack,
}: AuthHeroScreenProps) {
  const fade = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 460, useNativeDriver: true }),
      Animated.spring(lift, { toValue: 0, friction: 8, tension: 60, useNativeDriver: true }),
    ]).start();
  }, [fade, lift]);

  const press = (fn?: () => void) => () => {
    if (!fn) return;
    void hapticSelection();
    fn();
  };

  return (
    <LinearGradient colors={AUTH.gradient} style={{ flex: 1 }}>
      <SafeAreaView style={s.safe} edges={['top', 'bottom', 'left', 'right']}>
        <View style={s.navRow}>
          {onBack ? (
            <TouchableOpacity
              onPress={press(onBack)}
              style={s.backBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Icon name="arrow-back" size={26} color={AUTH.text} />
            </TouchableOpacity>
          ) : (
            <View style={s.backBtn} />
          )}
        </View>

        <Animated.View style={[s.center, { opacity: fade, transform: [{ translateY: lift }] }]}>
          <View style={s.iconTile}>
            <Icon name={icon as 'notifications-outline'} size={40} color={AUTH.text} />
          </View>
          <Text style={s.title}>{title.toUpperCase()}</Text>
          <Text style={s.body}>{body}</Text>
          {children}
        </Animated.View>

        <View style={s.actions}>
          <TouchableOpacity
            style={[s.primaryBtn, primaryBusy && { opacity: 0.7 }]}
            onPress={press(onPrimary)}
            disabled={primaryBusy}
            activeOpacity={0.9}
            accessibilityRole="button"
          >
            {primaryBusy ? (
              <ActivityIndicator color={AUTH.primaryBtnText} />
            ) : (
              <Text style={s.primaryText}>{primaryLabel}</Text>
            )}
          </TouchableOpacity>
          {secondaryLabel && onSecondary ? (
            <TouchableOpacity style={s.secondaryBtn} onPress={press(onSecondary)} activeOpacity={0.85} accessibilityRole="button">
              <Text style={s.secondaryText}>{secondaryLabel}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: 24 },
  navRow: { height: 44, flexDirection: 'row', alignItems: 'center', marginLeft: -8 },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  iconTile: {
    width: 108,
    height: 108,
    borderRadius: 30,
    backgroundColor: AUTH.surfaceStrong,
    borderWidth: 1,
    borderColor: AUTH.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 40,
    shadowColor: AUTH.accent,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 24,
    elevation: 8,
  },
  title: {
    color: AUTH.text,
    fontSize: 38,
    lineHeight: 42,
    fontWeight: '900',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  body: {
    color: AUTH.textMuted,
    fontSize: 15.5,
    lineHeight: 23,
    textAlign: 'center',
    marginTop: 18,
    maxWidth: 330,
  },

  actions: { gap: 12, paddingBottom: 8 },
  primaryBtn: {
    height: 56,
    borderRadius: 28,
    backgroundColor: AUTH.primaryBtn,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: AUTH.primaryBtnText, fontSize: 17, fontWeight: '700' },
  secondaryBtn: {
    height: 56,
    borderRadius: 28,
    backgroundColor: AUTH.surfaceStrong,
    borderWidth: 1,
    borderColor: AUTH.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { color: AUTH.text, fontSize: 17, fontWeight: '700' },
});
