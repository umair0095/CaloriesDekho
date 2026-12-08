import { useThemeContext } from './ThemeProvider';

/**
 * Returns the currently selected theme (colors, metadata, styled commonStyles & buttonStyles).
 * Must be used within ThemeProvider. Use throughout the app instead of hardcoded colors.
 *
 * @example
 * const { colors, commonStyles, buttonStyles } = useTheme();
 * <View style={[commonStyles.container, { backgroundColor: colors.primary }]} />
 */
export function useTheme() {
  const ctx = useThemeContext();
  return {
    colors: ctx.colors,
    commonStyles: ctx.commonStyles,
    buttonStyles: ctx.buttonStyles,
    themeKey: ctx.themeKey,
    isDark: ctx.isDark,
  };
}
