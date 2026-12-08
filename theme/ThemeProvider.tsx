import React, { createContext, useMemo, useContext, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { useThemeStore } from './themeStore';
import { themes } from './themes';
import { createCommonStyles, createButtonStyles } from '../styles/themedStyles';

type ThemeKey = keyof typeof themes;

interface ThemeContextValue {
  colors: typeof themes.forestElite.colors;
  commonStyles: ReturnType<typeof createCommonStyles>;
  buttonStyles: ReturnType<typeof createButtonStyles>;
  themeKey: ThemeKey;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const appearanceMode = useThemeStore((s) => s.appearanceMode);
  const resolveTheme = useThemeStore((s) => s.resolveTheme);
  const themeKey = useThemeStore((s) => s.currentThemeKey);

  useEffect(() => {
    resolveTheme(systemScheme);
  }, [systemScheme, appearanceMode, resolveTheme]);

  const theme = themes[themeKey] ?? themes.forestElite;

  const value = useMemo(
    () => ({
      colors: theme.colors,
      commonStyles: createCommonStyles(theme.colors),
      buttonStyles: createButtonStyles(theme.colors),
      themeKey,
      isDark: theme.isDark,
    }),
    [theme]
  );

  return (
    <ThemeContext.Provider value={value}>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemeContext() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useThemeContext must be used within ThemeProvider');
  }
  return ctx;
}

/**
 * Forces the dark theme for everything inside, regardless of the user's
 * appearance setting. Used for the Revolut-style entry + onboarding flow so
 * every existing control (sliders, rulers, cards) renders on the dark palette.
 */
export function ForceDarkTheme({ children }: { children: React.ReactNode }) {
  const dark = themes.forestEliteNight;
  const value = useMemo(
    () => ({
      colors: dark.colors,
      commonStyles: createCommonStyles(dark.colors),
      buttonStyles: createButtonStyles(dark.colors),
      themeKey: 'forestEliteNight' as ThemeKey,
      isDark: true,
    }),
    [dark]
  );
  return (
    <ThemeContext.Provider value={value}>
      <StatusBar style="light" />
      {children}
    </ThemeContext.Provider>
  );
}

/**
 * Forces the light theme for everything inside, regardless of the user's
 * appearance setting. Used for the onboarding flow so every control (sliders,
 * rulers, cards) renders on the clean light palette.
 */
export function ForceLightTheme({ children }: { children: React.ReactNode }) {
  const light = themes.forestElite;
  const value = useMemo(
    () => ({
      colors: light.colors,
      commonStyles: createCommonStyles(light.colors),
      buttonStyles: createButtonStyles(light.colors),
      themeKey: 'forestElite' as ThemeKey,
      isDark: false,
    }),
    [light]
  );
  return (
    <ThemeContext.Provider value={value}>
      <StatusBar style="dark" />
      {children}
    </ThemeContext.Provider>
  );
}
