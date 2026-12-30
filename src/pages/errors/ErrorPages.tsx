import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Check,
  Compass,
  Cpu,
  RotateCcw,
  Search,
  TriangleAlert,
} from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Sticker } from '../../components/ui/Sticker';
import { PixelPeahen } from '../../components/brand/PixelPeahen';
import { PeahenMark } from '../../components/brand/PeahenMark';
import { usePageTitle } from '../../lib/hooks';
import { toast } from '../../store/useToast';
import { copyText } from '../../lib/utils';

const SUGGESTIONS = [
  { to: '/studio/new', label: 'Open a new project', note: 'Drop an SVG or pick a starter shape' },
  { to: '/showcase', label: 'Browse the showcase', note: 'Live 3D pieces you can remix' },
  { to: '/docs', label: 'Read the docs', note: 'Quickstart, materials, exports' },
  { to: '/', label: 'Back to the homepage', note: 'See what NIHCAS is' },
];

/* ─────────────────────────────────────────────────────────────
   404 — Path Not Closed
   ───────────────────────────────────────────────────────────── */

export function NotFoundPage() {
  usePageTitle('404 — Path not closed');
  const location = useLocation();
  const missingPath = `${location.pathname}${location.search}`;

  const copyPath = async () => {
    const ok = await copyText(missingPath);
    toast(ok ? 'Path copied. Send it to us on the repo if something is broken.' : 'Clipboard blocked.', ok ? 'success' : 'error');
  };

  return (
    <PageShell className="page--error">
      <Container>
        <div className="error-layout">
          <div className="error-art" aria-hidden="true">
            <div className="error-art__stage">
              <span className="error-art__dot error-art__dot--a" />
              <span className="error-art__dot error-art__dot--b" />
              <span className="error-art__dot error-art__dot--c" />
              <div className="error-art__window">
                <div className="error-art__bar">
                  <span className="error-art__lights">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className="error-art__bar-title mono">path-not-closed.svg</span>
                </div>
                <div className="error-art__canvas">
                  <svg viewBox="0 0 320 240" className="error-art__svg" role="presentation">
                    <path
                      d="M48 190 C40 110 96 40 170 48 C246 56 286 122 252 178"
                      fill="none"
                      stroke="#000"
                      strokeWidth="14"
                      strokeLinecap="round"
                      strokeDasharray="1 22"
                    />
                    <path
                      d="M48 190 C40 110 96 40 170 48 C246 56 286 122 252 178"
                      fill="none"
                      stroke="#FFE500"
                      strokeWidth="8"
                      strokeLinecap="round"
                      opacity="0.85"
                    />
                    <circle cx="48" cy="190" r="12" fill="#7BF1A8" stroke="#000" strokeWidth="4" />
                    <circle cx="252" cy="178" r="12" fill="#FF7EB6" stroke="#000" strokeWidth="4" />
                    <path d="M252 178 L286 146" stroke="#000" strokeWidth="5" strokeLinecap="round" />
                    <rect x="276" y="122" width="46" height="34" fill="#F9F8F4" stroke="#000" strokeWidth="4" />
                    <text x="299" y="145" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="14" fontWeight="700" fill="#000">
                      404
                    </text>
                  </svg>
                  <span className="error-art__cursor" />
                </div>
              </div>
              <Sticker tone="pink" rotate={-8} className="error-art__sticker error-art__sticker--a">
                OPEN PATH!
              </Sticker>
              <Sticker tone="mint" rotate={6} className="error-art__sticker error-art__sticker--b">
                CAN’T EXTRUDE THIS
              </Sticker>
            </div>
          </div>

          <div className="error-copy">
            <span className="eyebrow">ERROR 404 / PATH NOT CLOSED</span>
            <h1 className="display display--xl error-copy__title">
              This path was
              <br />
              never <span className="hl-yellow">closed</span>.
            </h1>
            <p className="error-copy__lead">
              We looked everywhere for <code>{missingPath}</code> — under the canvas, behind the menu bar, inside the
              IndexedDB — and it simply is not there. The bevel tool refused to touch it.
            </p>

            <div className="error-path">
              <span className="error-path__label mono">REQUESTED PATH</span>
              <code className="error-path__value">{missingPath}</code>
              <button type="button" className="icon-btn icon-btn--sm" onClick={() => void copyPath()} aria-label="Copy requested path" title="Copy path">
                <Compass size={14} aria-hidden="true" />
              </button>
            </div>

            <div className="error-actions">
              <Link to="/" className="btn btn--primary btn--lg">
                <ArrowLeft size={15} aria-hidden="true" /> BACK TO SAFETY
              </Link>
              <Link to="/studio/new" className="btn btn--ghost btn--lg">
                <Box size={15} aria-hidden="true" /> OPEN THE STUDIO
              </Link>
            </div>
          </div>
        </div>

        <section className="error-suggestions" aria-labelledby="error-suggestions-title">
          <div className="section-head">
            <div>
              <span className="eyebrow">MAYBE YOU MEANT</span>
              <h2 id="error-suggestions-title" className="section-head__title">
                Try one of these open paths
              </h2>
            </div>
          </div>
          <div className="error-suggestion-grid">
            {SUGGESTIONS.map((item) => (
              <Link key={item.to} to={item.to} className="error-suggestion">
                <span className="error-suggestion__icon" aria-hidden="true">
                  <ArrowRight size={16} />
                </span>
                <span>
                  <strong>{item.label}</strong>
                  <small>{item.note}</small>
                </span>
              </Link>
            ))}
          </div>
        </section>
      </Container>
    </PageShell>
  );
}

