/**
 * Client-side input sanitization before validation and Supabase writes.
 * Strips control characters, enforces length limits, normalizes formats.
 */

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export type SanitizeKind =
  | 'plain'
  | 'multiline'
  | 'email'
  | 'password'
  | 'promo'
  | 'phone'
  | 'search'
  | 'name';

export interface SanitizeOptions {
  maxLength?: number;
  allowNewlines?: boolean;
}

function stripControl(input: string, allowNewlines: boolean): string {
  if (!input) return '';
  if (allowNewlines) {
    return input.replace(CONTROL_CHARS, '');
  }
  return input.replace(CONTROL_CHARS, '').replace(/[\r\n]+/g, ' ');
}

/** General single-line text (names, subjects, dish titles). */
export function sanitizeText(raw: string, maxLength = 500, options?: SanitizeOptions): string {
  const allowNewlines = options?.allowNewlines ?? false;
  let s = stripControl(String(raw ?? ''), allowNewlines);
  if (allowNewlines) {
    s = s
      .split('\n')
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .join('\n');
  } else {
    s = s.replace(/\s+/g, ' ').trim();
  }
  const cap = options?.maxLength ?? maxLength;
  return s.slice(0, cap);
}

/**
 * Single-line text WHILE TYPING (dish names, serving labels, etc).
 * Strips control chars and caps length, but does NOT trim or collapse whitespace —
 * doing that on every keystroke deletes the trailing space you just typed, making
 * it impossible to type spaces between words. Call `sanitizeText` on submit to
 * trim/normalize the final value.
 */
export function sanitizeTextInput(raw: string, maxLength = 500): string {
  return stripControl(String(raw ?? ''), false).slice(0, maxLength);
}

/**
 * Multi-line text while typing (text log, notes).
 * Do not trim — trimming on every keystroke removes trailing spaces between tokens.
 */
export function sanitizeMultiline(raw: string, maxLength = 2000): string {
  let s = stripControl(String(raw ?? ''), true);
  s = s.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  s = s.replace(/\n{3,}/g, '\n\n');
  return s.slice(0, maxLength);
}

/** Email for auth — trim, lowercase, remove spaces. */
export function sanitizeEmail(raw: string): string {
  return stripControl(String(raw ?? ''), false)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .slice(0, 254);
}

/** Password — only strip control chars; do not trim middle spaces. */
export function sanitizePassword(raw: string): string {
  return stripControl(String(raw ?? ''), false).slice(0, 128);
}

/** Creator / promo codes. */
export function sanitizePromoCode(raw: string): string {
  return stripControl(String(raw ?? ''), false)
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
}

/** Phone — digits and leading + only. */
export function sanitizePhone(raw: string): string {
  const s = String(raw ?? '').trim();
  const plus = s.startsWith('+') ? '+' : '';
  const digits = s.replace(/[^\d]/g, '');
  return (plus + digits).slice(0, 20);
}

/**
 * Food search queries while typing.
 * Do not trim — trimming on every keystroke removes trailing spaces so users cannot type "chicken rice".
 */
export function sanitizeSearchQuery(raw: string, maxLength = 120): string {
  let s = stripControl(String(raw ?? ''), false);
  s = s.replace(/\s+/g, ' ');
  return s.slice(0, maxLength);
}

/** Display name. */
export function sanitizeName(raw: string): string {
  return sanitizeText(raw, 80, { maxLength: 80 });
}

/** Numeric string for weight/calories inputs (digits + one decimal). */
export function sanitizeIntegerInput(raw: string, maxLength = 8): string {
  return raw.replace(/\D/g, '').slice(0, maxLength);
}

export function sanitizeDecimalInput(raw: string, maxLength = 12): string {
  let s = String(raw ?? '').replace(/[^\d.]/g, '');
  const parts = s.split('.');
  if (parts.length > 2) {
    s = `${parts[0]}.${parts.slice(1).join('')}`;
  }
  return s.slice(0, maxLength);
}

/** OTP / short codes — digits only. */
export function sanitizeOtp(raw: string, length = 8): string {
  return String(raw ?? '')
    .replace(/\D/g, '')
    .slice(0, length);
}

export function sanitizeByKind(raw: string, kind: SanitizeKind, maxLength?: number): string {
  switch (kind) {
    case 'email':
      return sanitizeEmail(raw);
    case 'password':
      return sanitizePassword(raw);
    case 'promo':
      return sanitizePromoCode(raw);
    case 'phone':
      return sanitizePhone(raw);
    case 'search':
      return sanitizeSearchQuery(raw, maxLength ?? 120);
    case 'name':
      return sanitizeName(raw);
    case 'multiline':
      return sanitizeMultiline(raw, maxLength ?? 2000);
    case 'plain':
    default:
      return sanitizeText(raw, maxLength ?? 500, { maxLength });
  }
}

/** Block obvious HTML/script injection in user-visible text. */
export function stripHtmlLike(raw: string): string {
  return String(raw ?? '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '');
}

export function sanitizeForDatabaseText(raw: string, maxLength = 2000): string {
  return stripHtmlLike(sanitizeMultiline(raw, maxLength).trim());
}
