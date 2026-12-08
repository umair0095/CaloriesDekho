/**
 * "Paper" design system tokens — now theme-reactive (Light / Dark / Blue / Pink).
 * `paper` is a live proxy: `paper.pageBg` always returns the CURRENT theme's value.
 * Components call `usePaperTheme()` and recompute their StyleSheet so a theme swap
 * re-colors every surface/border/text at once. Category/brand hues stay fixed.
 */
import { useEffect, useState } from 'react';

export type PaperThemeName = 'light' | 'dark' | 'blue' | 'pink';

export interface PaperTokens {
  pageBg: string; surface: string; heroCard: string; input: string; chipBg: string; trackBg: string;
  border: string; borderStrong: string; divider: string; ringTrack: string; macroTrack: string; dashed: string; toggleOff: string;
  text: string; text2: string; text3: string; textValue: string; textSecondary: string; textSecondary2: string;
  muted: string; muted2: string; muted3: string; muted4: string; muted5: string; chevron: string;
  accent: string; accentText: string; loggedBg: string; loggedText: string;
  protein: string; carbs: string; fat: string;
  sleep: string; sleepTint: string; workout: string; workoutTint: string; weight: string; weightTint: string; steps: string; stepsTint: string;
  flame: string; destructive: string;
  mealBreakfast: string; mealBreakfastTint: string; mealLunch: string; mealLunchTint: string;
  mealDinner: string; mealDinnerTint: string; mealSnacks: string; mealSnacksTint: string;
  highestDot: string; lowestDot: string;
}

// Fixed category / brand / confirmation hues — identical across every theme.
const FIXED = {
  accentText: '#1B552C', loggedBg: '#DEF1E1', loggedText: '#1B552C',
  protein: '#3F774D', carbs: '#D49656', fat: '#BA7059',
  sleep: '#6663A3', sleepTint: '#ECECFF', workout: '#CC624E', workoutTint: '#FFE7E0',
  weight: '#3F774D', weightTint: '#E1F5E4', steps: '#C87F2C', stepsTint: '#FFEDDC',
  flame: '#CE7A3B', destructive: '#BD413F',
  mealBreakfast: '#CF8634', mealBreakfastTint: '#FFEDDC', mealLunch: '#448C56', mealLunchTint: '#E1F5E4',
  mealDinner: '#6663A3', mealDinnerTint: '#ECECFF', mealSnacks: '#CC624E', mealSnacksTint: '#FFE7E0',
  highestDot: '#CC624E', lowestDot: '#6663A3',
};

const LIGHT: PaperTokens = {
  pageBg: '#F4F0E7', surface: '#FEFCF9', heroCard: '#FAF7EE', input: '#FDFBF8', chipBg: '#F3F0E9', trackBg: '#F7F3EC',
  border: '#E7E4DF', borderStrong: '#E1DDD7', divider: '#EAE7E2', ringTrack: '#E4E1DB', macroTrack: '#E6E4E0', dashed: '#D4D0CA', toggleOff: '#D4D0CA',
  text: '#241E18', text2: '#2E2821', text3: '#332D26', textValue: '#5A544E', textSecondary: '#625D56', textSecondary2: '#68625C',
  muted: '#75716B', muted2: '#78746E', muted3: '#7F7973', muted4: '#847F7A', muted5: '#8A8580', chevron: '#978D82',
  accent: '#3F774D', ...FIXED,
};
const DARK: PaperTokens = {
  pageBg: '#0D0B08', surface: '#181512', heroCard: '#221D18', input: '#24211E', chipBg: '#2A2621', trackBg: '#2A2621',
  border: '#37322C', borderStrong: '#3C3731', divider: '#312D28', ringTrack: '#2B2825', macroTrack: '#2B2825', dashed: '#37322C', toggleOff: '#37322C',
  text: '#F1EEEB', text2: '#E7E4E0', text3: '#E1DDDA', textValue: '#C2BDB7', textSecondary: '#C2BDB7', textSecondary2: '#C2BDB7',
  muted: '#8B857F', muted2: '#857F79', muted3: '#8B857F', muted4: '#6E6862', muted5: '#67625D', chevron: '#857F79',
  accent: '#69AA77', ...FIXED,
};
const BLUE: PaperTokens = {
  pageBg: '#071125', surface: '#101C34', heroCard: '#172641', input: '#19263F', chipBg: '#202E47', trackBg: '#202E47',
  border: '#283854', borderStrong: '#30405D', divider: '#25334C', ringTrack: '#212E45', macroTrack: '#212E45', dashed: '#283854', toggleOff: '#283854',
  text: '#E7F0F8', text2: '#DDE6EF', text3: '#D6DFEA', textValue: '#ABB9CB', textSecondary: '#ABB9CB', textSecondary2: '#ABB9CB',
  muted: '#8291A5', muted2: '#7C8A9F', muted3: '#8291A5', muted4: '#687589', muted5: '#677283', chevron: '#7C8A9F',
  accent: '#4C9DEB', ...FIXED,
};
const PINK: PaperTokens = {
  pageBg: '#FCC5DE', surface: '#FFE9F7', heroCard: '#FFDBEE', input: '#F4DDE9', chipBg: '#EEC8DB', trackBg: '#EEC8DB',
  border: '#E6B8CF', borderStrong: '#DCAFC5', divider: '#EAC0D5', ringTrack: '#E7C1D4', macroTrack: '#E7C1D4', dashed: '#E6B8CF', toggleOff: '#E6B8CF',
  text: '#4B1738', text2: '#511C3D', text3: '#572142', textValue: '#713F5D', textSecondary: '#713F5D', textSecondary2: '#713F5D',
  muted: '#875D75', muted2: '#875D75', muted3: '#875D75', muted4: '#926E82', muted5: '#916F81', chevron: '#875D75',
  accent: '#D30081', ...FIXED,
};

