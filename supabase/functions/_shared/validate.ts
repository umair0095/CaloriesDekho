/** Server-side validation — keep limits aligned with constants/validation.ts */

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export const LIMITS = {
  subject: 100,
  message: 2000,
  searchQuery: 120,
  promoCode: 32,
  name: 80,
  dishName: 120,
  weightNote: 200,
  calories: { min: 500, max: 5000 },
  protein: { min: 0, max: 500 },
  carbs: { min: 0, max: 500 },
  fat: { min: 0, max: 200 },
  weight: { min: 20, max: 300 },
  height: { min: 100, max: 250 },
  age: { min: 13, max: 120 },
} as const;

const REQUEST_TYPES = new Set([
  'feedback',
  'suggestion',
  'request',
  'question',
  'dish_request',
  'dietitian_connect',
  'trainer_connect',
]);

const GOALS = new Set(['lose', 'maintain', 'gain']);
const SEXES = new Set(['male', 'female']);

function stripControl(input: string, allowNewlines: boolean): string {
  if (!input) return '';
  if (allowNewlines) return input.replace(CONTROL_CHARS, '');
  return input.replace(CONTROL_CHARS, '').replace(/[\r\n]+/g, ' ');
}

export function stripHtmlLike(raw: string): string {
  return String(raw ?? '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '');
}

export function sanitizeText(raw: unknown, maxLength: number): string {
  let s = stripControl(String(raw ?? ''), false).replace(/\s+/g, ' ').trim();
  s = stripHtmlLike(s);
  return s.slice(0, maxLength);
}

export function sanitizeMultiline(raw: unknown, maxLength: number): string {
  let s = stripControl(String(raw ?? ''), true);
  s = s.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n{3,}/g, '\n\n');
  s = stripHtmlLike(s);
  return s.trim().slice(0, maxLength);
}

export function sanitizeSearchQuery(raw: unknown): string {
  let s = stripControl(String(raw ?? ''), false).replace(/\s+/g, ' ');
  s = stripHtmlLike(s);
  return s.slice(0, LIMITS.searchQuery);
}

export function sanitizePromoCode(raw: unknown): string {
  return stripControl(String(raw ?? ''), false)
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, LIMITS.promoCode);
}

function clampInt(n: number, min: number, max: number): number | null {
  if (!Number.isFinite(n)) return null;
  const v = Math.round(n);
  if (v < min || v > max) return null;
  return v;
}

function clampNum(n: number, min: number, max: number): number | null {
  if (!Number.isFinite(n)) return null;
  if (n < min || n > max) return null;
  return Math.round(n * 10) / 10;
}

export type ValidatedFeedback = {
  requestType: string;
  subject: string;
  message: string;
};

export function validateFeedbackBody(body: unknown): ValidatedFeedback | string {
  if (!body || typeof body !== 'object') return 'Invalid body';
  const o = body as Record<string, unknown>;
  const requestType = String(o.requestType ?? o.request_type ?? '').trim();
  if (!REQUEST_TYPES.has(requestType)) return 'Invalid request type';
  const subject = sanitizeText(o.subject, LIMITS.subject);
  const message = sanitizeMultiline(o.message, LIMITS.message);
  if (!subject) return 'Subject is required';
  if (!message) return 'Message is required';
  return { requestType, subject, message };
}

export function validateSearchBody(body: unknown): { query: string; limit: number } | string {
  if (!body || typeof body !== 'object') return 'Invalid body';
  const o = body as Record<string, unknown>;
  const query = sanitizeSearchQuery(o.query ?? o.q);
  if (!query || query.length < 2) return 'Query must be at least 2 characters';
  const limRaw = Number(o.limit ?? o.lim ?? 15);
  const limit = clampInt(limRaw, 1, 50) ?? 15;
  return { query, limit };
}

export function validatePromoRedeemBody(body: unknown): { code: string } | string {
  if (!body || typeof body !== 'object') return 'Invalid body';
  const o = body as Record<string, unknown>;
  const code = sanitizePromoCode(o.code ?? o.promoCode);
  if (!code) return 'No code entered';
  return { code };
}

export type ValidatedProfilePatch = {
  name?: string;
  phoneNumber?: string | null;
  signupPromoCode?: string | null;
  age?: number;
  sex?: 'male' | 'female';
  height?: number;
  weight?: number;
  bodyFatPercent?: number | null;
  targetWeight?: number | null;
  startWeightKg?: number | null;
  stepsPerWeek?: number;
  gymHoursPerWeek?: number;
  goal?: 'lose' | 'maintain' | 'gain';
  bmr?: number;
  tdee?: number;
  dailyCalories?: number;
  proteinTarget?: number;
  carbsTarget?: number;
  fatTarget?: number;
};

