import { StyleSheet } from 'react-native';
import { colors } from '../styles/commonStyles';
import { radius, spacing, elevation, fonts } from '../styles/tokens';

/** Shared styles for Sign-in / Sign-up screens. */
export const authScreenStyles = StyleSheet.create({
  container: { flex: 1 },

  scroll: {
    paddingHorizontal: spacing.lgh,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },

  // ── Header ──────────────────────────────────────────────
  header: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  logoRing: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm2,
    borderWidth: 2,
    borderColor: `${colors.primary}28`,
  },
  logoRingInner: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation.soft,
    shadowColor: colors.primary,
  },
  logo: { width: 54, height: 54 },

  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: -10,
    marginBottom: spacing.sm2,
  },
  brandPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 0.3,
  },

  title: {
    fontSize: 26,
    fontWeight: '700',
    fontFamily: fonts.serif,
    color: colors.text,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 320,
    fontWeight: '500',
  },

  // ── Tab switcher (Sign in | Sign up) ────────────────────
  tabSwitch: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    padding: 4,
    marginBottom: spacing.lgh,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: radius.pill,
  },
  tabBtnActive: {
    backgroundColor: colors.background,
    ...elevation.soft,
    shadowColor: colors.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textMuted,
  },
  tabTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },

  // ── Form card ───────────────────────────────────────────
  formCard: {
    borderRadius: radius.lgh,
    backgroundColor: colors.background,
    padding: spacing.lgh,
    borderWidth: 1,
    borderColor: colors.divider,
    ...elevation.soft,
    shadowColor: colors.shadow,
  },

  // ── Password strength (segmented) ───────────────────────
  strengthWrap: {
    marginTop: -2,
    marginBottom: spacing.sm2,
  },
  strengthSegments: {
    flexDirection: 'row',
    gap: 4,
  },
  strengthSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.divider,
  },
  strengthRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  strengthHint: {
    fontSize: 11,
    color: colors.textMuted,
    flex: 1,
  },
  strengthLabel: {
    fontSize: 11,
    fontWeight: '700',
  },

  // ── Errors / success ────────────────────────────────────
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    backgroundColor: colors.errorMuted,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm2,
    paddingVertical: 10,
    marginTop: spacing.sm2,
    marginBottom: spacing.sm2,
    borderWidth: 1,
    borderColor: `${colors.error}30`,
  },
  errorBoxText: {
    flex: 1,
    color: colors.error,
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
  successBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    backgroundColor: colors.successMuted,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm2,
    paddingVertical: 10,
    marginTop: spacing.sm2,
    marginBottom: spacing.sm2,
    borderWidth: 1,
    borderColor: `${colors.success}30`,
  },
  successBoxText: {
    flex: 1,
    color: colors.success,
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },

  // ── Forgot / inline links ───────────────────────────────
  forgotPasswordWrap: {
    alignItems: 'flex-end',
    marginTop: -4,
    marginBottom: spacing.sm2,
  },
  forgotPasswordHit: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  linksRow: {
    marginTop: spacing.sm2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  linkHit: {
    minHeight: 40,
    justifyContent: 'center',
  },
  linkText: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: 13,
  },

  // ── Divider ─────────────────────────────────────────────
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md2,
    marginBottom: spacing.sm2,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.divider,
  },
  dividerText: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '600',
    letterSpacing: 0.5,
  },

  // ── Social row ──────────────────────────────────────────
  socialRow: {
    flexDirection: 'row',
    gap: 10,
  },
  socialButton: {
    flex: 1,
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: spacing.sm2,
  },
  socialButtonText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },

  // ── Email confirmation pending ──────────────────────────
  pendingBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colors.infoMuted,
    borderRadius: radius.md,
    padding: spacing.md2,
    marginBottom: spacing.md2,
    borderWidth: 1,
    borderColor: `${colors.info}30`,
  },
  pendingBannerText: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  pendingTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },

  // ── Promo / hint ────────────────────────────────────────
  promoHint: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: -8,
    marginBottom: spacing.sm2,
    lineHeight: 15,
  },

  // ── Footer ──────────────────────────────────────────────
  switchFooter: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.md,
    gap: 4,
  },
  switchFooterText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  switchFooterLink: {
    fontSize: 13,
    color: colors.primary,
    fontWeight: '700',
  },

  legalFooter: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.sm2,
  },
  legalFooterText: {
    fontSize: 11,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 16,
  },
  legalFooterLink: {
    color: colors.primary,
    fontWeight: '600',
  },
});