export const PAPER_THEMES: Record<PaperThemeName, PaperTokens> = { light: LIGHT, dark: DARK, blue: BLUE, pink: PINK };
export const PAPER_THEME_OPTIONS: { key: PaperThemeName; label: string }[] = [
  { key: 'light', label: 'Light' }, { key: 'dark', label: 'Dark' }, { key: 'blue', label: 'Blue' }, { key: 'pink', label: 'Pink' },
];

let currentTheme: PaperThemeName = 'light';
const listeners = new Set<() => void>();

export function setPaperTheme(name: PaperThemeName): void {
  if (!PAPER_THEMES[name] || name === currentTheme) return;
  currentTheme = name;
  listeners.forEach((l) => l());
}
export function getPaperThemeName(): PaperThemeName { return currentTheme; }

/** Subscribe (non-hook) to theme changes; returns an unsubscribe fn. Used by module-level themed stylesheets. */
export function subscribePaperTheme(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** Subscribe a component to theme changes; returns the current theme name. */
export function usePaperTheme(): PaperThemeName {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);
  return currentTheme;
}

/** Live token accessor — `paper.pageBg` returns the CURRENT theme's value each read. */
export const paper: PaperTokens = new Proxy({} as PaperTokens, {
  get(_t, prop: string) {
    return (PAPER_THEMES[currentTheme] as unknown as Record<string, string>)[prop];
  },
});

/** Font family names — must match the keys loaded in usePaperFonts(). */
export const paperFont = {
  serif: 'CormorantGaramond_600SemiBold',
  serifBold: 'CormorantGaramond_700Bold',
  body: 'HankenGrotesk_400Regular',
  bodyMedium: 'HankenGrotesk_500Medium',
  bodySemibold: 'HankenGrotesk_600SemiBold',
  bodyBold: 'HankenGrotesk_700Bold',
  tab: 'SpaceGrotesk_600SemiBold',
} as const;

export const paperRadius = {
  hero: 28, card: 22, cardSm: 20, tile: 18, input: 16, chip: 14, iconChip: 12, pill: 20, sheet: 32,
} as const;

export type MealKey = 'breakfast' | 'lunch' | 'dinner' | 'snack';

// Meal + macro hues are FIXED across themes — safe to read once here.
export const mealHues: Record<MealKey, { color: string; tint: string }> = {
  breakfast: { color: FIXED.mealBreakfast, tint: FIXED.mealBreakfastTint },
  lunch: { color: FIXED.mealLunch, tint: FIXED.mealLunchTint },
  dinner: { color: FIXED.mealDinner, tint: FIXED.mealDinnerTint },
  snack: { color: FIXED.mealSnacks, tint: FIXED.mealSnacksTint },
};

export const macroColors = {
  protein: FIXED.protein,
  carbs: FIXED.carbs,
  fat: FIXED.fat,
} as const;
