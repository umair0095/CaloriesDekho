/**
 * Central theme definitions. Each theme provides a complete color palette
 * used across the app. Add new themes here — structure must remain consistent.
 */

export type ThemeKey = 'forestElite' | 'forestEliteNight';

export interface ThemeColors {
  primary: string;
  primaryLight: string;
  primaryMuted: string;
  secondary: string;
  secondaryMuted: string;
  accent: string;
  accentMuted: string;
  background: string;
  pageBackground: string;
  backgroundAlt: string;
  card: string;
  surface: string;
  surfaceElevated: string;
  text: string;
  textSecondary: string;
  textLight: string;
  textMuted: string;
  border: string;
  divider: string;
  success: string;
  successMuted: string;
  warning: string;
  warningMuted: string;
  error: string;
  errorMuted: string;
  info: string;
  infoMuted: string;
  shadow: string;
  heart: string;
  star: string;
  grey: string;
  gradientStart: string;
  gradientEnd: string;
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
  chart6: string;
  macroProtein: string;
  macroCarbs: string;
  macroFat: string;
  macroProteinBg: string;
  macroCarbsBg: string;
  macroFatBg: string;
}

export interface Theme {
  name: string;
  key: ThemeKey;
  isDark: boolean;
  colors: ThemeColors;
}

const forestElite: Theme = {
  name: 'Forest Elite',
  key: 'forestElite',
  isDark: false,
  colors: {
    primary: '#0B3D2E',
    primaryLight: '#14654B',
    primaryMuted: '#DDF0E8',
    secondary: '#3A6E5C',
    secondaryMuted: '#E0EDE8',
    accent: '#D4A017',
    accentMuted: '#FDF0D8',
    background: '#FFFFFF',
    pageBackground: '#F4F8F6',
    backgroundAlt: '#FFFFFF',
    card: '#FFFFFF',
    surface: '#EDEDEA',
    surfaceElevated: '#F8F8F6',
    text: '#0F172A',
    textSecondary: '#5B6B65',
    textLight: '#7A8190',
    textMuted: '#A8B0BA',
    border: '#DDDBD4',
    divider: '#E8E6E0',
    success: '#16A34A',
    successMuted: '#DCFCE7',
    warning: '#D97706',
    warningMuted: '#FEF3C7',
    error: '#DC2626',
    errorMuted: '#FEE2E2',
    info: '#2563EB',
    infoMuted: '#DBEAFE',
    shadow: 'rgba(11, 61, 46, 0.10)',
    heart: '#E11D48',
    star: '#F59E0B',
    grey: '#7A8190',
    gradientStart: '#0B3D2E',
    gradientEnd: '#1B6E4E',
    chart1: '#0B3D2E',
    chart2: '#2563EB',
    chart3: '#F59E0B',
    chart4: '#E11D48',
    chart5: '#7C3AED',
    chart6: '#16A34A',
    macroProtein: '#2563EB',
    macroCarbs: '#D97706',
    macroFat: '#DC2626',
    macroProteinBg: '#DBEAFE',
    macroCarbsBg: '#FEF3C7',
    macroFatBg: '#FEE2E2',
  },
};

const forestEliteNight: Theme = {
  name: 'Forest Elite Night',
  key: 'forestEliteNight',
  isDark: true,
  colors: {
    primary: '#3DAB84',
    primaryLight: '#52C49A',
    primaryMuted: '#1A3D32',
    secondary: '#6BA892',
    secondaryMuted: '#243830',
    accent: '#E8B84A',
    accentMuted: '#3D3520',
    background: '#121816',
    pageBackground: '#0C100E',
    backgroundAlt: '#161C19',
    card: '#1A221E',
    surface: '#242C28',
    surfaceElevated: '#1E2622',
    text: '#F1F5F3',
    textSecondary: '#A8B5AF',
    textLight: '#8A9690',
    textMuted: '#6B7772',
    border: '#2E3834',
    divider: '#252E2A',
    success: '#4ADE80',
    successMuted: '#14532D',
    warning: '#FBBF24',
    warningMuted: '#422006',
    error: '#F87171',
    errorMuted: '#450A0A',
    info: '#60A5FA',
    infoMuted: '#1E3A5F',
    shadow: 'rgba(0, 0, 0, 0.35)',
    heart: '#FB7185',
    star: '#FCD34D',
    grey: '#8A9690',
    gradientStart: '#1A3D32',
    gradientEnd: '#0C100E',
    chart1: '#3DAB84',
    chart2: '#60A5FA',
    chart3: '#FBBF24',
    chart4: '#FB7185',
    chart5: '#A78BFA',
    chart6: '#4ADE80',
    macroProtein: '#60A5FA',
    macroCarbs: '#FBBF24',
    macroFat: '#F87171',
    macroProteinBg: '#1E3A5F',
    macroCarbsBg: '#422006',
    macroFatBg: '#450A0A',
  },
};

export const themes: Record<ThemeKey, Theme> = {
  forestElite,
  forestEliteNight,
};

export const defaultThemeKey: ThemeKey = 'forestElite';

export function resolveThemeKeyForScheme(
  mode: 'system' | 'light' | 'dark',
  systemScheme: 'light' | 'dark' | null | undefined,
): ThemeKey {
  if (mode === 'dark') return 'forestEliteNight';
  if (mode === 'light') return 'forestElite';
  return systemScheme === 'dark' ? 'forestEliteNight' : 'forestElite';
}
