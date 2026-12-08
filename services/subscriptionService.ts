import type { User } from '../types';

/**
 * Subscription / Premium.
 *
 * The paywall UI (components/account/PremiumScreen.tsx) is complete. The actual
 * store purchase is intentionally NOT faked here: unlocking Premium must go
 * through a verified store receipt so it can't be bypassed on-device.
 *
 * To go live, wire `startPurchase` to an IAP SDK (react-native-iap or
 * expo-in-app-purchases), then POST the receipt to a `verify-receipt` edge
 * function (a `validateIapReceiptBody` validator already exists in
 * supabase/functions/_shared/validate.ts) which flips
 * `personal_profile.subscription_status` to 'premium'. On the next profile
 * fetch, `user.subscriptionStatus` updates and the paywall hides itself.
 */

export type PremiumPlanId = 'monthly' | 'annual';

export interface PremiumPlan {
  id: PremiumPlanId;
  /** Store product identifier (App Store / Play Console). */
  productId: string;
  label: string;
  /** Displayed price — replaced by the live store price once IAP is wired. */
  price: string;
  period: string;
  /** Optional savings tag for the annual plan. */
  tag?: string;
  highlighted?: boolean;
}

export const PREMIUM_PLANS: PremiumPlan[] = [
  { id: 'annual', productId: 'cd_premium_annual', label: 'Annual', price: 'Rs 3,900', period: 'per year', tag: 'Save 35%', highlighted: true },
  { id: 'monthly', productId: 'cd_premium_monthly', label: 'Monthly', price: 'Rs 499', period: 'per month' },
];

export interface PremiumBenefit { icon: string; title: string; desc: string }

export const PREMIUM_BENEFITS: PremiumBenefit[] = [
  { icon: 'analytics-outline', title: 'Advanced insights', desc: 'Deeper trends, your real TDEE, and weekly breakdowns.' },
  { icon: 'infinite-outline', title: 'Unlimited history', desc: 'Look back across all your logs, not just recent days.' },
  { icon: 'restaurant-outline', title: 'Smart meal tools', desc: 'Priority dish requests and richer macro planning.' },
  { icon: 'sparkles-outline', title: 'Early access', desc: 'New features land for Premium members first.' },
];

export interface PurchaseResult {
  ok: boolean;
  /** Present when ok is false. */
  reason?: 'unavailable' | 'cancelled' | 'error';
  message?: string;
}

export const SubscriptionService = {
  /** True when the account currently has paid access. */
  isActive(user: Pick<User, 'subscriptionStatus'>): boolean {
    return user.subscriptionStatus === 'premium' || user.subscriptionStatus === 'trialing';
  },

  /**
   * Kick off a store purchase for the given plan.
   *
   * INTEGRATION POINT: replace the body with the IAP SDK flow:
   *   1. request the product `plan.productId` and present the store sheet
   *   2. on success, send the receipt to the `verify-receipt` edge function
   *   3. return { ok: true } — the caller re-fetches the profile
   * Until that's wired, purchasing is reported as unavailable so nothing is
   * unlocked without a real, verified transaction.
   */
  async startPurchase(_plan: PremiumPlan): Promise<PurchaseResult> {
    return { ok: false, reason: 'unavailable', message: 'In-app purchases aren’t set up yet.' };
  },

  /** Restore a previous purchase (App Store / Play). Same integration seam. */
  async restore(): Promise<PurchaseResult> {
    return { ok: false, reason: 'unavailable', message: 'In-app purchases aren’t set up yet.' };
  },
};
