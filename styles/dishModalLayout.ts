/**
 * Shared max width for food modals (DishCard, ManualDishCard) so they match
 * regardless of content. Capped with horizontal margin for small phones.
 * Uses lazy Dimensions read so the module never throws if RN isn't ready at import time.
 */
function readWindowWidth(): number {
  try {
    const { Dimensions } = require('react-native') as typeof import('react-native');
    if (Dimensions?.get) {
      return Dimensions.get('window').width;
    }
  } catch {
    /* metro / web edge cases */
  }
  return 390;
}

/** Wider modal for easier reading; still clears screen edges on small phones. */
export const DISH_MODAL_INNER_MAX_WIDTH = Math.min(404, readWindowWidth() - 36);

/**
 * Max height for DishCard / ManualDishCard modals.
 * Reserves safe-area + modal edge padding so the card is not clipped top/bottom.
 */
export function dishModalCardHeight(
  windowHeight: number,
  safeVertical = 0,
  edgeInset = 16,
): number {
  const edgeReserve = edgeInset * 2 + 24;
  const available = windowHeight - safeVertical - edgeReserve;
  return Math.max(300, Math.min(windowHeight * 0.86, 720, available));
}
