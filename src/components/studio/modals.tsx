import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Box,
  Check,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Info,
  RotateCcw,
  Sparkles,
  TriangleAlert,
  X,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Toggle } from '../ui/Field';
import { Pill } from '../ui/Pill';
import { Sticker } from '../ui/Sticker';
import { Dropzone } from './Dropzone';
import { cn, copyText, formatBytes } from '../../lib/utils';
import { toast } from '../../store/useToast';
import type { ExportFormat } from '../../lib/db';
import type { SvgDiagnostics } from '../../lib/svg';
import type { MotionSettings } from '../../lib/studioTypes';
import type { PlanId } from '../../store/useSession';
import { LAUNCH_PASS_DAYS, LAUNCH_PASS_USD, PRO_MONTHLY } from '../../lib/plans';

/* ─────────────────────────────────────────────────────────────
   Export job types
   ───────────────────────────────────────────────────────────── */

export interface ExportJob {
  status: 'idle' | 'running' | 'done' | 'error';
  format: ExportFormat;
  fileName: string;
  progress: number;
  frame?: number;
  totalFrames?: number;
  etaSeconds?: number;
  result?: { blob: Blob; size: number; fileName: string; format: ExportFormat };
  error?: string;
}

export interface ExportOptions {
  format: 'GLB' | 'PNG' | 'MP4';
  transparent: boolean;
  compress: boolean;
}

/* ─────────────────────────────────────────────────────────────
   Export options modal
   ───────────────────────────────────────────────────────────── */

const FORMATS: Array<{
  id: 'GLB' | 'PNG' | 'MP4';
  label: string;
  ext: string;
  icon: typeof Box;
  copy: string;
}> = [
  { id: 'GLB', label: '3D Model', ext: '.glb', icon: Box, copy: 'Game-ready glTF binary for Three.js, Blender, or model-viewer.' },
  { id: 'PNG', label: '4K Still', ext: '.png', icon: ImageIcon, copy: '3840 × 3840 frame with clean edges and optional alpha.' },
  { id: 'MP4', label: 'Motion Loop', ext: '.mp4', icon: Film, copy: '1080 × 1080, 60fps. Every frame seeked and encoded on-device.' },
];

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  options: ExportOptions;
  onChange: (patch: Partial<ExportOptions>) => void;
  fileName: string;
  plan: PlanId;
  exportsUsed: number;
  motion: MotionSettings;
  triangles: number;
  onStart: () => void;
}

export function ExportModal({
  open,
  onClose,
  options,
  onChange,
  fileName,
  plan,
  exportsUsed,
  motion,
  triangles,
  onStart,
}: ExportModalProps) {
  const frames = Math.max(1, Math.round(motion.duration * 60));
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="export.app"
      meta="PNG · GLB · MP4"
      tone="mint"
      size="lg"
      footer={
        <>
          <span className="modal__footer-note">
            {plan === 'free' ? `Free plan · ${exportsUsed}/1 exports used` : 'Pro · unlimited exports'}
          </span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
            CANCEL
          </button>
          <button type="button" className="btn btn--primary" onClick={onStart}>
            <Download size={15} aria-hidden="true" /> EXPORT {options.format}
          </button>
        </>
      }
    >
      <div className="export-options">
        <div className="export-formats" role="group" aria-label="Export format">
          {FORMATS.map((item) => {
            const active = options.format === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={cn('export-format', active && 'is-active')}
                aria-pressed={active}
                onClick={() => onChange({ format: item.id })}
              >
                <span className="export-format__icon" aria-hidden="true">
                  <item.icon size={19} />
                </span>
                <span className="export-format__text">
                  <strong>
                    {item.label} <small>{item.ext}</small>
                  </strong>
                  <span>{item.copy}</span>
                </span>
                <span className="export-format__radio" aria-hidden="true">
                  {active && <Check size={12} strokeWidth={3.4} />}
                </span>
              </button>
            );
          })}
        </div>

        <div className="export-settings">
          {options.format === 'GLB' && (
            <>
              <Toggle
                checked={options.compress}
                onChange={(checked) => onChange({ compress: checked })}
                label="Compress GLB"
                description="Runs dedupe, prune, weld, and attribute quantize. Kept only when the file gets smaller."
              />
              <p className="export-meta">
                <Pill tone="lilac">MESH</Pill> {triangles.toLocaleString('en-US')} triangles · glTF 2.0 binary · PBR metallic-roughness
              </p>
            </>
          )}
          {options.format === 'PNG' && (
            <>
              <Toggle
                checked={options.transparent}
                onChange={(checked) => onChange({ transparent: checked })}
                label="Transparent background"
                description="Alpha channel preserved. Turn off for a deep violet studio background."
              />
              <p className="export-meta">
                <Pill tone="pink">STILL</Pill> 3840 × 3840 · PNG · 2:3:1 ratio stays square regardless of stage shape
              </p>
            </>
          )}
          {options.format === 'MP4' && (
            <>
              <div className="note-box note-box--lilac">
                <Info size={15} aria-hidden="true" />
                <span>
                  {motion.type === 'none'
                    ? 'No motion selected, so the clip will be a short hold. Pick Spin, Bob, Pendulum, or Spin + Bob for a real loop.'
                    : `Looping ${motion.type === 'spinBob' ? 'spin + bob' : motion.type} over ${motion.duration.toFixed(1)} seconds. The first and last frames line up seamlessly.`}
                </span>
              </div>
              <p className="export-meta">
                <Pill tone="yellow">{frames} FRAMES</Pill> 1080 × 1080 · 60fps · H.264 MP4 · ~9 Mbps · WebM fallback if H.264 is unavailable
              </p>
            </>
          )}
        </div>

        <div className="export-file">
          <span className="field__label">WILL SAVE AS</span>
          <code>{fileName}</code>
          <span className="export-file__note">Downloads to your device and is logged in your local Exports library.</span>
        </div>
      </div>
    </Modal>
  );
}

