import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Icon from '../Icon';
import SmoothScrollView from '../ui/SmoothScrollView';
import { hapticSelection } from '../../utils/haptics';
import {
  paper, paperFont, usePaperTheme, setPaperTheme, subscribePaperTheme,
  PAPER_THEME_OPTIONS, PAPER_THEMES, type PaperThemeName,
} from '../paper/paperTheme';
import { usePaperFonts } from '../paper/usePaperFonts';

export type AccountDetailKind = 'theme' | 'terms' | 'privacy' | 'licenses';

const TITLES: Record<AccountDetailKind, string> = {
  theme: 'Theme',
  terms: 'Terms of Service',
  privacy: 'Privacy Policy',
  licenses: 'Open-source licenses',
};

interface Props {
  kind: AccountDetailKind | null;
  currentTheme: PaperThemeName;
  onSelectTheme: (t: PaperThemeName) => void;
  onClose: () => void;
}

export default function AccountDetailScreen({ kind, currentTheme, onSelectTheme, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const ready = usePaperFonts();
  const ff = (fam: string) => (ready ? fam : undefined);
  usePaperTheme(); // re-render on theme swap so surfaces recolor

  return (
    <Modal visible={kind != null} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: paper.pageBg, paddingTop: insets.top }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.back} accessibilityLabel="Back">
            <Icon name="chevron-back" size={18} color={paper.text3} />
          </TouchableOpacity>
          <Text style={[styles.title, { fontFamily: ff(paperFont.serif) }]}>{kind ? TITLES[kind] : ''}</Text>
        </View>

        <SmoothScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 + insets.bottom }}
          showsVerticalScrollIndicator={false}
        >
          {kind === 'theme' ? (
            <ThemeBody currentTheme={currentTheme} onSelectTheme={onSelectTheme} ff={ff} />
          ) : kind === 'terms' ? (
            <LegalBody
              intro={{ icon: 'document-text-outline', heading: 'Effective June 2026', caption: 'Plain-language summary below' }}
              sections={TERMS}
              footerLabel="Read the full Terms of Service"
              onFooter={() => { onClose(); router.push('/terms-of-service'); }}
              ff={ff}
            />
          ) : kind === 'privacy' ? (
            <LegalBody
              intro={{ icon: 'shield-checkmark-outline', heading: 'Your data, protected', caption: 'We never sell your information' }}
              sections={PRIVACY}
              footerLabel="Read the full Privacy Policy"
              onFooter={() => { onClose(); router.push('/privacy-policy'); }}
              ff={ff}
            />
          ) : kind === 'licenses' ? (
            <LicensesBody ff={ff} />
          ) : null}
        </SmoothScrollView>
      </View>
    </Modal>
  );
}

type FF = (fam: string) => string | undefined;

// ── Theme ──
function ThemeBody({ currentTheme, onSelectTheme, ff }: { currentTheme: PaperThemeName; onSelectTheme: (t: PaperThemeName) => void; ff: FF }) {
  return (
    <View style={{ gap: 12, paddingTop: 4 }}>
      {PAPER_THEME_OPTIONS.map((opt) => {
        const t = PAPER_THEMES[opt.key];
        const on = currentTheme === opt.key;
        return (
          <TouchableOpacity
            key={opt.key}
            activeOpacity={0.85}
            onPress={() => { void hapticSelection(); setPaperTheme(opt.key); onSelectTheme(opt.key); }}
            style={[styles.themeCard, { borderColor: on ? paper.accent : paper.border, borderWidth: on ? 1.5 : 1 }]}
          >
            <View style={[styles.themePreview, { backgroundColor: t.pageBg }]}>
              <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: t.accent }} />
              <View style={{ width: 5, height: 20, borderRadius: 2, backgroundColor: t.carbs }} />
              <View style={{ width: 5, height: 14, borderRadius: 2, backgroundColor: t.fat }} />
            </View>
            <Text style={[styles.themeLabel, { fontFamily: ff(paperFont.bodySemibold) }]}>{opt.label}</Text>
            {on ? <Icon name="checkmark" size={18} color={paper.accent} style={{ marginLeft: 'auto' }} /> : null}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ── Legal (Terms / Privacy) ──
type LegalSection = { title: string; body: string; icon: string };

const CLAUSE_COLORS = ['#3F774D', '#3E7FB0', '#D49656', '#BD413F'];

const TERMS: LegalSection[] = [
  { title: 'Using the app', body: 'By creating an account you agree to log food and activity data honestly and to use the app for personal, non-commercial tracking.', icon: 'checkmark-done-outline' },
  { title: 'Your content', body: 'Photos, entries and notes you add remain yours. You grant us a limited license to store and display them back to you.', icon: 'cloud-upload-outline' },
  { title: 'Nutrition guidance', body: 'Targets and estimates are informational, not medical advice. Consult a professional before making major dietary changes.', icon: 'warning-outline' },
  { title: 'Termination', body: 'You may delete your account at any time from the Account tab; we may suspend accounts that abuse the service.', icon: 'power-outline' },
];

const PRIVACY: LegalSection[] = [
  { title: 'What we collect', body: 'Meals, weight, activity and the profile details you enter, plus basic device info for app performance.', icon: 'analytics-outline' },
  { title: "How it's used", body: 'Solely to calculate your targets, streaks and progress. We do not sell your data.', icon: 'bar-chart-outline' },
  { title: 'Storage', body: 'Data is encrypted in transit and at rest. You can export or delete it at any time.', icon: 'server-outline' },
  { title: 'Third parties', body: 'Step data syncs only with the health services you explicitly connect.', icon: 'share-social-outline' },
];

function LegalBody({
  intro, sections, footerLabel, onFooter, ff,
}: {
  intro: { icon: string; heading: string; caption: string };
  sections: LegalSection[];
  footerLabel: string;
  onFooter: () => void;
  ff: FF;
}) {
  return (
    <View>
      <View style={styles.introCard}>
        <View style={styles.introChip}>
          <Icon name={intro.icon as 'document-text-outline'} size={22} color={paper.text3} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.introHeading, { fontFamily: ff(paperFont.serif) }]}>{intro.heading}</Text>
          <Text style={[styles.introCaption, { fontFamily: ff(paperFont.body) }]}>{intro.caption}</Text>
        </View>
      </View>

      {sections.map((sec, i) => (
        <View key={sec.title} style={styles.clauseCard}>
          <View style={[styles.clauseChip, { backgroundColor: CLAUSE_COLORS[i % CLAUSE_COLORS.length] }]}>
            <Icon name={sec.icon as 'checkmark-done-outline'} size={17} color="#fff" />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.clauseTitle, { fontFamily: ff(paperFont.serif) }]}>{sec.title}</Text>
            <Text style={[styles.clauseBody, { fontFamily: ff(paperFont.body) }]}>{sec.body}</Text>
          </View>
        </View>
      ))}

      <TouchableOpacity onPress={onFooter} activeOpacity={0.7} style={styles.footerLink}>
        <Text style={[styles.footerLinkText, { fontFamily: ff(paperFont.bodySemibold) }]}>{footerLabel}</Text>
        <Icon name="open-outline" size={15} color={paper.accent} />
      </TouchableOpacity>
    </View>
  );
}

