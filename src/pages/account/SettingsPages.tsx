import { useShallow } from 'zustand/react/shallow';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  CreditCard,
  Crown,
  Download,
  LogOut,
  Monitor,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { AccountShell } from '../../components/chrome/AccountShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Modal } from '../../components/ui/Modal';
import { Pill } from '../../components/ui/Pill';
import { Toggle } from '../../components/ui/Field';
import { PixelPeahen } from '../../components/brand/PixelPeahen';
import { usePageTitle } from '../../lib/hooks';
import { effectivePlan, useSession, type PlanId } from '../../store/useSession';
import { useStudio } from '../../store/useStudio';
import { usePreferences, type ViewportTheme } from '../../store/usePreferences';
import { toast } from '../../store/useToast';
import { dbGetAll, type CustomPresetRecord } from '../../lib/db';
import { LAUNCH_PASS_DAYS, LAUNCH_PASS_USD, PRO_MONTHLY, currencyForPlan, isPaidPlan, makeOrderId, priceFor, type CurrencyCode, type PaidPlan } from '../../lib/plans';
import { cn, downloadBlob, formatCurrency, formatDate, formatDateTime } from '../../lib/utils';

/* ─────────────────────────────────────────────────────────────
   /settings
   ───────────────────────────────────────────────────────────── */

const EXPORT_FORMATS: Array<{ id: 'GLB' | 'PNG' | 'MP4'; label: string; copy: string }> = [
  { id: 'GLB', label: 'GLB', copy: '3D model for the web, Blender, or model-viewer' },
  { id: 'PNG', label: '4K PNG', copy: '3840 × 3840 still with optional alpha' },
  { id: 'MP4', label: 'MP4 loop', copy: '1080 × 1080, 60fps H.264 (WebM fallback)' },
];

const THEMES: Array<{ id: ViewportTheme; label: string; swatch: string }> = [
  { id: 'violet', label: 'Stage Violet', swatch: 'linear-gradient(135deg, #2d1750, #1a0d2e)' },
  { id: 'obsidian', label: 'Obsidian', swatch: 'linear-gradient(135deg, #2a2a33, #0c0c12)' },
  { id: 'light', label: 'Studio Cream', swatch: 'linear-gradient(135deg, #ffffff, #e6dcfa)' },
];

