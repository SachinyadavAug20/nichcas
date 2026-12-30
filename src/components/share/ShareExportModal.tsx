import { useCallback, useMemo, useRef, useState } from 'react';
import { Copy, Download, Film, Globe, Link2, Monitor, Phone, Share2, X, Zap } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Pill } from '../ui/Pill';
import { Sticker } from '../ui/Sticker';
import { cn, copyText, downloadBlob } from '../../lib/utils';
import { toast } from '../../store/useToast';
import type { SharedStageApi } from '../../engine/sharedStage';

export type ExportFormat = 'PNG' | 'MP4' | 'GLB';

interface ShareExportModalProps {
  open: boolean;
  onClose: () => void;
  /** The stage API (from SharedStage onReady). */
  api: SharedStageApi | null;
  /** Base filename for downloads. */
  baseName: string;
  /** Current aspect-ratio guide. */
  guide: '1:1' | '9:16' | '16:9' | '4:5' | 'none';
  /** Set the aspect-ratio guide (applies to the stage). */
  onSetGuide: (guide: '1:1' | '9:16' | '16:9' | '4:5' | 'none') => void;
  /** Whether peahen badge is on exports. */
  peahenBadge: boolean;
  /** Toggle peahen badge. */
  onSetPeahenBadge: (value: boolean) => void;
  /** Whether exports are allowed on the current plan. */
  canExport: boolean;
  /** Export gate reason when blocked. */
  gateReason?: string;
  /** Called when the user initiates an export/download. */
  onExport: (format: ExportFormat) => void;
  /** Remix URL to copy/share (computed by the tool). */
  remixUrl?: string;
}

const FRAMES: Array<{ id: '1:1' | '9:16' | '16:9' | '4:5' | 'none'; label: string }> = [
  { id: '1:1', label: '1:1 · Avatar' },
  { id: '4:5', label: '4:5 · IG Post' },
  { id: '9:16', label: '9:16 · Reel' },
  { id: '16:9', label: '16:9 · Banner' },
  { id: 'none', label: 'Free · Stage' },
];

const FORMATS: Array<{ id: ExportFormat; label: string; icon: typeof Monitor; copy: string }> = [
  { id: 'PNG', label: '4K PNG', icon: Monitor, copy: '3840 × 3840 still with optional alpha.' },
  { id: 'MP4', label: '60fps MP4', icon: Film, copy: 'Deterministic 1080 × 1080 loop encoded on-device.' },
  { id: 'GLB', label: '.GLB Model', icon: Globe, copy: 'Game-ready glTF binary for 3D apps.' },
];