/* ─────────────────────────────────────────────────────────────
   Export progress / result modal
   ───────────────────────────────────────────────────────────── */

interface ExportProgressModalProps {
  open: boolean;
  job: ExportJob;
  onCancel: () => void;
  onClose: () => void;
  onDownloadAgain: () => void;
  onRetry: () => void;
}

export function ExportProgressModal({ open, job, onCancel, onClose, onDownloadAgain, onRetry }: ExportProgressModalProps) {
  const running = job.status === 'running';
  const percent = Math.round(Math.min(1, Math.max(0, job.progress)) * 100);
  const done = job.status === 'done';
  const failed = job.status === 'error';
  const title = running ? `exporting-${job.format.toLowerCase()}` : done ? 'export-complete' : 'export-failed';

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!running}
      title={title}
      meta={running ? 'RENDERING ON YOUR GPU' : done ? 'SAVED TO THIS DEVICE' : 'NOTHING WAS CHARGED'}
      tone={done ? 'mint' : failed ? 'pink' : 'yellow'}
      size="md"
      footer={
        running ? (
          <>
            <span className="modal__footer-note">Keep this tab open while the frames render.</span>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
              <X size={13} aria-hidden="true" /> CANCEL EXPORT
            </button>
          </>
        ) : done ? (
          <>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onDownloadAgain}>
              <Download size={13} aria-hidden="true" /> DOWNLOAD AGAIN
            </button>
            <Link to="/projects/exports" className="btn btn--ghost btn--sm" onClick={onClose}>
              VIEW EXPORTS
            </Link>
            <button type="button" className="btn btn--mint" onClick={onClose}>
              <Check size={14} aria-hidden="true" /> DONE
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
              CLOSE
            </button>
            <button type="button" className="btn btn--primary" onClick={onRetry}>
              <RotateCcw size={13} aria-hidden="true" /> TRY AGAIN
            </button>
          </>
        )
      }
    >
      {running && (
        <div className="export-progress" aria-live="polite">
          <div className="export-progress__head">
            <strong>{job.fileName}</strong>
            <span className="export-progress__percent">{percent}%</span>
          </div>
          <div
            className="export-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label={`Export progress: ${percent}%`}
          >
            <div className="export-bar__fill" style={{ width: `${percent}%` }} />
          </div>
          <div className="export-progress__meta">
            {job.totalFrames ? (
              <span>
                Frame {job.frame ?? 0} / {job.totalFrames}
              </span>
            ) : (
              <span>Building {job.format} geometry &amp; buffers…</span>
            )}
            {typeof job.etaSeconds === 'number' && <span>ETA {Math.max(0, Math.ceil(job.etaSeconds))}s</span>}
          </div>
          <p className="panel-note">
            {job.format === 'MP4'
              ? 'Each frame is rendered at an exact timestamp, then encoded. Closing this modal cancels the export.'
              : job.format === 'GLB'
                ? 'Extracting meshes, PBR material values, and creased normals from the stage.'
                : 'Rendering 3840 × 3840 pixels and reading back the alpha channel.'}
          </p>
        </div>
      )}

      {done && job.result && (
        <div className="export-done" aria-live="polite">
          <div className="export-done__badge" aria-hidden="true">
            <Check size={34} strokeWidth={3} />
          </div>
          <div className="export-done__text">
            <strong>{job.result.fileName}</strong>
            <span>
              {job.result.format} · {formatBytes(job.result.size)}
            </span>
          </div>
          <div className="export-done__file">
            <span className="export-done__chip">
              <Download size={13} aria-hidden="true" /> DOWNLOADED
            </span>
            <span className="export-done__chip">
              <Sparkles size={13} aria-hidden="true" /> LOGGED IN EXPORTS
            </span>
          </div>
          <p className="panel-note">
            {job.result.format === 'WEBM'
              ? 'WebCodecs H.264 was unavailable, so this loop was recorded as WebM instead.'
              : 'Your file was downloaded and a copy of the look was saved to the Exports tab in your local library.'}
          </p>
        </div>
      )}

      {failed && (
        <div className="export-failed" role="alert">
          <div className="export-done__badge export-done__badge--error" aria-hidden="true">
            <TriangleAlert size={30} strokeWidth={2.6} />
          </div>
          <strong>The export did not finish.</strong>
          <p>{job.error ?? 'Something interrupted the render. Your project is untouched.'}</p>
          <p className="panel-note">Nothing was charged against your export allowance.</p>
        </div>
      )}
    </Modal>
  );
}

