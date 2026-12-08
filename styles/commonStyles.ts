import { StyleSheet, Platform } from 'react-native';
import { radius, spacing, elevation } from './tokens';
import { themes } from '../theme/themes';
import { createCommonStyles, createButtonStyles } from './themedStyles';

/** Default theme colors. For themed UI, use useTheme() from theme/useTheme. */
export const colors = themes.forestElite.colors;

/** Default common styles. For themed UI, use useTheme().commonStyles. */
export const commonStyles = createCommonStyles(colors);

/** Default button styles. For themed UI, use useTheme().buttonStyles. */
export const buttonStyles = createButtonStyles(colors) as {
  primary: object;
  secondary: object;
  text: object;
  outline: object;
  icon: object;
};
