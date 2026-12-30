import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Github, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Sticker } from '../../components/ui/Sticker';
import { Pill } from '../../components/ui/Pill';
import { PixelPeahen } from '../../components/brand/PixelPeahen';
import { usePageTitle } from '../../lib/hooks';
import { useSession } from '../../store/useSession';
import { toast } from '../../store/useToast';
import { safeRedirect } from '../../lib/utils';

function postAuthTarget(redirect: string | null): string {
  if (redirect) return safeRedirect(redirect, '/studio');
  try {
    return localStorage.getItem('nihcas_onboarded') === '1' ? '/studio' : '/onboarding';
  } catch {
    return '/onboarding';
  }
}

/* ─────────────────────────────────────────────────────────────
   Shared layout
   ───────────────────────────────────────────────────────────── */

interface AuthLayoutProps {
  meta: string;
  tone: 'mint' | 'lilac' | 'yellow';
  windowTitle: string;
  eyebrow: string;
  heading: ReactNode;
  copy: string;
  children: ReactNode;
  footer: ReactNode;
}

function AuthLayout({ windowTitle, meta, tone, eyebrow, heading, copy, children, footer }: AuthLayoutProps) {
  return (
    <PageShell className="page--auth">
      <Container>
        <div className="auth">
          <div className="auth__main">
            <span className="eyebrow">{eyebrow}</span>
            <h1 className="auth__heading display display--lg">{heading}</h1>
            <p className="auth__lead">{copy}</p>
            <OSWindow title={windowTitle} titleMeta={meta} tone={tone} className="auth__window">
              {children}
              <div className="auth__footer">{footer}</div>
            </OSWindow>
            <p className="auth__fine">
              <ShieldCheck size={13} aria-hidden="true" /> Demo auth: accounts live in this browser only. No real emails are
              sent and no passwords are stored.
            </p>
          </div>

          <aside className="auth__aside" aria-label="About NIHCAS accounts">
            <div className="auth__card auth__card--ink">
              <div className="auth__card-top">
                <PixelPeahen size={40} />
                <Pill tone="yellow">LOCAL-FIRST</Pill>
              </div>
              <p className="auth__quote">
                “Your SVG never leaves the tab. An account just keeps your plan, handle, and export count tidy.”
              </p>
              <div className="auth__facts">
                <div>
                  <strong>0 bytes</strong>
                  <span>uploaded to a server</span>
                </div>
                <div>
                  <strong>1 free</strong>
                  <span>finished export on the house</span>
                </div>
                <div>
                  <strong>60 fps</strong>
                  <span>motion loops, rendered on-device</span>
                </div>
              </div>
            </div>
            <Sticker tone="pink" rotate={-5} className="auth__sticker">
              <Sparkles size={13} aria-hidden="true" /> NO SPAM · NO PASSWORD
            </Sticker>
          </aside>
        </div>
      </Container>
    </PageShell>
  );
}

/* ─────────────────────────────────────────────────────────────
   OAuth buttons
   ───────────────────────────────────────────────────────────── */

function OAuthButtons({ intent, redirect }: { intent: 'login' | 'signup'; redirect?: string }) {
  const navigate = useNavigate();
  const go = (provider: 'github' | 'google') => {
    const params = new URLSearchParams({ provider, intent });
    if (redirect) params.set('redirect', redirect);
    navigate(`/auth/callback?${params.toString()}`);
  };
  return (
    <div className="oauth-grid">
      <button type="button" className="btn btn--ghost oauth-btn" onClick={() => go('github')}>
        <Github size={17} aria-hidden="true" />
        CONTINUE WITH GITHUB
      </button>
      <button type="button" className="btn btn--ghost oauth-btn" onClick={() => go('google')}>
        <span className="oauth-glyph" aria-hidden="true">
          G
        </span>
        CONTINUE WITH GOOGLE
      </button>
    </div>
  );
}