export function validateProfileBody(body: unknown): ValidatedProfilePatch | string {
  if (!body || typeof body !== 'object') return 'Invalid body';
  const o = body as Record<string, unknown>;
  const out: ValidatedProfilePatch = {};

  if (o.name !== undefined) {
    const name = sanitizeText(o.name, LIMITS.name);
    if (name.length < 2) return 'Name must be at least 2 characters';
    out.name = name;
  }

  if (o.phoneNumber !== undefined || o.phone_number !== undefined) {
    const raw = o.phoneNumber ?? o.phone_number;
    if (raw === null || raw === '') {
      out.phoneNumber = null;
    } else {
      const phone = String(raw).trim().replace(/[^\d+]/g, '').slice(0, 20);
      out.phoneNumber = phone || null;
    }
  }

  if (o.signupPromoCode !== undefined || o.signup_promo_code !== undefined) {
    const raw = o.signupPromoCode ?? o.signup_promo_code;
    if (raw === null || raw === '') out.signupPromoCode = null;
    else out.signupPromoCode = sanitizePromoCode(raw) || null;
  }

  if (o.age !== undefined) {
    const age = clampInt(Number(o.age), LIMITS.age.min, LIMITS.age.max);
    if (age === null) return 'Invalid age';
    out.age = age;
  }

  if (o.sex !== undefined) {
    const sex = String(o.sex);
    if (!SEXES.has(sex)) return 'Invalid sex';
    out.sex = sex as 'male' | 'female';
  }

  if (o.height !== undefined || o.height_cm !== undefined) {
    const h = clampNum(Number(o.height ?? o.height_cm), LIMITS.height.min, LIMITS.height.max);
    if (h === null) return 'Invalid height';
    out.height = h;
  }

  if (o.weight !== undefined || o.weight_kg !== undefined) {
    const w = clampNum(Number(o.weight ?? o.weight_kg), LIMITS.weight.min, LIMITS.weight.max);
    if (w === null) return 'Invalid weight';
    out.weight = w;
  }

  if (o.bodyFatPercent !== undefined || o.body_fat_percent !== undefined) {
    const raw = o.bodyFatPercent ?? o.body_fat_percent;
    if (raw === null || raw === '') out.bodyFatPercent = null;
    else {
      const bf = clampNum(Number(raw), 3, 60);
      if (bf === null) return 'Invalid body fat';
      out.bodyFatPercent = bf;
    }
  }

  if (o.targetWeight !== undefined || o.target_weight_kg !== undefined) {
    const raw = o.targetWeight ?? o.target_weight_kg;
    if (raw === null) out.targetWeight = null;
    else {
      const tw = clampNum(Number(raw), LIMITS.weight.min, LIMITS.weight.max);
      if (tw === null) return 'Invalid target weight';
      out.targetWeight = tw;
    }
  }

  if (o.startWeightKg !== undefined || o.start_weight_kg !== undefined) {
    const raw = o.startWeightKg ?? o.start_weight_kg;
    if (raw === null) out.startWeightKg = null;
    else {
      const sw = clampNum(Number(raw), LIMITS.weight.min, LIMITS.weight.max);
      if (sw === null) return 'Invalid start weight';
      out.startWeightKg = sw;
    }
  }

  if (o.stepsPerWeek !== undefined || o.steps_per_week !== undefined) {
    const s = clampInt(Number(o.stepsPerWeek ?? o.steps_per_week), 0, 100000);
    if (s === null) return 'Invalid steps per week';
    out.stepsPerWeek = s;
  }

  if (o.gymHoursPerWeek !== undefined || o.gym_hours_per_week !== undefined) {
    const g = clampNum(Number(o.gymHoursPerWeek ?? o.gym_hours_per_week), 0, 40);
    if (g === null) return 'Invalid gym hours';
    out.gymHoursPerWeek = g;
  }

  if (o.goal !== undefined) {
    const goal = String(o.goal);
    if (!GOALS.has(goal)) return 'Invalid goal';
    out.goal = goal as 'lose' | 'maintain' | 'gain';
  }

  if (o.bmr !== undefined) {
    const b = clampInt(Number(o.bmr), 800, 4000);
    if (b === null) return 'Invalid BMR';
    out.bmr = b;
  }

  if (o.tdee !== undefined) {
    const t = clampInt(Number(o.tdee), 1000, 6000);
    if (t === null) return 'Invalid TDEE';
    out.tdee = t;
  }

  if (o.dailyCalories !== undefined || o.daily_calories !== undefined) {
    const c = clampInt(
      Number(o.dailyCalories ?? o.daily_calories),
      LIMITS.calories.min,
      LIMITS.calories.max,
    );
    if (c === null) return 'Invalid daily calories';
    out.dailyCalories = c;
  }

  if (o.proteinTarget !== undefined || o.protein_target !== undefined) {
    const p = clampNum(
      Number(o.proteinTarget ?? o.protein_target),
      LIMITS.protein.min,
      LIMITS.protein.max,
    );
    if (p === null) return 'Invalid protein target';
    out.proteinTarget = p;
  }

  if (o.carbsTarget !== undefined || o.carbs_target !== undefined) {
    const c = clampNum(Number(o.carbsTarget ?? o.carbs_target), LIMITS.carbs.min, LIMITS.carbs.max);
    if (c === null) return 'Invalid carbs target';
    out.carbsTarget = c;
  }

  if (o.fatTarget !== undefined || o.fat_target !== undefined) {
    const f = clampNum(Number(o.fatTarget ?? o.fat_target), LIMITS.fat.min, LIMITS.fat.max);
    if (f === null) return 'Invalid fat target';
    out.fatTarget = f;
  }

  if (Object.keys(out).length === 0) return 'No fields to update';
  return out;
}

export type ValidatedIapReceipt = {
  platform: 'appstore' | 'googleplay';
  receiptData: string;
  productId?: string;
  transactionId?: string | null;
  packageName?: string;
};

export function validateIapReceiptBody(body: unknown): ValidatedIapReceipt | string {
  if (!body || typeof body !== 'object') return 'Invalid body';
  const o = body as Record<string, unknown>;
  const platform = String(o.platform ?? '');
  if (platform !== 'appstore' && platform !== 'googleplay') return 'Invalid platform';
  const receiptData = String(o.receiptData ?? o.receipt_data ?? '').trim();
  if (!receiptData || receiptData.length > 200_000) return 'Invalid receipt data';
  const productId = o.productId != null ? sanitizeText(o.productId, 120) : undefined;
  const transactionId =
    o.transactionId != null ? sanitizeText(o.transactionId, 120) || null : undefined;
  const packageName = o.packageName != null ? sanitizeText(o.packageName, 120) : undefined;
  return { platform, receiptData, productId, transactionId, packageName };
}
