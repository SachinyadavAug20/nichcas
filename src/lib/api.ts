/**
 * Thin API client for the optional NIHCAS backend.
 *
 * When ``VITE_MOCK_AUTH=true`` (the local demo default) every method resolves
 * without touching the network, so the entire frontend works offline with zero
 * API keys. Unset ``VITE_MOCK_AUTH`` and point ``VITE_API_BASE_URL`` at a
 * running backend to enforce the 1-free-export gate, OAuth sessions, billing
 * checkout, showcase, and waitlist server-side.
 *
 * Never read, print, or commit ``.env*`` files through this module.
 */

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://127.0.0.1:8000';
export const MOCK_AUTH = import.meta.env.VITE_MOCK_AUTH === 'true';

export interface ApiUser {
  id: string;
  email: string | null;
  handle: string | null;
  provider: string | null;
  plan: 'free' | 'pro' | 'pass';
  passExpiresAt: string | null;
  exportsUsed: number;
}

export interface ExportAuthorizeResult {
  authorized: boolean;
  exportsUsed: number;
  exportsLimit: number | null;
  message: string | null;
}

export interface ShowcaseItem {
  id: string;
  slug: string;
  title: string;
  creatorHandle: string | null;
  imageUrl: string | null;
  likes: number;
  createdAt: string | null;
}

class ApiClient {
  private base: string;

  constructor(base: string) {
    this.base = base.replace(/\/$/, '');
  }

  private headers(extra: Record<string, string> = {}): HeadersInit {
    return { 'Content-Type': 'application/json', ...extra };
  }

  private async request<T>(input: RequestInfo | URL, init?: RequestInit): Promise<T> {
    const res = await fetch(input, init);
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(body || `Request failed (${res.status})`);
    }
    return (await res.json()) as T;
  }

  /* ──────── auth ──────── */

  async signIn(provider: string, email?: string): Promise<{ accessToken: string } | null> {
    if (MOCK_AUTH) return null;
    const { access_token } = await this.request<{ access_token: string }>(
      `${this.base}/auth/${provider}`,
      {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ provider, email }),
      },
    );
    return { accessToken: access_token };
  }

  async me(accessToken: string): Promise<ApiUser | null> {
    if (MOCK_AUTH) return null;
    return this.request<ApiUser>(`${this.base}/auth/me`, {
      headers: this.headers({ Authorization: `Bearer ${accessToken}` }),
    });
  }

  /* ──────── export gate ──────── */

  async authorizeExport(
    accessToken: string,
    format: string
  ): Promise<ExportAuthorizeResult> {
    if (MOCK_AUTH) {
      return { authorized: true, exportsUsed: 0, exportsLimit: null, message: null };
    }
    return this.request<ExportAuthorizeResult>(
      `${this.base}/api/export/authorize`,
      {
        method: 'POST',
        headers: this.headers({ Authorization: `Bearer ${accessToken}` }),
        body: JSON.stringify({ format }),
      },
    );
  }

  /* ──────── billing ──────── */

  async checkout(
    accessToken: string,
    plan: string,
    currency: string
  ): Promise<{
    orderId: string;
    plan: string;
    amount: number;
    currency: string;
    checkoutUrl: string;
  }> {
    if (MOCK_AUTH) {
      return { orderId: 'MOCK', plan, amount: 0, currency, checkoutUrl: '' };
    }
    return this.request<{
      order_id: string;
      plan: string;
      amount: number;
      currency: string;
      checkout_url: string;
    }>(`${this.base}/api/billing/checkout`, {
      method: 'POST',
      headers: this.headers({ Authorization: `Bearer ${accessToken}` }),
      body: JSON.stringify({ plan, currency }),
    }).then(({ order_id, plan, amount, currency, checkout_url }) => ({
      orderId: order_id,
      plan,
      amount,
      currency,
      checkoutUrl: checkout_url,
    }));
  }

  async webhook(event: string, data: Record<string, unknown>): Promise<{ received: boolean }> {
    if (MOCK_AUTH) return { received: true };
    return this.request<{ received: boolean }>(`${this.base}/api/billing/webhook`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ event, data }),
    });
  }

  /* ──────── showcase & waitlist ──────── */

  async showcase(): Promise<ShowcaseItem[]> {
    if (MOCK_AUTH) return [];
    return this.request<ShowcaseItem[]>(`${this.base}/api/showcase`);
  }

  async waitlist(
    email: string,
    tool?: string
  ): Promise<{ joined: boolean; email: string; message: string }> {
    if (MOCK_AUTH) {
      return { joined: true, email, message: "You're on the NIHCAS waitlist (demo)." };
    }
    return this.request<{ joined: boolean; email: string; message: string }>(
      `${this.base}/api/waitlist`,
      {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ email, tool }),
      },
    );
  }
}

export const api = new ApiClient(API_BASE);

/** Token storage key used to persist an issued backend access token in the current tab. */
export const API_TOKEN_KEY = 'nihcas.api.token';

export function storeApiToken(token: string): void {
  try {
    sessionStorage.setItem(API_TOKEN_KEY, token);
  } catch {
    // sessionStorage unavailable; token lives only in memory for this tab.
  }
}

export function getApiToken(): string | null {
  try {
    return sessionStorage.getItem(API_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function clearApiToken(): void {
  try {
    sessionStorage.removeItem(API_TOKEN_KEY);
  } catch {
    // ignore
  }
}
