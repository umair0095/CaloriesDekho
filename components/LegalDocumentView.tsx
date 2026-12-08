import React, { useState } from 'react';
import {
  LayoutAnimation,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from './Icon';
import SmoothScrollView from './ui/SmoothScrollView';
import { colors } from '../styles/commonStyles';
import { hapticSelection } from '../utils/haptics';
import {
  LEGAL_EMAIL,
  LEGAL_LAST_UPDATED,
  LEGAL_WHATSAPP,
  type LegalDocument,
  type ColorToken,
  type LegalBlock,
} from '../constants/legalContent';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ─── Color token resolver ─────────────────────────────────────────────────────

const TOKEN_MAP: Record<ColorToken, string> = {
  primary:       colors.primary,
  info:          colors.info,
  success:       colors.success,
  warning:       colors.warning,
  error:         colors.error,
  accent:        colors.accent,
  chart5:        colors.chart5,
  textLight:     colors.textLight,
  heart:         colors.heart,
  textSecondary: colors.textSecondary,
};

const MUTED_MAP: Record<ColorToken, string> = {
  primary:       colors.primaryMuted,
  info:          colors.infoMuted,
  success:       colors.successMuted,
  warning:       colors.warningMuted,
  error:         colors.errorMuted,
  accent:        colors.accentMuted,
  chart5:        `${colors.chart5}18`,
  textLight:     colors.surface,
  heart:         `${colors.heart}18`,
  textSecondary: colors.surface,
};

const CALLOUT_COLOR: Record<'info' | 'success' | 'warning' | 'error' | 'muted', string> = {
  info:    colors.info,
  success: colors.success,
  warning: colors.warning,
  error:   colors.error,
  muted:   colors.textSecondary,
};

const CALLOUT_BG: Record<'info' | 'success' | 'warning' | 'error' | 'muted', string> = {
  info:    colors.infoMuted,
  success: colors.successMuted,
  warning: colors.warningMuted,
  error:   colors.errorMuted,
  muted:   colors.surface,
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function Callout({ icon, text, variant }: {
  icon: string; text: string; variant: 'info' | 'success' | 'warning' | 'error' | 'muted';
}) {
  const c = CALLOUT_COLOR[variant];
  const bg = CALLOUT_BG[variant];
  return (
    <View style={[styles.callout, { backgroundColor: bg, borderLeftColor: c }]}>
      <Icon name={icon as any} size={15} color={c} style={{ marginRight: 8, marginTop: 1 }} />
      <Text style={[styles.calloutText, { color: c }]}>{text}</Text>
    </View>
  );
}

function BulletItem({ text }: { text: string }) {
  return (
    <View style={styles.bulletRow}>
      <View style={styles.bulletDot} />
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
}

function ContactCard() {
  return (
    <View style={styles.contactCard}>
      <View style={styles.contactRow}>
        <View style={[styles.contactIconWrap, { backgroundColor: colors.primaryMuted }]}>
          <Icon name="mail-outline" size={14} color={colors.primary} />
        </View>
        <Text style={styles.contactValue} selectable>{LEGAL_EMAIL}</Text>
      </View>
      <View style={styles.contactDivider} />
      <View style={styles.contactRow}>
        <View style={[styles.contactIconWrap, { backgroundColor: colors.successMuted }]}>
          <Icon name="logo-whatsapp" size={14} color={colors.success} />
        </View>
        <Text style={styles.contactValue} selectable>{LEGAL_WHATSAPP}</Text>
      </View>
    </View>
  );
}

function renderBlock(block: LegalBlock, idx: number) {
  switch (block.type) {
    case 'paragraph':
      return <Text key={idx} style={[styles.bodyText, { marginBottom: 6 }]}>{block.text}</Text>;
    case 'bullet':
      return <BulletItem key={idx} text={block.text} />;
    case 'subheading':
      return <Text key={idx} style={styles.subheading}>{block.text}</Text>;
    case 'callout':
      return <Callout key={idx} icon={block.icon} text={block.text} variant={block.variant} />;
    case 'contact':
      return <ContactCard key={idx} />;
    default:
      return null;
  }
}

function Section({
  num, title, icon, colorToken, blocks,
}: {
  num: string; title: string; icon: string; colorToken: ColorToken; blocks: LegalBlock[];
}) {
  const [open, setOpen] = useState(true);
  const c = TOKEN_MAP[colorToken];
  const bg = MUTED_MAP[colorToken];
  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen(o => !o);
  };
  return (
    <View style={styles.section}>
      <TouchableOpacity style={styles.sectionHeader} onPress={toggle} activeOpacity={0.7}>
        <View style={styles.sectionNumWrap}>
          <Text style={styles.sectionNum}>{num}</Text>
        </View>
        <View style={[styles.sectionIconWrap, { backgroundColor: bg }]}>
          <Icon name={icon as any} size={14} color={c} />
        </View>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={15} color={colors.textMuted} />
      </TouchableOpacity>
      {open && (
        <View style={styles.sectionBody}>
          {blocks.map(renderBlock)}
        </View>
      )}
    </View>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

interface LegalDocumentViewProps {
  doc: LegalDocument;
  onBack?: () => void;
}

export default function LegalDocumentView({ doc, onBack }: LegalDocumentViewProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      {/* Nav bar */}
      <View style={[styles.nav, { paddingTop: insets.top + 18 }]}>
        {onBack && (
          <TouchableOpacity
            onPress={() => {
              void hapticSelection();
              onBack();
            }}
            style={styles.backBtn}
            activeOpacity={0.8}
          >
            <Icon name="arrow-back" size={18} color={colors.primary} />
          </TouchableOpacity>
        )}
        <Text style={styles.navTitle}>{doc.navTitle}</Text>
        <View style={{ width: 36 }} />
      </View>

      <SmoothScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 48 + insets.bottom }]}
      >
        {/* Header banner */}
        <View style={styles.headerBanner}>
          <View style={styles.headerIcon}>
            <Icon name={doc.headerIcon as any} size={22} color={colors.primary} />
          </View>
          <Text style={styles.headerMeta}>
            CaloriesDekho · Last updated {LEGAL_LAST_UPDATED}
          </Text>
          <View style={styles.pillRow}>
            {doc.pills.map((p, i) => (
              <View key={i} style={styles.pill}>
                <Icon name={p.icon as any} size={12} color={colors.success} />
                <Text style={styles.pillText}>{p.text}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Intro card */}
        <View style={styles.introCard}>
          <Text style={styles.bodyText}>{doc.intro}</Text>
        </View>

        {/* Sections */}
        {doc.sections.map(s => (
          <Section
            key={s.num}
            num={s.num}
            title={s.title}
            icon={s.icon}
            colorToken={s.colorToken}
            blocks={s.blocks}
          />
        ))}
      </SmoothScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.card },

  nav: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: colors.divider,
    backgroundColor: colors.card,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: colors.background,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border,
  },
  navTitle: { fontSize: 17, fontWeight: '700', color: colors.text },

  scrollContent: { paddingHorizontal: 20, paddingTop: 16 },

  headerBanner: { alignItems: 'center', marginBottom: 14 },
  headerIcon: {
    width: 52, height: 52, borderRadius: 16,
    backgroundColor: colors.primaryMuted,
    alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  headerMeta: { fontSize: 12, color: colors.textMuted, marginBottom: 12 },
  pillRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: colors.successMuted,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999,
  },
  pillText: { fontSize: 11, fontWeight: '600', color: colors.success },

  introCard: {
    backgroundColor: colors.background, borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: colors.divider, marginBottom: 12,
  },

  section: {
    backgroundColor: colors.background, borderRadius: 14,
    borderWidth: 1, borderColor: colors.divider, marginBottom: 10, overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 13, gap: 8,
  },
  sectionNumWrap: {
    width: 22, height: 22, borderRadius: 7,
    backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  sectionNum: { fontSize: 10, fontWeight: '800', color: '#fff' },
  sectionIconWrap: {
    width: 26, height: 26, borderRadius: 8,
    alignItems: 'center', justifyContent: 'center',
  },
  sectionTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.text },
  sectionBody: {
    paddingHorizontal: 14, paddingBottom: 14,
    borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 12,
    gap: 2,
  },

  bodyText: { fontSize: 13, color: colors.textSecondary, lineHeight: 20 },
  subheading: {
    fontSize: 12, fontWeight: '700', color: colors.text,
    marginTop: 8, marginBottom: 4, letterSpacing: 0.5,
  },

  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 4 },
  bulletDot: {
    width: 5, height: 5, borderRadius: 3,
    backgroundColor: colors.primary, marginTop: 7, flexShrink: 0,
  },
  bulletText: { flex: 1, fontSize: 13, color: colors.textSecondary, lineHeight: 20 },

  callout: {
    flexDirection: 'row', alignItems: 'flex-start',
    borderRadius: 10, padding: 12, marginTop: 8, marginBottom: 4, borderLeftWidth: 3,
  },
  calloutText: { flex: 1, fontSize: 12, fontWeight: '600', lineHeight: 18 },

  contactCard: {
    backgroundColor: colors.surfaceElevated, borderRadius: 12, overflow: 'hidden',
    borderWidth: 1, borderColor: colors.divider, marginTop: 8,
  },
  contactRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 14, paddingVertical: 11,
  },
  contactDivider: { height: 1, backgroundColor: colors.divider, marginHorizontal: 14 },
  contactIconWrap: {
    width: 28, height: 28, borderRadius: 8,
    alignItems: 'center', justifyContent: 'center',
  },
  contactValue: { fontSize: 13, color: colors.primary, fontWeight: '600' },
});
