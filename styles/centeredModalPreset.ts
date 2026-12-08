import type { ViewStyle } from 'react-native';

/** Shared layout for feedback picker, paywall, and other centered menu modals. */
export const CENTERED_MENU_MODAL = {
  innerMaxWidth: 520,
  edgeInset: 12,
  cardMaxWidth: 520,
  /** Matches `FeedbackRequestTypePicker` max height rule. */
  maxHeightCap: 640,
  heightRatio: 0.92,
} as const;

export function centeredMenuModalCardStyle(windowHeight: number): ViewStyle {
  return {
    width: '100%',
    maxWidth: CENTERED_MENU_MODAL.cardMaxWidth,
    alignSelf: 'center',
    maxHeight: Math.min(windowHeight * CENTERED_MENU_MODAL.heightRatio, CENTERED_MENU_MODAL.maxHeightCap),
  };
}
