import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import SmoothScrollView from './ui/SmoothScrollView';
import ScreenHeader from './ui/ScreenHeader';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../styles/commonStyles';
import { radius, spacing } from '../styles/tokens';
import Icon from './Icon';
import Constants from 'expo-constants';
import { hapticSelection } from '../utils/haptics';


interface AboutAppProps {
  onBack: () => void;
  onShowPrivacyPolicy?: () => void;
  onShowTermsOfService?: () => void;
}

const appVersion = Constants.expoConfig?.version ?? '1.0.0';

const STATS = [
  { icon: 'restaurant-outline', value: '500+', label: 'Foods', color: colors.primary },
  { icon: 'people-outline',     value: '100%',   label: 'Pakistani', color: colors.info },
  { icon: 'code-slash-outline', value: `v${appVersion}`, label: 'Version', color: colors.accent },
  { icon: 'heart-outline',      value: 'Free',   label: 'Core', color: colors.heart },
];

const FEATURES = [
  { icon: 'nutrition-outline',   text: 'Local Pakistani food database with accurate macros',  color: colors.success },
  { icon: 'bar-chart-outline',   text: 'Daily calorie & macro tracking with goals',           color: colors.info },
  { icon: 'trending-up-outline', text: 'Weight trend logging and progress analytics',         color: colors.accent },
  { icon: 'flash-outline',       text: 'Quick-add and manual entry for any meal',             color: colors.warning },
  { icon: 'people-outline',      text: 'Community tips, videos & myth busters',            color: colors.chart5 },
  { icon: 'shield-outline',      text: 'Your data stays private — never sold or shared',      color: colors.primary },
];

const TECH = [
  { label: 'Framework',  value: 'React Native (Expo)' },
  { label: 'Backend',    value: 'Supabase' },
  { label: 'Platform',   value: 'iOS & Android' },
  { label: 'Country',    value: 'Pakistan' },
  { label: 'Founded',    value: '2024' },
  { label: 'Version',    value: `v${appVersion}` },
];