export function ShareExportModal({
  open,
  onClose,
  api,
  baseName,
  guide,
  onSetGuide,
  peahenBadge,
  onSetPeahenBadge,
  canExport,
  gateReason,
  onExport,
  remixUrl,
}: ShareExportModalProps) {
  const [tab, setTab] = useState<'share' | 'export'>('share');
  const [copied, setCopied] = useState<string | null>(null);

  const copyImage = useCallback(async () => {
    if (!api) return;
    try {
      const ok = await api.copyPng({ peahenBadge });
      if (ok) {
        setCopied('image');
        toast('PNG copied to clipboard — paste into X, WhatsApp, Discord.', 'success');
      } else {
        toast('Clipboard blocked — download the PNG instead.', 'error');
      }
    } catch {
      toast('Could not copy image.', 'error');
    }
  }, [api, peahenBadge]);

  const copyLink = useCallback(async () => {
    if (!remixUrl) return;
    const ok = await copyText(remixUrl);
    if (ok) {
      setCopied('link');
      toast('Remix link copied — friends can open your exact creation.', 'success');
    } else {
      toast('Clipboard blocked — copy from the address bar.', 'error');
    }
  }, [remixUrl]);

  const postOnX = useCallback(() => {
    if (!remixUrl) return;
    const text = encodeURIComponent(`Made this in NIHCAS — remix it: ${remixUrl}`);
    window.open(`https://x.com/intent/post?text=${text}`, '_blank', 'width=550,height=420');
    toast('Opening X post composer.', 'info');
  }, [remixUrl]);

  const handleExport = useCallback(
    (format: ExportFormat) => {
      if (!canExport) {
        toast(gateReason ?? 'Export limit reached — upgrade to Pro or grab a 7-Day Pass.', 'error');
        return;
      }
      onExport(format);
      onClose();
    },
    [canExport, gateReason, onExport, onClose],
  );

  const clearCopied = useCallback(() => setCopied(null), []);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="share · export"
      meta="NIHCAS · VIRAL"
      tone="mint"
      size="lg"
      dismissible
      footer={
        <>
          <span className="modal__footer-note">
            {canExport ? 'Export ready' : gateReason ?? 'Export locked'}
          </span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
            CLOSE
          </button>
        </>
      }
    >
      <div className="share-modal">
        <div className="share-modal__tabs">
          <button
            type="button"
            className={cn('share-modal__tab', tab === 'share' && 'is-active')}
            onClick={() => setTab('share')}
          >
            <Share2 size={13} aria-hidden="true" /> SHARE
          </button>
          <button
            type="button"
            className={cn('share-modal__tab', tab === 'export' && 'is-active')}
            onClick={() => setTab('export')}
          >
            <Download size={13} aria-hidden="true" /> EXPORT
          </button>
        </div>

        {tab === 'share' && (
          <div className="share-panel">
            <div className="share-panel__row">
              <button
                type="button"
                className={cn('share-btn', copied === 'image' && 'is-copied')}
                onClick={copyImage}
                disabled={!api}
              >
                <Copy size={14} aria-hidden="true" /> {copied === 'image' ? 'COPIED!' : 'COPY IMAGE'}
              </button>
              <button type="button" className="share-btn share-btn--outline" onClick={copyLink} disabled={!remixUrl}>
                <Link2 size={14} aria-hidden="true" /> {copied === 'link' ? 'COPIED!' : 'COPY REMIX LINK'}
              </button>
            </div>
            <div className="share-panel__row">
              <button type="button" className="share-btn share-btn--x" onClick={postOnX} disabled={!remixUrl}>
                <Phone size={14} aria-hidden="true" /> POST ON X
              </button>
              <button type="button" className="share-btn share-btn--random" onClick={clearCopied}>
                <Zap size={14} aria-hidden="true" /> CLEAR
              </button>
            </div>
            <p className="share-panel__hint">
              Paste the image straight into X, WhatsApp, or Discord. Friends who open your remix link can edit and export
              their own version — no SVG needed.
            </p>
          </div>
        )}

        {tab === 'export' && (
          <div className="export-panel">
            <div className="export-panel__section">
              <span className="share-modal__section-title">FRAMING</span>
              <div className="chip-row chip-row--block">
                {FRAMES.map((frame) => {
                  const active = guide === frame.id;
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      className={cn('chip', active && 'is-active')}
                      aria-pressed={active}
                      onClick={() => {
                        onSetGuide(frame.id as any);
                        clearCopied();
                      }}
                    >
                      {frame.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="export-panel__section">
              <span className="share-modal__section-title">DOWNLOADS</span>
              <div className="chip-row chip-row--block">
                {FORMATS.map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    className={cn('share-btn share-btn--block', !canExport && 'is-disabled')}
                    aria-disabled={!canExport}
                    onClick={() => handleExport(fmt.id)}
                  >
                    <fmt.icon size={13} aria-hidden="true" />
                    {fmt.label}
                    {canExport ? '' : ' (LOCKED)'}
                  </button>
                ))}
              </div>
              {peahenBadge && (
                <div className="export-panel__badge">
                  <Sticker tone="mint" rotate={-2}>
                    PEAHEN BADGE ON
                  </Sticker>
                </div>
              )}
              {!canExport && gateReason && (
                <p className="export-panel__hint">{gateReason}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