function EmailForm({ intent, redirect }: { intent: 'login' | 'signup'; redirect?: string }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const submit = () => {
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError('Enter a valid email so the demo link has somewhere to go.');
      return;
    }
    setError(null);
    const params = new URLSearchParams({ email: value, intent });
    if (redirect) params.set('redirect', redirect);
    navigate(`/magic-link?${params.toString()}`);
  };

  return (
    <form
      className="auth-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className={error ? 'field has-error' : 'field'}>
        <label className="field__label" htmlFor="auth-email">
          Email address
        </label>
        <div className="input-group">
          <Mail size={15} aria-hidden="true" className="input-group__icon" />
          <input
            id="auth-email"
            type="email"
            className="input input-group__input"
            placeholder="you@studio.com"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'auth-email-error' : undefined}
          />
        </div>
        {error ? (
          <p className="field__error" id="auth-email-error">
            {error}
          </p>
        ) : (
          <p className="field__hint">We will show a demo magic link on the next screen — nothing is actually mailed.</p>
        )}
      </div>
      <button type="submit" className="btn btn--primary btn--block">
        <Mail size={15} aria-hidden="true" /> EMAIL ME A MAGIC LINK
      </button>
    </form>
  );
}

function Divider() {
  return (
    <div className="auth-divider" role="separator">
      <span>OR</span>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   /login
   ───────────────────────────────────────────────────────────── */

export function LoginPage() {
  usePageTitle('Sign in');
  const [params] = useSearchParams();
  const redirectParam = params.get('redirect');
  const redirect = redirectParam ? safeRedirect(redirectParam, '/studio') : undefined;
  return (
    <AuthLayout
      windowTitle="sign-in.app"
      meta="WELCOME BACK"
      tone="mint"
      eyebrow="ACCOUNT / SIGN IN"
      heading={
        <>
          Back to the <span className="hl-yellow">workbench</span>.
        </>
      }
      copy="Pick up your drafts, looks, and exports right where this browser left them."
      footer={
        <>
          New to NIHCAS?{' '}
          <Link to={`/signup${redirectParam ? `?redirect=${encodeURIComponent(redirect ?? '/studio')}` : ''}`} className="link-inline">
            Create an account <ArrowRight size={12} aria-hidden="true" />
          </Link>
        </>
      }
    >
      <OAuthButtons intent="login" redirect={redirect} />
      <Divider />
      <EmailForm intent="login" redirect={redirect} />
    </AuthLayout>
  );
}

/* ─────────────────────────────────────────────────────────────
   /signup
   ───────────────────────────────────────────────────────────── */

const SIGNUP_PERKS = [
  'One free finished export — GLB, 4K PNG, or 60fps MP4',
  'Saved looks and projects stored on this device',
  'A handle for showcase remixes when you share',
];

export function SignupPage() {
  usePageTitle('Create account');
  const [params] = useSearchParams();
  const redirect = params.get('redirect') ? safeRedirect(params.get('redirect'), '/studio') : undefined;
  return (
    <AuthLayout
      windowTitle="create-account.app"
      meta="FREE FOREVER PLAN"
      tone="lilac"
      eyebrow="ACCOUNT / SIGN UP"
      heading={
        <>
          Make an account.
          <br />
          Keep the <span className="hl-mint">good stuff</span>.
        </>
      }
      copy="Sixty seconds, no card. The free plan is the whole studio with one export on the house."
      footer={
        <>
          Already have an account?{' '}
          <Link to={`/login${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`} className="link-inline">
            Sign in <ArrowRight size={12} aria-hidden="true" />
          </Link>
        </>
      }
    >
      <ul className="auth-perks">
        {SIGNUP_PERKS.map((perk) => (
          <li key={perk}>{perk}</li>
        ))}
      </ul>
      <OAuthButtons intent="signup" redirect={redirect} />
      <Divider />
      <EmailForm intent="signup" redirect={redirect} />
    </AuthLayout>
  );
}

/* ─────────────────────────────────────────────────────────────
   /magic-link
   ───────────────────────────────────────────────────────────── */

export function MagicLinkPage() {
  usePageTitle('Check your inbox');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const email = params.get('email')?.trim() ?? '';
  const intent = params.get('intent') === 'signup' ? 'signup' : 'login';
  const redirect = params.get('redirect');
  const [resent, setResent] = useState(false);
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const openLink = () => {
    useSession.getState().signIn('email', email);
    if (intent === 'signup') {
      navigate('/onboarding', { replace: true });
    } else {
      navigate(postAuthTarget(redirect), { replace: true });
    }
  };

  return (
    <PageShell className="page--auth">
      <Container narrow>
        <div className="magic">
          <OSWindow title="inbox.mail" titleMeta="MAGIC LINK · DEMO" tone="yellow" className="magic__window">
            {valid ? (
              <>
                <div className="magic__art" aria-hidden="true">
                  <div className="magic__env">
                    <PixelPeahen size={44} />
                    <span className="magic__env-badge">1</span>
                  </div>
                </div>
                <h1 className="display display--md magic__title">Check your inbox.</h1>
                <p className="magic__copy">
                  We pretended to send a sign-in link to <strong>{email}</strong>. In this local demo there is no real email —
                  use the button below to open it.
                </p>
                <div className="magic__actions">
                  <button type="button" className="btn btn--primary btn--lg btn--block" onClick={openLink}>
                    OPEN MAGIC LINK <ArrowRight size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--block"
                    disabled={resent}
                    onClick={() => {
                      setResent(true);
                      toast('Demo link “resent”. Still no email — just click Open magic link.', 'info');
                    }}
                  >
                    {resent ? 'LINK RESENT (DEMO)' : 'RESEND LINK'}
                  </button>
                </div>
                <p className="magic__note">
                  {intent === 'signup'
                    ? 'Next up: pick a handle and a starter look in onboarding.'
                    : 'You will land back in the studio with your local drafts intact.'}
                </p>
              </>
            ) : (
              <div className="empty-state">
                <Mail size={28} aria-hidden="true" />
                <span className="empty-state__title">No email to send to</span>
                <p className="empty-state__desc">That magic link has no address attached. Start again from sign in.</p>
                <Link to="/login" className="btn btn--primary btn--sm">
                  BACK TO SIGN IN
                </Link>
              </div>
            )}
            <div className="magic__back">
              <Link to={intent === 'signup' ? '/signup' : '/login'} className="link-inline link-inline--back">
                <ArrowLeft size={13} aria-hidden="true" /> Use a different email
              </Link>
              <span className="mono magic__expiry">LINK EXPIRES IN 15:00 (FAKE)</span>
            </div>
          </OSWindow>
        </div>
      </Container>
    </PageShell>
  );
}

/* ─────────────────────────────────────────────────────────────
   /auth/callback
   ───────────────────────────────────────────────────────────── */

export function AuthCallbackPage() {
  usePageTitle('Signing in');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const provider = params.get('provider') === 'google' ? 'google' : params.get('provider') === 'email' ? 'email' : 'github';
  const email = params.get('email') ?? undefined;
  const redirect = params.get('redirect');

  useEffect(() => {
    useSession.getState().signIn(provider, email);
    const target = postAuthTarget(redirect);
    const timer = window.setTimeout(() => navigate(target, { replace: true }), 650);
    return () => window.clearTimeout(timer);
  }, [email, navigate, provider, redirect]);

  return (
    <PageShell className="page--auth">
      <Container narrow>
        <div className="auth-callback">
          <OSWindow title="authenticating…" titleMeta="LOCAL SESSION" tone="mint" controls={false}>
            <div className="auth-callback__body" role="status" aria-live="polite">
              <span className="spinner spinner--lg" aria-hidden="true" />
              <h1 className="display display--md">Signing you in</h1>
              <p>
                Opening a local demo session with <strong>{provider === 'email' ? email ?? 'email' : provider}</strong>. No password,
                no network, no waiting on a server.
              </p>
            </div>
          </OSWindow>
        </div>
      </Container>
    </PageShell>
  );
}
