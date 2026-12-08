import { Platform } from 'react-native';

/** Shared font families. `serif` is the app's display/title face (Add Food tab style). */
export const fonts = {
  serif: Platform.select({ ios: 'Georgia', android: 'serif', default: undefined }) as string | undefined,
};

export const spacing = {
  xs: 4,
  sm: 8,
  smh: 10,
  sm2: 12,
  sm3: 11,
  md2: 14,
  md: 16,
  mdl: 18,
  lgh: 20,
  lg: 24,
  lgl: 28,
  xl: 32,
  xxl: 40,
};

export const radius = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  lgh: 20,
  xl: 22,
  pill: 999,
  card: 16,
};

export const elevation = {
  soft: {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 2,
  },
  medium: {
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 14,
    elevation: 4,
  },
  strong: {
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 6,
  },
};