/* ─────────────────────────────────────────────────────────────
   Paywall
   ───────────────────────────────────────────────────────────── */

interface PaywallModalProps {
  open: boolean;
  onClose: () => void;
  plan: PlanId;
  exportsUsed: number;
}

export function PaywallModal({ open, onClose, plan, exportsUsed }: PaywallModalProps) {
  const usedAll = plan === 'free' && exportsUsed >= 1;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="more-exports.pls"
      meta="DEMO CHECKOUT"
      tone="yellow"
      size="lg"
      footer={
        <>
          <span className="modal__footer-note">Demo checkout — no card, no charge.</span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
            NOT NOW
          </button>
          <Link to="/pricing" className="btn btn--ghost btn--sm" onClick={onClose}>
            COMPARE PLANS
          </Link>
        </>
      }
    >
      <div className="paywall">
        <div className="paywall__head">
          <Sticker tone="pink" rotate={-4}>
            {usedAll ? 'FREE EXPORT USED' : 'UNLOCK MORE'}
          </Sticker>
          <h2 className="display paywall__title">{usedAll ? 'That was your free export.' : 'This look wants a bigger plan.'}</h2>
          <p className="paywall__copy">
            {usedAll
              ? 'The free plan includes one finished file on the house. Everything else in the studio stays open — only exports are capped.'
              : 'Your current plan does not include this export. Upgrade once and every format unlocks.'}
          </p>
        </div>

        <div className="paywall__plans">
          <div className="paywall-card">
            <div className="paywall-card__head">
              <span className="paywall-card__name">PRO</span>
              <Pill tone="yellow">MONTHLY</Pill>
            </div>
            <div className="paywall-card__price">
              ${PRO_MONTHLY.USD}<small>/month</small>
            </div>
            <ul>
              <li>
                <Check size={13} strokeWidth={3} aria-hidden="true" /> Unlimited GLB, PNG &amp; MP4 exports
              </li>
              <li>
                <Check size={13} strokeWidth={3} aria-hidden="true" /> GLB compression pass
              </li>
              <li>
                <Check size={13} strokeWidth={3} aria-hidden="true" /> Unlimited saved looks &amp; new tools
              </li>
            </ul>
            <Link to="/checkout/success?plan=pro&currency=USD" className="btn btn--primary btn--block" onClick={onClose}>
              GO PRO — ${PRO_MONTHLY.USD}/MO <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <div className="paywall-card paywall-card--pass">
            <div className="paywall-card__head">
              <span className="paywall-card__name">7-DAY LAUNCH PASS</span>
              <Pill tone="mint">ONE PAYMENT</Pill>
            </div>
            <div className="paywall-card__price">
              ${LAUNCH_PASS_USD}<small>for {LAUNCH_PASS_DAYS} days</small>
            </div>
            <ul>
              <li>
                <Check size={13} strokeWidth={3} aria-hidden="true" /> Everything in Pro for {LAUNCH_PASS_DAYS} days
              </li>
              <li>
                <Check size={13} strokeWidth={3} aria-hidden="true" /> Unlimited GLB, PNG &amp; MP4 exports
              </li>
              <li>
                <Check size={13} strokeWidth={3} aria-hidden="true" /> No renewals — expires automatically
              </li>
            </ul>
            <Link to="/checkout/success?plan=pass&currency=USD" className="btn btn--mint btn--block" onClick={onClose}>
              GET 7-DAY PASS — ${LAUNCH_PASS_USD} <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <p className="paywall__fine">
          This build is local-first: checkout is simulated, nothing is charged, and your plan flag is stored on this device only.
        </p>
      </div>
    </Modal>
  );
}