/* ─────────────────────────────────────────────────────────────
   /500 — renderer / unexpected-error fallback
   ───────────────────────────────────────────────────────────── */

interface WebglReport {
  webgl2: boolean;
  webgl1: boolean;
  renderer: string | null;
  vendor: string | null;
  maxTexture: number | null;
}

function probeWebgl(): WebglReport {
  const report: WebglReport = { webgl2: false, webgl1: false, renderer: null, vendor: null, maxTexture: null };
  try {
    const canvas = document.createElement('canvas');
    const gl2 = canvas.getContext('webgl2');
    const gl = gl2 ?? canvas.getContext('webgl');
    report.webgl2 = Boolean(gl2);
    report.webgl1 = Boolean(gl);
    if (gl) {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      report.renderer = debugInfo
        ? (gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) as string)
        : (gl.getParameter(gl.RENDERER) as string);
      report.vendor = debugInfo
        ? (gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) as string)
        : (gl.getParameter(gl.VENDOR) as string);
      report.maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    }
  } catch {
    // probing failed — leave defaults
  }
  return report;
}

const FIXES = [
  {
    title: 'Turn on hardware acceleration',
    copy: 'In Chrome or Edge: Settings → System → “Use graphics acceleration when available”, then fully restart the browser.',
  },
  {
    title: 'Try a current browser',
    copy: 'NIHCAS needs WebGL2. Recent Chrome, Edge, Firefox, and Safari 15+ work; in-app browsers (Instagram, Slack, etc.) often do not.',
  },
  {
    title: 'Update your graphics driver',
    copy: 'Outdated GPU drivers are the most common cause of a lost WebGL context. Check your GPU maker’s site or your OS updates.',
  },
  {
    title: 'Close other heavy tabs',
    copy: 'Several 3D tabs or games can exhaust GPU memory. Close them, then use “Try again” below.',
  },
];

