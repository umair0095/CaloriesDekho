/**
 * Fixed dark "Revolut-style" palette for the entry flow (splash, welcome, sign
 * up / sign in). Independent of the app's light/dark theme so these screens
 * always read as a bold, premium dark surface — using CaloriesDekho's own green
 * + gold accents rather than Revolut's blue.
 */
export const AUTH = {
  // Deep green-black gradient field (top → bottom).
  bgTop: '#0C2A20',
  bgMid: '#0A1A14',
  bgBottom: '#04100B',
  gradient: ['#0C2A20', '#0A1A14', '#04100B'] as const,

  text: '#FFFFFF',
  textMuted: 'rgba(255,255,255,0.62)',
  textFaint: 'rgba(255,255,255,0.40)',

  accent: '#3DAB84', // brand green, tuned for dark backgrounds
  accentDeep: '#2E7D5B',
  gold: '#E8B84A', // desi gold highlight

  // Frosted surfaces + inputs on the dark field.
  surface: 'rgba(255,255,255,0.07)',
  surfaceStrong: 'rgba(255,255,255,0.12)',
  border: 'rgba(255,255,255,0.14)',
  borderStrong: 'rgba(255,255,255,0.28)',

  // Primary CTA: solid accent, near-black text (Revolut-esque high contrast).
  primaryBtn: '#FFFFFF',
  primaryBtnText: '#04140E',
  onAccentText: '#04140E',

  error: '#FF6B6B',
  errorSurface: 'rgba(255,107,107,0.14)',
  success: '#4ADE80',
};
