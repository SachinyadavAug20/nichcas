export type PaidPlan = 'pro' | 'pass';
export type CurrencyCode = 'USD' | 'INR';

/** Pro is $9/mo in USD or ₹299/mo in INR. */
export const PRO_MONTHLY: Record<CurrencyCode, number> = { USD: 9, INR: 299 };

/** The 7-Day Launch Pass is a single $15 purchase, always billed in USD. */
export const LAUNCH_PASS_USD = 15;
export const LAUNCH_PASS_DAYS = 7;
export const LAUNCH_PASS_MS = LAUNCH_PASS_DAYS * 24 * 60 * 60 * 1000;

/** Legacy export kept for simple lookups; pass pricing is USD-only. */
export const PASS_ONCE: Record<CurrencyCode, number> = {
  USD: LAUNCH_PASS_USD,
  INR: LAUNCH_PASS_USD,
};

export function isPaidPlan(value: string | null | undefined): value is PaidPlan {
  return value === 'pro' || value === 'pass';
}

/** Launch Pass is always charged in USD, even if the pricing toggle is set to INR. */
export function currencyForPlan(plan: PaidPlan, requested: CurrencyCode = 'USD'): CurrencyCode {
  return plan === 'pass' ? 'USD' : requested;
}

export function priceFor(plan: PaidPlan, currency: CurrencyCode = 'USD'): number {
  return plan === 'pro' ? PRO_MONTHLY[currency] : LAUNCH_PASS_USD;
}

export function passExpiryDate(from: number = Date.now()): string {
  return new Date(from + LAUNCH_PASS_MS).toISOString();
}

export function isPassActive(passExpiresAt: string | null | undefined, now: number = Date.now()): boolean {
  if (!passExpiresAt) return false;
  const expires = Date.parse(passExpiresAt);
  return Number.isFinite(expires) && expires > now;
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