export function ServerErrorPage() {
  usePageTitle('500 — Renderer tripped');
  const [report, setReport] = useState<WebglReport | null>(null);
  const [diagnostics, setDiagnostics] = useState('');

  const runProbe = () => {
    const next = probeWebgl();
    setReport(next);
    setDiagnostics(
      [
        'NIHCAS support report (demo)',
        `userAgent: ${navigator.userAgent}`,
        `webgl2: ${next.webgl2}`,
        `webgl1: ${next.webgl1}`,
        `renderer: ${next.renderer ?? 'unavailable'}`,
        `vendor: ${next.vendor ?? 'unavailable'}`,
        `maxTextureSize: ${next.maxTexture ?? 'unknown'}`,
        `devicePixelRatio: ${window.devicePixelRatio}`,
        `online: ${navigator.onLine}`,
      ].join('\n'),
    );
  };

  useEffect(() => {
    runProbe();
  }, []);

  const supportVerdict = useMemo(() => {
    if (!report) return { tone: 'muted' as const, label: 'CHECKING…', detail: 'Probing this browser for WebGL2 support.' };
    if (report.webgl2) {
      return {
        tone: 'ok' as const,
        label: 'WEBGL2 AVAILABLE',
        detail: 'This browser can run the studio. If you reached this page from a render, reload or clear the project and try again.',
      };
    }
    if (report.webgl1) {
      return {
        tone: 'warn' as const,
        label: 'WEBGL1 ONLY',
        detail: 'Only WebGL1 was found. NIHCAS needs WebGL2 for the studio — update your browser or enable hardware acceleration.',
      };
    }
    return {
      tone: 'bad' as const,
      label: 'NO WEBGL',
      detail: 'This browser or device is not exposing WebGL at all. Try a desktop browser with hardware acceleration turned on.',
    };
  }, [report]);

  const openSafeMode = () => {
    try {
      localStorage.removeItem('nihcas.studio.v1');
    } catch {
      // ignore
    }
    toast('Draft reset. Opening a clean studio…', 'success');
    window.location.assign('/studio/new');
  };

  const copyDiagnostics = async () => {
    const ok = await copyText(diagnostics);
    toast(ok ? 'Diagnostics copied.' : 'Clipboard blocked.', ok ? 'success' : 'error');
  };

  return (
    <PageShell className="page--error">
      <Container>
        <div className="error-layout error-layout--500">
          <div className="error-copy">
            <span className="eyebrow">ERROR 500 / RENDERER TRIPPED</span>
            <h1 className="display display--xl error-copy__title">
              The renderer
              <br />
              <span className="hl-pink">tripped</span>.
            </h1>
            <p className="error-copy__lead">
              Something went wrong while drawing on the GPU — usually a lost WebGL context or an unusually heavy mesh. Your
              saved projects are safe: they live in this browser, not in the renderer.
            </p>

            <div className="error-actions">
              <button type="button" className="btn btn--primary btn--lg" onClick={() => window.location.reload()}>
                <RotateCcw size={15} aria-hidden="true" /> RELOAD THIS PAGE
              </button>
              <button type="button" className="btn btn--ghost btn--lg" onClick={openSafeMode}>
                <Box size={15} aria-hidden="true" /> OPEN STUDIO IN SAFE MODE
              </button>
            </div>
            <p className="error-copy__foot">
              Safe mode clears the current draft (not your saved projects) and opens a fresh starter page.
            </p>
          </div>

          <div className="error-panel">
            <OSWindow
              title="gpu-diagnostics.app"
              titleMeta="RUNS LOCALLY IN YOUR BROWSER"
              tone="pink"
              footer={
                <>
                  <span className="modal__footer-note">Nothing on this screen is uploaded.</span>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => void copyDiagnostics()}>
                    COPY REPORT
                  </button>
                  <button type="button" className="btn btn--primary btn--sm" onClick={runProbe}>
                    RE-CHECK GPU
                  </button>
                </>
              }
            >
              <div className={`error-verdict error-verdict--${supportVerdict.tone}`} role="status">
                <span className="error-verdict__icon" aria-hidden="true">
                  {supportVerdict.tone === 'ok' ? <Check size={18} /> : supportVerdict.tone === 'warn' ? <TriangleAlert size={18} /> : <Cpu size={18} />}
                </span>
                <div>
                  <strong>{supportVerdict.label}</strong>
                  <p>{supportVerdict.detail}</p>
                </div>
              </div>

              <dl className="error-facts">
                <div>
                  <dt>WebGL2</dt>
                  <dd>
                    <Pill tone={report?.webgl2 ? 'mint' : 'red'}>{report ? (report.webgl2 ? 'YES' : 'NO') : '…'}</Pill>
                  </dd>
                </div>
                <div>
                  <dt>WebGL1</dt>
                  <dd>
                    <Pill tone={report?.webgl1 ? 'mint' : 'red'}>{report ? (report.webgl1 ? 'YES' : 'NO') : '…'}</Pill>
                  </dd>
                </div>
                <div>
                  <dt>GPU renderer</dt>
                  <dd className="mono error-facts__mono">{report?.renderer ?? 'unavailable'}</dd>
                </div>
                <div>
                  <dt>GPU vendor</dt>
                  <dd className="mono error-facts__mono">{report?.vendor ?? 'unavailable'}</dd>
                </div>
                <div>
                  <dt>Max texture</dt>
                  <dd className="mono">{report?.maxTexture ? `${report.maxTexture}px` : 'unknown'}</dd>
                </div>
                <div>
                  <dt>Pixel ratio</dt>
                  <dd className="mono">{typeof window !== 'undefined' ? window.devicePixelRatio.toFixed(2) : '1.00'}</dd>
                </div>
              </dl>
            </OSWindow>

            <OSWindow title="recovery-checklist.txt" titleMeta="TRY THESE IN ORDER" tone="cream">
              <ol className="error-fixes">
                {FIXES.map((fix, index) => (
                  <li key={fix.title}>
                    <span className="error-fixes__n">{index + 1}</span>
                    <div>
                      <strong>{fix.title}</strong>
                      <p>{fix.copy}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </OSWindow>
          </div>
        </div>

        <div className="error-500-footer">
          <div className="error-500-footer__brand">
            <PeahenMark size={38} accent="var(--mint-bar)" />
            <div>
              <strong>Still stuck?</strong>
              <span>
                Open <Link to="/projects" className="link-inline">your projects</Link> in a supported browser, or read the{' '}
                <Link to="/docs" className="link-inline">browser requirements</Link>.
              </span>
            </div>
          </div>
          <Link to="/" className="btn btn--ghost btn--sm">
            <PixelPeahen size={14} framed /> BACK TO HOMEPAGE
          </Link>
        </div>
      </Container>
    </PageShell>
  );
}
