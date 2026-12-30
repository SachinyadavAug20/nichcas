export type PaidPlan = 'pro' | 'pass';
export type CurrencyCode = 'USD' | 'INR';

export const PRO_MONTHLY: Record<CurrencyCode, number> = { USD: 12, INR: 999 };
export const PASS_ONCE: Record<CurrencyCode, number> = { USD: 79, INR: 6499 };

export function isPaidPlan(value: string | null | undefined): value is PaidPlan {
  return value === 'pro' || value === 'pass';
}

export function priceFor(plan: PaidPlan, currency: CurrencyCode = 'USD'): number {
  return plan === 'pro' ? PRO_MONTHLY[currency] : PASS_ONCE[currency];
}

export function makeOrderId(): string {
  const bytes = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  const code = Array.from(bytes)
    .map((value) => (value % 36).toString(36).toUpperCase())
    .join('');
  return `NHC-${code}`;
}
