import {
  sanitizeEmail,
  sanitizeMultiline,
  sanitizePromoCode,
  sanitizeSearchQuery,
  sanitizeText,
  stripHtmlLike,
} from '../sanitize';

describe('sanitize', () => {
  it('strips control characters from plain text', () => {
    expect(sanitizeText('hello\u0000world')).toBe('helloworld');
  });

  it('normalizes email', () => {
    expect(sanitizeEmail('  User@Example.COM  ')).toBe('user@example.com');
  });

  it('normalizes promo codes', () => {
    expect(sanitizePromoCode(' creator-50a! ')).toBe('CREATOR-50A');
  });

  it('limits multiline length', () => {
    expect(sanitizeMultiline('a\n\n\n\nb', 10).length).toBeLessThanOrEqual(10);
  });

  it('preserves trailing space in search queries while typing', () => {
    expect(sanitizeSearchQuery('chicken ')).toBe('chicken ');
    expect(sanitizeSearchQuery('200g chicken + ')).toBe('200g chicken + ');
  });

  it('preserves trailing space in multiline while typing', () => {
    expect(sanitizeMultiline('200g chicken + ')).toBe('200g chicken + ');
  });

  it('strips html-like content', () => {
    expect(stripHtmlLike('<script>alert(1)</script>hi')).toBe('hi');
  });
});