// ── Licenses ──
const LICENSES: { name: string; license: string }[] = [
  { name: 'React', license: 'MIT' },
  { name: 'React Native', license: 'MIT' },
  { name: 'Expo', license: 'MIT' },
  { name: 'Supabase JS', license: 'MIT' },
  { name: 'react-native-svg', license: 'MIT' },
  { name: 'react-native-gesture-handler', license: 'MIT' },
  { name: 'react-native-reanimated', license: 'MIT' },
  { name: 'Zustand', license: 'MIT' },
  { name: 'Sentry', license: 'MIT' },
  { name: 'Cormorant Garamond', license: 'OFL 1.1' },
  { name: 'Hanken Grotesk', license: 'OFL 1.1' },
  { name: 'Space Grotesk', license: 'OFL 1.1' },
];

function LicensesBody({ ff }: { ff: FF }) {
  return (
    <View>
      <Text style={[styles.licCaption, { fontFamily: ff(paperFont.body) }]}>
        {LICENSES.length} libraries power this app
      </Text>
      {LICENSES.map((lib, i) => (
        <View key={lib.name} style={styles.licRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
            <View style={[styles.licChip, { backgroundColor: CLAUSE_COLORS[i % CLAUSE_COLORS.length] }]}>
              <Icon name="code-slash-outline" size={16} color="#fff" />
            </View>
            <Text style={[styles.licName, { fontFamily: ff(paperFont.bodySemibold) }]} numberOfLines={1}>{lib.name}</Text>
          </View>
          <View style={styles.licBadge}>
            <Text style={[styles.licBadgeText, { fontFamily: ff(paperFont.bodySemibold) }]}>{lib.license}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingTop: 10, paddingBottom: 16 },
  back: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: paper.borderStrong, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, color: paper.text },

  // theme
  themeCard: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16, backgroundColor: paper.surface },
  themePreview: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 3, overflow: 'hidden' },
  themeLabel: { fontSize: 15, color: paper.text2 },

  // legal
  introCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: paper.heroCard, borderRadius: 20, padding: 18, marginBottom: 22 },
  introChip: { width: 48, height: 48, borderRadius: 14, backgroundColor: paper.surface, alignItems: 'center', justifyContent: 'center' },
  introHeading: { fontSize: 19, color: paper.text2 },
  introCaption: { fontSize: 12.5, color: paper.muted, marginTop: 2 },
  clauseCard: { flexDirection: 'row', gap: 14, backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border, borderRadius: 18, padding: 16, marginBottom: 12 },
  clauseChip: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  clauseTitle: { fontSize: 18, color: paper.text2, marginBottom: 4 },
  clauseBody: { fontSize: 14, lineHeight: 22, color: paper.textValue },
  footerLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 16, marginTop: 4 },
  footerLinkText: { fontSize: 14, color: paper.accent },

  // licenses
  licCaption: { fontSize: 12.5, color: paper.muted3, marginBottom: 16, marginLeft: 2 },
  licRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: paper.surface, borderWidth: 1, borderColor: paper.border, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16, marginBottom: 10 },
  licChip: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  licName: { fontSize: 15, color: paper.text3 },
  licBadge: { backgroundColor: paper.chipBg, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 },
  licBadgeText: { fontSize: 11.5, letterSpacing: 0.3, color: paper.muted },
});

let styles = makeStyles();
subscribePaperTheme(() => { styles = makeStyles(); });
