export function getPasswordStrength(password: string): { label: string; score: number } {
  if (!password) return { label: 'Enter password', score: 0 };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[a-zA-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^a-zA-Z0-9]/.test(password)) score += 1;
  if (score <= 1) return { label: 'Weak', score };
  if (score <= 3) return { label: 'Medium', score };
  return { label: 'Strong', score };
}
