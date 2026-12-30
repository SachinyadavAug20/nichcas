import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { isPassActive, passExpiryDate } from '../lib/plans';

export type PlanId = 'free' | 'pro' | 'pass';

export interface Invoice {
  id: string;
  date: string;
  description: string;
  amount: number;
  currency: 'USD' | 'INR';
  status: 'paid';
}

interface UpgradeInput {
  plan: Exclude<PlanId, 'free'>;
  amount: number;
  currency: 'USD' | 'INR';
  orderId: string;
  description: string;
}

interface SessionState {
  handle: string | null;
  email: string | null;
  provider: string | null;
  memberSince: string | null;
  plan: PlanId;
  /** ISO timestamp for the 7-Day Launch Pass; null for free/pro. */
  passExpiresAt: string | null;
  exportsUsed: number;
  invoices: Invoice[];
  signIn: (provider: string, email?: string) => void;
  signOut: () => void;
  setHandle: (handle: string) => void;
  recordExport: () => void;
  upgrade: (input: UpgradeInput) => void;
  cancelPlan: () => void;
  hasProAccess: () => boolean;
}

function handleFromEmail(email: string): string {
  const cleaned = email
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 22);
  return cleaned || 'maker';
}

export const useSession = create<SessionState>()(
  persist(
    (set, get) => ({
      handle: null,
      email: null,
      provider: null,
      memberSince: null,
      plan: 'free',
      passExpiresAt: null,
      exportsUsed: 0,
      invoices: [],
      signIn: (provider, email) => {
        const handle =
          email && email.includes('@')
            ? handleFromEmail(email)
            : provider === 'github'
              ? 'peahen_dev'
              : provider === 'google'
                ? 'alex.creates'
                : 'studio_maker';
        set({
          handle,
          email: email ?? `${handle}@example.com`,
          provider,
          memberSince: get().memberSince ?? new Date().toISOString(),
        });
      },
      signOut: () => {
        set({
          handle: null,
          email: null,
          provider: null,
          memberSince: null,
          plan: 'free',
          passExpiresAt: null,
          exportsUsed: Math.min(1, get().exportsUsed),
          invoices: [],
        });
      },
      setHandle: (handle) => {
        const clean = handle.trim().replace(/^@/, '');
        if (!clean) return;
        const current = get();
        set({
          handle: clean,
          email: current.email ?? `${clean}@example.com`,
          provider: current.provider ?? 'demo',
          memberSince: current.memberSince ?? new Date().toISOString(),
        });
      },
      recordExport: () => {
        const { plan, passExpiresAt, exportsUsed } = get();
        if (effectivePlan(plan, passExpiresAt) === 'free') {
          set({ exportsUsed: Math.min(1, exportsUsed + 1) });
        }
      },
      upgrade: ({ plan, amount, currency, orderId, description }) => {
        const existing = get().invoices;
        const invoice: Invoice = {
          id: orderId,
          date: new Date().toISOString(),
          description,
          amount,
          currency,
          status: 'paid',
        };
        set({
          plan,
          passExpiresAt: plan === 'pass' ? passExpiryDate() : null,
          invoices: existing.some((item) => item.id === orderId) ? existing : [invoice, ...existing],
        });
      },
      cancelPlan: () => set({ plan: 'free', passExpiresAt: null }),
      hasProAccess: () => effectivePlan(get().plan, get().passExpiresAt) !== 'free',
    }),
    {
      name: 'nihcas.session.v1',
      version: 1,
    },
  ),
);

/** Collapses an expired 7-Day Launch Pass back to the free plan. */
export function effectivePlan(plan: PlanId, passExpiresAt?: string | null, now: number = Date.now()): PlanId {
  if (plan === 'pass') return isPassActive(passExpiresAt, now) ? 'pass' : 'free';
  return plan;
}

export const canExportWithPlan = (
  plan: PlanId,
  exportsUsed: number,
  passExpiresAt: string | null = null,
  now: number = Date.now(),
): boolean => {
  const active = effectivePlan(plan, passExpiresAt, now);
  return active !== 'free' || exportsUsed < 1;
};