export default function AboutApp({ onBack, onShowPrivacyPolicy, onShowTermsOfService }: AboutAppProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <ScreenHeader
        title="About CaloriesDekho"
        onBack={onBack}
        style={{ paddingTop: insets.top + spacing.sm, paddingBottom: spacing.xs }}
      />

      <SmoothScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: spacing.xxl + insets.bottom }]}
      >
        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.heroLogoRing}>
            <Icon name="restaurant" size={40} color="#fff" />
          </View>
          <Text style={styles.heroName}>CaloriesDekho</Text>
          <Text style={styles.heroTagline}>Nutrition tracking built for Pakistan</Text>
          <View style={styles.heroPill}>
            <Icon name="location-outline" size={12} color="rgba(255,255,255,0.7)" />
            <Text style={styles.heroPillText}>Karachi, Pakistan · v{appVersion}</Text>
          </View>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          {STATS.map(s => (
            <View key={s.label} style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: `${s.color}14` }]}>
                <Icon name={s.icon as any} size={16} color={s.color} />
              </View>
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Mission */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardHeaderIcon, { backgroundColor: colors.accentMuted }]}>
              <Icon name="flag-outline" size={15} color={colors.accent} />
            </View>
            <Text style={styles.cardTitle}>Our Mission</Text>
          </View>
          <Text style={styles.bodyText}>
            CaloriesDekho exists to make nutrition tracking simple, local, and accessible for every
            Pakistani — whether you're eating at home, at a dhaba, or somewhere in between.
          </Text>
          <View style={styles.highlight}>
            <Icon name="bulb-outline" size={15} color={colors.accent} />
            <Text style={styles.highlightText}>
              Built without external funding — a free tool made to help the community
              eat and track a little better.
            </Text>
          </View>
        </View>

        {/* Features */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardHeaderIcon, { backgroundColor: colors.primaryMuted }]}>
              <Icon name="apps-outline" size={15} color={colors.primary} />
            </View>
            <Text style={styles.cardTitle}>What CaloriesDekho Does</Text>
          </View>
          <View style={styles.featureList}>
            {FEATURES.map(f => (
              <View key={f.text} style={styles.featureRow}>
                <View style={[styles.featureIcon, { backgroundColor: `${f.color}14` }]}>
                  <Icon name={f.icon as any} size={14} color={f.color} />
                </View>
                <Text style={styles.featureText}>{f.text}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* App Info */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardHeaderIcon, { backgroundColor: colors.infoMuted }]}>
              <Icon name="information-circle-outline" size={15} color={colors.info} />
            </View>
            <Text style={styles.cardTitle}>App Info</Text>
          </View>
          <View style={styles.techTable}>
            {TECH.map((t, i) => (
              <View key={t.label} style={[styles.techRow, i < TECH.length - 1 && styles.techRowBorder]}>
                <Text style={styles.techLabel}>{t.label}</Text>
                <Text style={styles.techValue}>{t.value}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Contact */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardHeaderIcon, { backgroundColor: colors.successMuted }]}>
              <Icon name="mail-outline" size={15} color={colors.success} />
            </View>
            <Text style={styles.cardTitle}>Get in Touch</Text>
          </View>
          <Text style={styles.bodyText}>
            Questions, feedback, dish requests, or just want to say hi — reach out any time.
          </Text>
          <View style={styles.contactCard}>
            <View style={styles.contactRow}>
              <View style={[styles.contactIcon, { backgroundColor: colors.primaryMuted }]}>
                <Icon name="mail-outline" size={15} color={colors.primary} />
              </View>
              <Text style={styles.contactText} selectable>caloriesdekho@gmail.com</Text>
            </View>
            <View style={styles.contactDivider} />
            <View style={styles.contactRow}>
              <View style={[styles.contactIcon, { backgroundColor: colors.successMuted }]}>
                <Icon name="logo-whatsapp" size={15} color={colors.success} />
              </View>
              <Text style={styles.contactText} selectable>03XXXXXXXXX</Text>
            </View>
          </View>
        </View>

        {/* Legal */}
        {(onShowPrivacyPolicy || onShowTermsOfService) && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={[styles.cardHeaderIcon, { backgroundColor: colors.primaryMuted }]}>
                <Icon name="shield-checkmark-outline" size={15} color={colors.primary} />
              </View>
              <Text style={styles.cardTitle}>Legal</Text>
            </View>
            {onShowPrivacyPolicy && (
              <TouchableOpacity style={styles.legalRow} onPress={onShowPrivacyPolicy} activeOpacity={0.7}>
                <View style={[styles.legalIcon, { backgroundColor: colors.infoMuted }]}>
                  <Icon name="lock-closed-outline" size={14} color={colors.info} />
                </View>
                <Text style={styles.legalRowText}>Privacy Policy</Text>
                <Icon name="chevron-forward" size={15} color={colors.textMuted} />
              </TouchableOpacity>
            )}
            {onShowTermsOfService && (
              <TouchableOpacity style={styles.legalRow} onPress={onShowTermsOfService} activeOpacity={0.7}>
                <View style={[styles.legalIcon, { backgroundColor: colors.accentMuted }]}>
                  <Icon name="document-text-outline" size={14} color={colors.accent} />
                </View>
                <Text style={styles.legalRowText}>Terms of Service</Text>
                <Icon name="chevron-forward" size={15} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Footer */}
        <Text style={styles.footer}>Made with care in Pakistan · CaloriesDekho v{appVersion}</Text>
      </SmoothScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.card },


  scrollContent: { paddingHorizontal: spacing.lgh, paddingTop: spacing.md },

  // Hero
  hero: {
    backgroundColor: colors.primary,
    borderRadius: radius.lgh,
    padding: spacing.lgl,
    alignItems: 'center',
    marginBottom: spacing.md2,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  heroLogoRing: {
    width: 88, height: 88, borderRadius: 44,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 14,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  heroName: { fontSize: 24, fontWeight: '800', color: '#fff', letterSpacing: -0.5 },
  heroTagline: {
    fontSize: 13, fontWeight: '500', color: 'rgba(255,255,255,0.78)',
    marginTop: 6, textAlign: 'center',
  },
  heroPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 12, paddingVertical: 5, borderRadius: 99,
  },
  heroPillText: { fontSize: 12, color: 'rgba(255,255,255,0.75)', fontWeight: '500' },

  // Stats
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  statCard: {
    flex: 1, backgroundColor: colors.background,
    borderRadius: 14, paddingVertical: 14, paddingHorizontal: 8, alignItems: 'center',
    borderWidth: 1, borderColor: colors.divider,
  },
  statIcon: {
    width: 34, height: 34, borderRadius: 17,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 8,
  },
  statValue: { fontSize: 15, fontWeight: '800', color: colors.text, textAlign: 'center' },
  statLabel: { fontSize: 10, color: colors.textMuted, textAlign: 'center', marginTop: 2, fontWeight: '500' },

  // Cards
  card: {
    backgroundColor: colors.background, borderRadius: radius.card,
    borderWidth: 1, borderColor: colors.divider,
    padding: spacing.mdl, marginBottom: spacing.sm2,
  },
  cardHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: spacing.md2,
  },
  cardHeaderIcon: {
    width: 30, height: 30, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.text },

  bodyText: { fontSize: 13, color: colors.textSecondary, lineHeight: 20 },

  highlight: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: colors.accentMuted,
    borderRadius: radius.sm, padding: spacing.md2, marginTop: spacing.md2,
  },
  highlightText: { flex: 1, fontSize: 12, color: colors.textSecondary, lineHeight: 18 },

  // Features
  featureList: { gap: 10 },
  featureRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm2 },
  featureIcon: {
    width: 30, height: 30, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
    marginTop: 1,
  },
  featureText: { flex: 1, fontSize: 13, color: colors.textSecondary, lineHeight: 20 },

  // Tech table
  techTable: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.sm, overflow: 'hidden',
    borderWidth: 1, borderColor: colors.divider,
  },
  techRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingHorizontal: spacing.md2, paddingVertical: 11,
  },
  techRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  techLabel: { fontSize: 13, color: colors.textSecondary, fontWeight: '500' },
  techValue: { fontSize: 13, color: colors.text, fontWeight: '600' },

  // Contact
  contactCard: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.sm, overflow: 'hidden',
    borderWidth: 1, borderColor: colors.divider,
    marginTop: spacing.sm2,
  },
  contactRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm2,
    paddingHorizontal: spacing.md2, paddingVertical: spacing.sm2,
  },
  contactDivider: { height: 1, backgroundColor: colors.divider, marginHorizontal: spacing.md2 },
  contactIcon: {
    width: 32, height: 32, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  contactText: { fontSize: 13, color: colors.primary, fontWeight: '600' },

  // Legal
  legalRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 13,
    borderTopWidth: 1, borderTopColor: colors.divider,
  },
  legalIcon: {
    width: 30, height: 30, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  legalRowText: { flex: 1, fontSize: 14, color: colors.text, fontWeight: '500' },

  footer: {
    fontSize: 12, color: colors.textMuted, textAlign: 'center',
    paddingTop: 8, paddingBottom: 4,
  },
});
