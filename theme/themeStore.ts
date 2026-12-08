import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ThemeKey } from './themes';
import { defaultThemeKey, resolveThemeKeyForScheme } from './themes';

const STORAGE_KEY = 'caloriesdekho_theme';

export type AppearanceMode = 'system' | 'light' | 'dark';

interface ThemeState {
  appearanceMode: AppearanceMode;
  currentThemeKey: ThemeKey;
  setAppearanceMode: (
    mode: AppearanceMode,
    systemScheme?: 'light' | 'dark' | null | undefined,
  ) => void;
  resolveTheme: (systemScheme: 'light' | 'dark' | null | undefined) => ThemeKey;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      appearanceMode: 'system',
      currentThemeKey: defaultThemeKey,
      setAppearanceMode: (appearanceMode, systemScheme) => {
        const key = resolveThemeKeyForScheme(appearanceMode, systemScheme);
        set({ appearanceMode, currentThemeKey: key });
      },
      resolveTheme: (systemScheme) => {
        const mode = get().appearanceMode;
        const key = resolveThemeKeyForScheme(mode, systemScheme);
        set({ currentThemeKey: key });
        return key;
      },
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