/* ─────────────────────────────────────────────────────────────
   SVG diagnostics & repair
   ───────────────────────────────────────────────────────────── */

interface SvgRepairModalProps {
  open: boolean;
  onClose: () => void;
  fileName: string;
  diagnostics: SvgDiagnostics;
  simplifyCurves: boolean;
  onSimplifyCurves: (value: boolean) => void;
  repairWinding: boolean;
  onRepairWinding: (value: boolean) => void;
  onReplace: (input: { svg: string; name: string }) => void;
}

function reportText(fileName: string, diag: SvgDiagnostics): string {
  const lines = [
    `NIHCAS SVG report — ${fileName}`,
    `status: ${diag.ok ? 'ok' : 'blocked'}`,
    `shapes: ${diag.renderableShapes} (${diag.filledShapes} filled, ${diag.strokeOnlyShapes} stroke-only)`,
    `subpaths: ${diag.closedSubpaths} closed, ${diag.openSubpaths} open`,
    `curve commands: ${diag.nodeCount}`,
    `viewBox: ${diag.viewBox ?? 'missing'}`,
    `size: ${formatBytes(diag.originalSize)} original → ${formatBytes(diag.cleanedSize)} sanitized`,
    `live text: ${diag.hasText ? 'yes' : 'no'} · embedded raster removed: ${diag.hasImage ? 'yes' : 'no'}`,
    '',
    ...diag.warnings.map((warning) => `[${warning.severity.toUpperCase()}] ${warning.title}: ${warning.detail}`),
  ];
  return lines.join('\n');
}