export function SettingsPage() {
  usePageTitle('Settings');
  const { handle, email, provider, plan: rawPlan, passExpiresAt, memberSince, signOut } = useSession(
    useShallow((s) => ({ handle: s.handle, email: s.email, provider: s.provider, plan: s.plan, passExpiresAt: s.passExpiresAt, memberSince: s.memberSince, signOut: s.signOut })),
  );
  const plan = effectivePlan(rawPlan, passExpiresAt);
  const { defaultFormat, viewportTheme, pixelCursor, setDefaultFormat, setViewportTheme, setPixelCursor } =
    usePreferences(
      useShallow((s) => ({
        defaultFormat: s.defaultFormat,
        viewportTheme: s.viewportTheme,
        pixelCursor: s.pixelCursor,
        setDefaultFormat: s.setDefaultFormat,
        setViewportTheme: s.setViewportTheme,
        setPixelCursor: s.setPixelCursor,
      })),
    );
  const [handleValue, setHandleValue] = useState(handle ?? '');
  const [handleError, setHandleError] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    setHandleValue(handle ?? '');
  }, [handle]);

  const saveHandle = (event: FormEvent) => {
    event.preventDefault();
    const clean = handleValue.trim().replace(/^@/, '').toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{2,21}$/.test(clean)) {
      setHandleError('Handles are 3–22 lowercase letters, numbers, dots, dashes, or underscores.');
      return;
    }
    setHandleError(null);
    useSession.getState().setHandle(clean);
    toast(`Handle saved as @${clean}.`, 'success');
  };

  const resetDemo = async () => {
    setResetting(true);
    try {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && key.startsWith('nihcas')) keys.push(key);
      }
      keys.forEach((key) => localStorage.removeItem(key));
      await new Promise<void>((resolve) => {
        if (typeof indexedDB === 'undefined') {
          resolve();
          return;
        }
        const request = indexedDB.deleteDatabase('nihcas_local');
        request.onsuccess = () => resolve();
        request.onerror = () => resolve();
        request.onblocked = () => resolve();
      });
    } catch {
      // Even if storage refuses, reloading gives a clean in-memory session.
    }
    window.location.assign('/');
  };

  return (
    <AccountShell
      title="Settings"
      eyebrow="YOUR WORKSPACE / SETTINGS"
      description="Your handle, how the studio opens, and the keys to the local demo. Everything here is stored in this browser only."
    >
      <div className="settings-grid">
        <div className="settings-col">
          <OSWindow title="profile.app" titleMeta="LOCAL IDENTITY" tone="lilac">
            <div className="profile-row">
              <span className="profile-row__avatar" aria-hidden="true">
                <PixelPeahen size={38} />
              </span>
              <div className="profile-row__text">
                <strong>{handle ? `@${handle}` : 'Guest on this device'}</strong>
                <span>{handle ? email ?? 'Demo identity' : 'No account yet — save a handle to create one locally.'}</span>
              </div>
              <Pill tone={plan === 'free' ? 'cream' : plan === 'pro' ? 'yellow' : 'mint'}>
                {plan === 'free' ? 'FREE' : plan === 'pro' ? 'PRO' : '7-DAY PASS'}
              </Pill>
            </div>

            <form className="settings-form" onSubmit={saveHandle} noValidate>
              <div className={cn('field', handleError && 'has-error')}>
                <label className="field__label" htmlFor="settings-handle">
                  Handle
                </label>
                <div className="input-group">
                  <span className="input-group__prefix" aria-hidden="true">
                    @
                  </span>
                  <input
                    id="settings-handle"
                    className="input input--mono input-group__input"
                    value={handleValue}
                    maxLength={22}
                    placeholder="your.handle"
                    spellCheck={false}
                    aria-invalid={Boolean(handleError)}
                    onChange={(event) => {
                      setHandleValue(event.target.value.toLowerCase().replace(/\s+/g, ''));
                      setHandleError(null);
                    }}
                  />
                  <button type="submit" className="btn btn--primary btn--sm">
                    SAVE HANDLE
                  </button>
                </div>
                {handleError ? (
                  <p className="field__error" role="alert">
                    {handleError}
                  </p>
                ) : (
                  <p className="field__hint">Shown on submissions and used for remix credits. 3–22 characters.</p>
                )}
              </div>

              <dl className="settings-facts">
                <div>
                  <dt>Email</dt>
                  <dd>{email ?? '—'}</dd>
                </div>
                <div>
                  <dt>Sign-in method</dt>
                  <dd>{provider ? provider.charAt(0).toUpperCase() + provider.slice(1) : 'Not signed in'}</dd>
                </div>
                <div>
                  <dt>Member since</dt>
                  <dd>{memberSince ? formatDate(memberSince) : '—'}</dd>
                </div>
              </dl>

              {handle ? (
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setSignOutOpen(true)}>
                  <LogOut size={14} aria-hidden="true" /> SIGN OUT
                </button>
              ) : (
                <Link to="/login?redirect=/settings" className="btn btn--ghost btn--sm">
                  <UserRound size={14} aria-hidden="true" /> SIGN IN TO SYNC YOUR HANDLE
                </Link>
              )}
            </form>
          </OSWindow>

          <OSWindow title="preferences.app" titleMeta="SAVED TO THIS BROWSER" tone="mint">
            <section className="settings-section">
              <h3 className="panel-section__title">
                <span>DEFAULT EXPORT FORMAT</span>
                <small>PRESELECTED IN THE SHEET</small>
              </h3>
              <div className="format-grid" role="group" aria-label="Default export format">
                {EXPORT_FORMATS.map((item) => {
                  const active = defaultFormat === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={cn('format-pick', active && 'is-active')}
                      aria-pressed={active}
                      onClick={() => {
                        setDefaultFormat(item.id);
                        toast(`Default export format: ${item.label}.`, 'success');
                      }}
                    >
                      <strong>{item.label}</strong>
                      <span>{item.copy}</span>
                      <span className="format-pick__radio" aria-hidden="true">
                        {active && <Check size={12} strokeWidth={3.2} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="settings-section">
              <h3 className="panel-section__title">
                <span>STAGE THEME</span>
                <small>STUDIO VIEWPORT</small>
              </h3>
              <div className="theme-picks" role="group" aria-label="Studio viewport theme">
                {THEMES.map((theme) => {
                  const active = viewportTheme === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      className={cn('theme-pick', active && 'is-active')}
                      aria-pressed={active}
                      onClick={() => {
                        setViewportTheme(theme.id);
                        toast(`Stage theme: ${theme.label}.`, 'success');
                      }}
                    >
                      <span className="theme-pick__swatch" style={{ background: theme.swatch }} aria-hidden="true">
                        <Monitor size={16} />
                      </span>
                      <span>{theme.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="settings-section">
              <h3 className="panel-section__title">
                <span>PLAYFUL</span>
                <small>ONE LITTLE SWITCH</small>
              </h3>
              <Toggle
                checked={pixelCursor}
                onChange={(checked) => {
                  setPixelCursor(checked);
                  toast(checked ? 'Pixel cursor on. Very OS 9.' : 'Pixel cursor off.', 'info');
                }}
                label="Pixel cursor"
                description="Swap the pointer for a tiny yellow pixel arrow inside the app."
              />
            </section>
          </OSWindow>
        </div>

        <aside className="settings-col settings-col--side">
          <OSWindow title="demo-data.info" titleMeta="READ BEFORE RESETTING" tone="yellow">
            <p className="panel-note">
              This demo keeps projects, exports, saved looks, your handle, plan flag, and invoices on this
              device:
            </p>
            <ul className="settings-list">
              <li>
                <strong>localStorage</strong> — studio draft, session, preferences
              </li>
              <li>
                <strong>IndexedDB</strong> — projects, export log, saved looks, submissions
              </li>
              <li>
                <strong>Not stored</strong> — payment details, your SVG files once the tab closes (save the project!)
              </li>
            </ul>
            <div className="note-box note-box--pink">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>Resetting wipes every NIHCAS key and local database entry, then reloads a fresh demo.</span>
            </div>
            <button type="button" className="btn btn--danger btn--sm btn--block" onClick={() => setResetOpen(true)}>
              <RotateCcw size={14} aria-hidden="true" /> RESET DEMO DATA
            </button>
          </OSWindow>

          <OSWindow title="plan.today" titleMeta="DEMO BILLING" tone="pink">
            <div className="plan-mini">
              <span className="plan-mini__badge" aria-hidden="true">
                {plan === 'free' ? <Sparkles size={18} /> : <Crown size={18} />}
              </span>
              <div>
                <strong>{plan === 'free' ? 'Free plan' : plan === 'pro' ? `Pro · $${PRO_MONTHLY.USD}/mo` : `7-Day Launch Pass · $${LAUNCH_PASS_USD} once`}</strong>
                <span>
                  {plan === 'free'
                    ? 'Whole studio, one finished export'
                    : plan === 'pro'
                      ? 'Unlimited exports, demo monthly plan'
                      : `Unlimited everything for ${LAUNCH_PASS_DAYS} days`}
                </span>
              </div>
            </div>
            <div className="plan-mini__actions">
              <Link to="/settings/billing" className="btn btn--ghost btn--sm">
                BILLING &amp; RECEIPTS
              </Link>
              {plan === 'free' && (
                <Link to="/pricing" className="btn btn--primary btn--sm">
                  SEE PLANS <ArrowRight size={13} aria-hidden="true" />
                </Link>
              )}
            </div>
          </OSWindow>
        </aside>
      </div>

      <Modal
        open={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        title="sign-out.app"
        meta="LOCAL SESSION"
        tone="lilac"
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setSignOutOpen(false)}>
              STAY SIGNED IN
            </button>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => {
                signOut();
                useStudio.getState().setProjectId(null);
                setSignOutOpen(false);
                toast('Signed out. Local projects and exports stay on this device.', 'info');
              }}
            >
              <LogOut size={14} aria-hidden="true" /> SIGN OUT
            </button>
          </>
        }
      >
        <p className="modal-copy">
          Signing out clears your handle, plan flag, and receipts from this browser. Projects, exports, and saved looks remain
          on the device so you can sign back in and pick up where you left off.
        </p>
      </Modal>

      <Modal
        open={resetOpen}
        onClose={() => (resetting ? undefined : setResetOpen(false))}
        dismissible={!resetting}
        title="reset-demo-data.app"
        meta="WIPES LOCAL STORAGE + INDEXEDDB"
        tone="pink"
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn--ghost btn--sm" disabled={resetting} onClick={() => setResetOpen(false)}>
              CANCEL
            </button>
            <button type="button" className="btn btn--danger btn--sm" disabled={resetting} onClick={() => void resetDemo()}>
              {resetting ? <span className="spinner" aria-hidden="true" /> : <RotateCcw size={14} aria-hidden="true" />} RESET EVERYTHING
            </button>
          </>
        }
      >
        <p className="modal-copy">
          This deletes every project, export log entry, saved look, submission, preference, and plan flag stored by NIHCAS in
          this browser, then reloads a clean demo. It cannot be undone.
        </p>
      </Modal>
    </AccountShell>
  );
}

/* ─────────────────────────────────────────────────────────────
   /settings/billing
   ───────────────────────────────────────────────────────────── */

function planLabel(plan: PlanId): string {
  return plan === 'free' ? 'Free' : plan === 'pro' ? 'Pro' : '7-Day Launch Pass';
}

const UNLOCKS: Record<PlanId, string[]> = {
  free: ['Full studio: extrude, bevel, inflate', 'All 12 materials and 32 looks', 'AI Style Bar + diagnostics', 'One finished export on the house'],
  pro: ['Everything in Free', 'Unlimited GLB, PNG, MP4 & WebM exports', 'GLB compression pass', 'Unlimited saved looks + every v1.x tool'],
  pass: ['Everything in Pro for 7 days', 'Unlimited exports until the pass expires', 'GLB compression pass', 'No renewals — expires automatically'],
};

export function BillingPage() {
  usePageTitle('Billing');
  const { plan: rawPlan, passExpiresAt, handle, email, exportsUsed, invoices, cancelPlan } = useSession(
    useShallow((s) => ({ plan: s.plan, passExpiresAt: s.passExpiresAt, handle: s.handle, email: s.email, exportsUsed: s.exportsUsed, invoices: s.invoices, cancelPlan: s.cancelPlan })),
  );
  const plan = effectivePlan(rawPlan, passExpiresAt);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [savedLooks, setSavedLooks] = useState(0);

  useEffect(() => {
    void dbGetAll<CustomPresetRecord>('presets')
      .then((rows) => setSavedLooks(rows.length))
      .catch(() => setSavedLooks(0));
  }, [plan]);

  const planPrice = plan === 'free' ? '$0' : plan === 'pro' ? `$${PRO_MONTHLY.USD}/mo` : `$${LAUNCH_PASS_USD} / ${LAUNCH_PASS_DAYS} days`;
  const quotaPct = plan === 'free' ? Math.min(100, exportsUsed * 100) : 100;

  return (
    <AccountShell
      title="Billing"
      eyebrow="YOUR WORKSPACE / BILLING"
      description="Your current plan, export allowance, and receipts. This build simulates checkout locally — no real cards, no real charges, no surprise renewals."
      aside={
        <Link to="/pricing" className="btn btn--ghost">
          COMPARE PLANS
        </Link>
      }
    >
      <div className="billing-grid">
        <OSWindow title="current-plan.app" titleMeta="THIS DEVICE" tone={plan === 'free' ? 'yellow' : 'mint'} className="billing-plan">
          <div className="billing-plan__head">
            <span className={cn('billing-plan__badge', plan !== 'free' && 'is-paid')} aria-hidden="true">
              {plan === 'free' ? <Sparkles size={24} /> : plan === 'pro' ? <BadgeCheck size={24} /> : <Crown size={24} />}
            </span>
            <div>
              <span className="eyebrow">CURRENT PLAN</span>
              <h2 className="display display--md billing-plan__name">{planLabel(plan)}</h2>
              <p className="billing-plan__price">{planPrice}</p>
            </div>
            <Pill tone={plan === 'free' ? 'cream' : 'mint'}>{plan === 'free' ? 'NO CARD ON FILE' : 'DEMO ACTIVE'}</Pill>
          </div>

          <ul className="billing-unlocks">
            {UNLOCKS[plan].map((line) => (
              <li key={line}>
                <Check size={14} strokeWidth={3} aria-hidden="true" /> {line}
              </li>
            ))}
          </ul>

          <div className="billing-usage">
            <div className="quota-meter__head">
              <span className="quota-meter__label">Export allowance</span>
              <span className="quota-meter__value">{plan === 'free' ? `${exportsUsed} / 1 used` : 'UNLIMITED'}</span>
            </div>
            <div className="quota-meter__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={quotaPct} aria-label="Export allowance used">
              <div className={cn('quota-meter__fill', plan === 'free' && quotaPct >= 100 && 'is-full')} style={{ width: `${quotaPct}%` }} />
            </div>
            <p className="panel-note">
              {plan === 'free'
                ? exportsUsed >= 1
                  ? 'Your free export is spent. Upgrade to keep exporting.'
                  : 'One finished file is included. Spend it whenever the render feels right.'
                : 'No caps. Export GLB, 4K PNG, 60fps MP4, or the WebM fallback as often as you like.'}
            </p>
            <div className="billing-usage__stats">
              <div>
                <strong>{savedLooks}</strong>
                <span>Saved looks</span>
              </div>
              <div>
                <strong>{handle ? `@${handle}` : 'Guest'}</strong>
                <span>Billed to</span>
              </div>
              <div>
                <strong>{invoices.length}</strong>
                <span>Demo receipts</span>
              </div>
            </div>
          </div>

          <div className="billing-plan__actions">
            {plan === 'free' ? (
              <>
                <Link to="/checkout/success?plan=pro&currency=USD" className="btn btn--primary">
                  UPGRADE TO PRO — ${PRO_MONTHLY.USD}/MO
                </Link>
                <Link to="/checkout/success?plan=pass&currency=USD" className="btn btn--ghost">
                  GET 7-DAY PASS — ${LAUNCH_PASS_USD}
                </Link>
              </>
            ) : plan === 'pro' ? (
              <>
                <button type="button" className="btn btn--ghost" onClick={() => setCancelOpen(true)}>
                  CANCEL PRO (DEMO)
                </button>
                <Link to="/studio" className="btn btn--primary">
                  KEEP MAKING <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </>
            ) : (
              <Link to="/studio" className="btn btn--primary">
                KEEP MAKING <ArrowRight size={14} aria-hidden="true" />
              </Link>
            )}
          </div>
          <p className="billing-plan__fine">
            {plan === 'free'
              ? 'Upgrading is simulated: checkout takes you to a demo receipt and flips the plan flag on this device.'
              : plan === 'pro'
                ? 'Demo Pro never renews automatically — no card is stored. “Cancel” simply returns you to the free plan.'
                : `7-Day Launch Pass ends ${passExpiresAt ? formatDate(passExpiresAt) : 'after seven days'}. It never renews; you return to Free automatically.`}
          </p>
        </OSWindow>

        <div className="billing-side">
          <OSWindow title="receipts.folder" titleMeta="DEMO RECEIPTS" tone="lilac" className="billing-invoices">
            {invoices.length === 0 ? (
              <div className="empty-state">
                <CreditCard size={26} aria-hidden="true" />
                <span className="empty-state__title">No receipts yet</span>
                <p className="empty-state__desc">When you upgrade in this demo, a clearly labelled receipt lands here with an order number.</p>
              </div>
            ) : (
              <ul className="invoice-list">
                {invoices.map((invoice) => (
                  <li key={invoice.id} className="invoice-row">
                    <span className="invoice-row__icon" aria-hidden="true">
                      <CreditCard size={16} />
                    </span>
                    <div className="invoice-row__text">
                      <strong>{invoice.description}</strong>
                      <small>
                        {invoice.id} · {formatDateTime(invoice.date)}
                      </small>
                    </div>
                    <div className="invoice-row__right">
                      <span className="invoice-row__amount">{formatCurrency(invoice.amount, invoice.currency)}</span>
                      <Pill tone="mint">PAID · DEMO</Pill>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="note-box note-box--yellow">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>Receipts are demo records stored in localStorage. No payment processor was contacted.</span>
            </div>
          </OSWindow>

          <OSWindow title="why-upgrade.note" titleMeta="HONEST ANSWER" tone="cream">
            <div className="billing-reasons">
              <div>
                <strong>Exporting a lot?</strong>
                <span>Pro removes the one-export cap and turns on GLB compression.</span>
              </div>
              <div>
                <strong>Collecting looks?</strong>
                <span>Free saves one custom look; Pro saves as many as you want.</span>
              </div>
              <div>
                <strong>Here for the long haul?</strong>
                <span>The $15 7-Day Launch Pass unlocks every Pro feature for a launch sprint — no subscription.</span>
              </div>
            </div>
            <p className="billing-identity">
              Signed in as <strong>{handle ? `@${handle}` : 'guest'}</strong>
              {email ? ` · ${email}` : ''}
            </p>
          </OSWindow>
        </div>
      </div>

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="cancel-pro.app"
        meta="DEMO ONLY · NO REFUND LOGIC"
        tone="lilac"
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setCancelOpen(false)}>
              KEEP PRO
            </button>
            <button
              type="button"
              className="btn btn--danger btn--sm"
              onClick={() => {
                cancelPlan();
                setCancelOpen(false);
                toast('Pro cancelled (demo). You are back on the free plan; past receipts stay listed.', 'info');
              }}
            >
              CANCEL PRO
            </button>
          </>
        }
      >
        <p className="modal-copy">
          This returns your local plan flag to <strong>Free</strong>. Nothing is charged or refunded because nothing was ever
          charged in this demo. Your projects, exports, and receipts are untouched.
        </p>
      </Modal>
    </AccountShell>
  );
}

/* ─────────────────────────────────────────────────────────────
   /checkout/success
   ───────────────────────────────────────────────────────────── */

interface Receipt {
  orderId: string;
  plan: PaidPlan;
  currency: CurrencyCode;
  amount: number;
  date: string;
  email: string | null;
}

function receiptText(receipt: Receipt): string {
  return [
    'NIHCAS — DEMO RECEIPT (NOT A REAL PAYMENT)',
    '------------------------------------------',
    `Order:    ${receipt.orderId}`,
    `Plan:     ${receipt.plan === 'pro' ? 'Pro (monthly)' : '7-Day Launch Pass (7 days)'}`,
    `Amount:   ${formatCurrency(receipt.amount, receipt.currency)} ${receipt.currency}`,
    `Date:     ${formatDateTime(receipt.date)}`,
    `Billed:   ${receipt.email ?? 'local demo session'}`,
    `Method:   Demo checkout — no card was charged`,
    '',
    'NIHCAS is local-first. This receipt exists only in your browser storage.',
  ].join('\n');
}

export function CheckoutSuccessPage() {
  usePageTitle('Order complete');
  const [params] = useSearchParams();
  const planParam = params.get('plan');
  const plan: PaidPlan | null = isPaidPlan(planParam) ? planParam : null;
  const currency: CurrencyCode = currencyForPlan(plan ?? 'pro', params.get('currency') === 'INR' ? 'INR' : 'USD');
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  useEffect(() => {
    if (!plan) return;
    const session = useSession.getState();
    let orderId = '';
    let done = false;
    try {
      orderId = sessionStorage.getItem(`nihcas.checkout.order.${plan}`) ?? '';
      if (!orderId) {
        orderId = makeOrderId();
        sessionStorage.setItem(`nihcas.checkout.order.${plan}`, orderId);
      }
      done = sessionStorage.getItem(`nihcas.checkout.done.${orderId}`) === '1';
    } catch {
      orderId = makeOrderId();
    }

    if (!done) {
      // Demo checkout: quietly establish a local identity if there isn't one yet.
      if (!session.handle) session.signIn('demo');
      const amount = priceFor(plan, currency);
      const description =
        plan === 'pro' ? `Pro plan — monthly (demo) · ${orderId}` : `7-Day Launch Pass — 7 days (demo) · ${orderId}`;
      session.upgrade({ plan, amount, currency, orderId, description });
      try {
        sessionStorage.setItem(`nihcas.checkout.done.${orderId}`, '1');
      } catch {
        // ignore
      }
      toast(plan === 'pro' ? 'Demo checkout complete — Pro is active.' : 'Demo checkout complete — 7-Day Launch Pass is active.', 'success');
      orderId = orderId;
    }

    const latest = useSession.getState();
    const invoice = latest.invoices.find((item) => item.id === orderId);
    setReceipt({
      orderId,
      plan,
      currency,
      amount: invoice?.amount ?? priceFor(plan, currency),
      date: invoice?.date ?? new Date().toISOString(),
      email: latest.email,
    });
  }, [currency, plan]);

  if (!plan) {
    return (
      <AccountShell title="Checkout" eyebrow="DEMO BILLING / CHECKOUT" description="That checkout link is missing a plan.">
        <div className="empty-state empty-state--window">
          <CreditCard size={30} aria-hidden="true" />
          <span className="empty-state__title">Which plan did you want?</span>
          <p className="empty-state__desc">
            Checkout links need a plan — <code>?plan=pro</code> or <code>?plan=pass</code>. Pick one from the pricing page
            and the demo receipt will be waiting here.
          </p>
          <Link to="/pricing" className="btn btn--primary btn--sm">
            SEE PLANS <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </AccountShell>
    );
  }

  const isPro = plan === 'pro';
  const amount = receipt?.amount ?? priceFor(plan, currency);

  return (
    <AccountShell title="You’re in." eyebrow="DEMO BILLING / RECEIPT" description="Checkout is finished and your plan flag is already active on this device.">
      <div className="receipt-layout">
        <OSWindow title="payment-received.app" titleMeta="DEMO RECEIPT — NOT A REAL CHARGE" tone="mint" className="receipt-window">
          <div className="receipt-head">
            <span className="receipt-head__badge" aria-hidden="true">
              <Check size={36} strokeWidth={3.2} />
            </span>
            <div>
              <span className="eyebrow">ORDER COMPLETE · DEMO MODE</span>
              <h2 className="display display--lg receipt-head__title">
                {isPro ? 'Pro is live.' : '7-Day Launch Pass is live.'}
              </h2>
              <p className="receipt-head__copy">
                {isPro
                  ? 'Unlimited GLB, 4K PNG, and 60fps MP4 exports are unlocked, along with GLB compression and unlimited saved looks.'
                  : `Every Pro feature, unlimited exports, and GLB compression are unlocked for ${LAUNCH_PASS_DAYS} days. The pass expires automatically — nothing renews.`}
              </p>
            </div>
          </div>

          <dl className="receipt-table">
            <div>
              <dt>Order number</dt>
              <dd className="mono">{receipt?.orderId ?? '…'}</dd>
            </div>
            <div>
              <dt>Plan</dt>
              <dd>{isPro ? 'Pro — monthly' : `7-Day Launch Pass — ${LAUNCH_PASS_DAYS} days`}</dd>
            </div>
            <div>
              <dt>Amount</dt>
              <dd>
                <strong>{formatCurrency(amount, currency)}</strong> {currency}
                {currency === 'INR' && isPro && <span className="receipt-note-inline"> (${PRO_MONTHLY.USD} USD equivalent)</span>}
              </dd>
            </div>
            <div>
              <dt>Payment method</dt>
              <dd>
                <CreditCard size={14} aria-hidden="true" /> Demo checkout · no card charged
              </dd>
            </div>
            <div>
              <dt>Billed to</dt>
              <dd>{receipt?.email ?? useSession.getState().email ?? 'Local demo session'}</dd>
            </div>
            <div>
              <dt>Date</dt>
              <dd>{formatDateTime(receipt?.date ?? new Date().toISOString())}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                <Pill tone="mint">ACTIVE · DEMO</Pill>
              </dd>
            </div>
          </dl>

          <div className="note-box note-box--yellow receipt-demo-note">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              <strong>This is a demo receipt.</strong> Checkout is simulated — no payment processor was contacted, no money
              moved, and no card details were collected. In demo mode this plan flag lives only in this browser’s localStorage.
            </span>
          </div>

          <div className="receipt-actions">
            <Link to="/studio/new" className="btn btn--primary btn--lg">
              START MAKING <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link to="/settings/billing" className="btn btn--ghost">
              VIEW BILLING
            </Link>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                if (!receipt) return;
                downloadBlob(new Blob([receiptText(receipt)], { type: 'text/plain;charset=utf-8' }), `nihcas-demo-receipt-${receipt.orderId}.txt`);
                toast('Receipt downloaded.', 'success');
              }}
            >
              <Download size={14} aria-hidden="true" /> DOWNLOAD RECEIPT
            </button>
          </div>
        </OSWindow>

        <aside className="receipt-side">
          <OSWindow title="now-unlocked.list" titleMeta={isPro ? 'PRO FEATURES' : '7-DAY PASS FEATURES'} tone="lilac">
            <ul className="receipt-unlocks">
              {(isPro
                ? ['Unlimited GLB, PNG, MP4 exports', 'WebM fallback when H.264 is unavailable', 'GLB compression pass', 'Unlimited saved looks', 'Every v1.x tool as it ships']
                : ['Everything in Pro for 7 days', 'Unlimited GLB, PNG, MP4 exports', 'GLB compression pass', 'Unlimited saved looks']
              ).map((line) => (
                <li key={line}>
                  <Check size={14} strokeWidth={3} aria-hidden="true" /> {line}
                </li>
              ))}
            </ul>
            <p className="panel-note">
              {isPro
                ? 'Pro is simulated as a monthly subscription. Cancel any time from Billing — it simply flips the plan flag back.'
                : '7-Day Launch Pass unlocks Pro for seven days and expires automatically. Nothing renews.'}
            </p>
          </OSWindow>

          <OSWindow title="what-next.rtf" titleMeta="GET YOUR MONEY’S WORTH" tone="pink">
            <ol className="receipt-steps">
              <li>
                <strong>Open a project</strong>
                <span>Start from a starter shape or one of your saved drafts.</span>
              </li>
              <li>
                <strong>Render a motion loop</strong>
                <span>Spin + Bob at 6 seconds is a safe crowd-pleaser.</span>
              </li>
              <li>
                <strong>Export all three formats</strong>
                <span>GLB for the web, 4K PNG for the deck, MP4 for the feed.</span>
              </li>
            </ol>
          </OSWindow>
        </aside>
      </div>
    </AccountShell>
  );
}
