import React from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SmoothScrollView from './ui/SmoothScrollView';
import ScreenHeader from './ui/ScreenHeader';
import Icon from './Icon';
import { colors } from '../styles/commonStyles';
import { radius, spacing } from '../styles/tokens';
import { hapticSelection } from '../utils/haptics';

interface HallOfCreatorsProps {
  onBack: () => void;
}

const CREATORS: {
  name: string;
  role: string;
  logoText: string;
  description: string;
  link?: string;
}[] = [
  {
    name: 'CaloriesDekho Community',
    role: 'Food database contributors',
    logoText: 'CD',
    description: 'Creators and local food lovers helping us improve Pakistani dish coverage and portion references.',
  },
];

export default function HallOfCreators({ onBack }: HallOfCreatorsProps) {
  const insets = useSafeAreaInsets();

  const openCreator = async (url?: string) => {
    if (!url) return;
    void hapticSelection();
    if (await Linking.canOpenURL(url)) {
      await Linking.openURL(url);
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Hall of Creators"
        onBack={onBack}
        style={{ paddingTop: insets.top + spacing.sm, paddingBottom: spacing.xs }}
      />

      <SmoothScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: spacing.xxl + insets.bottom }]}
      >
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <Icon name="sparkles-outline" size={24} color="#fff" />
          </View>
          <Text style={styles.heroTitle}>Built with local creators</Text>
          <Text style={styles.heroText}>
            A thank-you wall for the creators and partners helping us make the CaloriesDekho database more useful, local, and accurate.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Database Partners</Text>
          <Text style={styles.sectionText}>
            We will keep adding names, logos, and links here as creator partnerships go live.
          </Text>

          <View style={styles.creatorList}>
            {CREATORS.map((creator) => (
              <TouchableOpacity
                key={creator.name}
                style={styles.creatorRow}
                activeOpacity={creator.link ? 0.75 : 1}
                onPress={() => openCreator(creator.link)}
              >
                <View style={styles.logoCircle}>
                  <Text style={styles.logoText}>{creator.logoText}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.creatorName}>{creator.name}</Text>
                  <Text style={styles.creatorRole}>{creator.role}</Text>
                  <Text style={styles.creatorDesc}>{creator.description}</Text>
                </View>
                {creator.link ? <Icon name="open-outline" size={16} color={colors.textMuted} /> : null}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.noteCard}>
          <Icon name="mail-outline" size={16} color={colors.primary} />
          <Text style={styles.noteText}>
            Partnered creator? Send your display name, logo, and link to caloriesdekho@gmail.com.
          </Text>
        </View>
      </SmoothScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.card },
  scrollContent: { paddingHorizontal: spacing.lgh, paddingTop: spacing.md },
  hero: {
    backgroundColor: colors.primary,
    borderRadius: radius.lgh,
    padding: spacing.lgl,
    marginBottom: spacing.md2,
  },
  heroIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  heroTitle: { fontSize: 24, fontWeight: '800', color: '#fff', letterSpacing: -0.5 },
  heroText: { fontSize: 13, color: 'rgba(255,255,255,0.8)', lineHeight: 20, marginTop: spacing.sm },
  card: {
    backgroundColor: colors.background,
    borderRadius: radius.card,
    padding: spacing.mdl,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
  sectionText: { fontSize: 13, color: colors.textSecondary, lineHeight: 20, marginTop: 6 },
  creatorList: { marginTop: spacing.md, gap: spacing.sm },
  creatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm2,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.sm,
    padding: spacing.md2,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  logoCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { fontSize: 15, fontWeight: '800', color: colors.primary },
  creatorName: { fontSize: 14, fontWeight: '800', color: colors.text },
  creatorRole: { fontSize: 12, fontWeight: '600', color: colors.primary, marginTop: 2 },
  creatorDesc: { fontSize: 12, color: colors.textSecondary, lineHeight: 18, marginTop: 5 },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.primaryMuted,
    borderRadius: radius.sm,
    padding: spacing.md2,
    marginTop: spacing.md,
  },
  noteText: { flex: 1, fontSize: 12, color: colors.textSecondary, lineHeight: 18 },
});