export function SvgRepairModal({
  open,
  onClose,
  fileName,
  diagnostics,
  simplifyCurves,
  onSimplifyCurves,
  repairWinding,
  onRepairWinding,
  onReplace,
}: SvgRepairModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="diagnostics.report"
      meta={fileName}
      tone="lilac"
      size="lg"
      footer={
        <>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={async () => {
              const ok = await copyText(reportText(fileName, diagnostics));
              toast(ok ? 'Diagnostics report copied.' : 'Clipboard blocked — select the text instead.', ok ? 'success' : 'error');
            }}
          >
            <Copy size={13} aria-hidden="true" /> COPY REPORT
          </button>
          <span className="modal__footer-note">Diagnostics run locally on every SVG change.</span>
          <button type="button" className="btn btn--primary btn--sm" onClick={onClose}>
            DONE
          </button>
        </>
      }
    >
      <div className="repair">
        <div className="repair__stats">
          <div className="repair-stat">
            <strong>{diagnostics.renderableShapes}</strong>
            <span>SHAPES</span>
          </div>
          <div className="repair-stat">
            <strong>{diagnostics.filledShapes}</strong>
            <span>FILLED</span>
          </div>
          <div className={cn('repair-stat', diagnostics.strokeOnlyShapes > 0 && 'is-warn')}>
            <strong>{diagnostics.strokeOnlyShapes}</strong>
            <span>STROKE ONLY</span>
          </div>
          <div className={cn('repair-stat', diagnostics.openSubpaths > 0 && 'is-warn')}>
            <strong>{diagnostics.openSubpaths}</strong>
            <span>OPEN PATHS</span>
          </div>
          <div className="repair-stat">
            <strong>{diagnostics.nodeCount.toLocaleString('en-US')}</strong>
            <span>CURVE NODES</span>
          </div>
        </div>

        <div className="repair__toggles">
          <Toggle
            checked={simplifyCurves}
            onChange={onSimplifyCurves}
            label="Simplify curves"
            description="Samples curves at 5 segments instead of the slider value. Best for heavy files that feel sluggish."
          />
          <Toggle
            checked={repairWinding}
            onChange={onRepairWinding}
            label="Close open contours"
            description="Appends Z to filled open subpaths so fills and holes resolve cleanly before extrusion."
          />
        </div>

        {diagnostics.warnings.length > 0 ? (
          <ul className="warn-list">
            {diagnostics.warnings.map((warning) => (
              <li key={warning.id} className={cn('warn-item', `warn-item--${warning.severity}`)}>
                <span className="warn-item__badge">
                  {warning.severity === 'error' ? (
                    <TriangleAlert size={13} aria-hidden="true" />
                  ) : warning.severity === 'warn' ? (
                    <TriangleAlert size={13} aria-hidden="true" />
                  ) : (
                    <Info size={13} aria-hidden="true" />
                  )}
                  {warning.severity.toUpperCase()}
                </span>
                <div>
                  <strong>{warning.title}</strong>
                  <p>{warning.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="note-box note-box--mint">
            <Check size={15} aria-hidden="true" />
            <span>This SVG is clean: all shapes are filled, closed, and ready to extrude.</span>
          </div>
        )}

        <div className="repair__replace">
          <span className="field__label">FIX IT AT THE SOURCE?</span>
          <Dropzone
            label="Drop a repaired SVG to replace the current file"
            onAccept={(input) => {
              onReplace(input);
              onClose();
            }}
          >
            <span className="dropzone__compact">
              <RotateCcw size={15} aria-hidden="true" /> Drop a repaired SVG to replace this file
            </span>
          </Dropzone>
        </div>
      </div>
    </Modal>
  );
}

/* ─────────────────────────────────────────────────────────────
   Shortcuts
   ───────────────────────────────────────────────────────────── */

const SHORTCUTS: Array<{ keys: string[]; label: string; group: string }> = [
  { keys: ['⌘', 'E'], label: 'Open export sheet (Ctrl on Windows)', group: 'Project' },
  { keys: ['⌘', 'S'], label: 'Save project to this device', group: 'Project' },
  { keys: ['Space'], label: 'Play or pause the motion loop', group: 'Stage' },
  { keys: ['R'], label: 'Reset camera to the current preset', group: 'Stage' },
  { keys: ['1'], label: 'Layers panel', group: 'Panels' },
  { keys: ['2'], label: 'Materials panel', group: 'Panels' },
  { keys: ['3'], label: 'Lighting panel', group: 'Panels' },
  { keys: ['4'], label: 'Camera panel', group: 'Panels' },
  { keys: ['5'], label: 'Motion panel', group: 'Panels' },
  { keys: ['6'], label: 'AI Style Bar', group: 'Panels' },
  { keys: ['?'], label: 'Open this shortcut sheet', group: 'Panels' },
  { keys: ['Esc'], label: 'Close a modal or the mobile tray', group: 'Panels' },
  { keys: ['⌘', '↵'], label: 'Apply the Style Bar prompt', group: 'Style Bar' },
  { keys: ['Drag'], label: 'Orbit around the object', group: 'Stage' },
  { keys: ['Scroll'], label: 'Zoom the camera in and out', group: 'Stage' },
];

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  const groups = Array.from(new Set(SHORTCUTS.map((item) => item.group)));
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="shortcuts.txt"
      meta="NATIVE KEYBOARD"
      tone="lilac"
      size="lg"
      footer={
        <>
          <span className="modal__footer-note">Shortcuts pause while you are typing in a field.</span>
          <button type="button" className="btn btn--primary btn--sm" onClick={onClose}>
            GOT IT
          </button>
        </>
      }
    >
      <div className="shortcut-groups">
        {groups.map((group) => (
          <section key={group} className="shortcut-group">
            <h3>{group}</h3>
            <ul>
              {SHORTCUTS.filter((item) => item.group === group).map((item) => (
                <li key={item.label}>
                  <span>{item.label}</span>
                  <span className="shortcut-keys">
                    {item.keys.map((key) => (
                      <span key={key} className="kbd">
                        {key}
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  );
}
