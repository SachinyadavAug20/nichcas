import { useCallback, useState } from 'react';
import { Copy, Download, Film, Globe, RefreshCw, Share2, X } from 'lucide-react';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { toast } from '../../store/useToast';
import { copyRemixLink, remixUrl, type RemixState } from '../../lib/shareRemix';
import type { SharedStageApi } from '../../engine/sharedStage';

export type StageShareBarProps = {
  /** Optional SharedStageApi (3D tools). */
  api: SharedStageApi | null;
  /** Base filename for exports. */
  baseName: string;
  /** Current aspect-ratio guide. */
  guide: '1:1' | '9:16' | '16:9' | '4:5' | 'none';
  /** Set the aspect-ratio guide. */
  onSetGuide?: (guide: '1:1' | '9:16' | '16:9' | '4:5' | 'none') => void;
  /** Peahen badge on exports. */
  peahenBadge: boolean;
  /** Toggle peahen badge. */
  onSetPeahenBadge?: (value: boolean) => void;
  /** Whether exports are allowed on the current plan. */
  canExport: boolean;
  /** Export gate reason when blocked. */
  gateReason?: string;
  /** Export handler (PNG | MP4 | GLB). */
  onExport?: (format: 'PNG' | 'MP4' | 'GLB') => void;
  /** Remix state (to build the share URL). */
  remixState?: RemixState;
  /** Surprise Me handler. */
  onSurpriseMe?: () => void;
  /** Copy-image handler (2D labs without a stage API). */
  onCopyImage?: () => Promise<boolean>;
  /** Export-PNG handler (2D labs without a stage API). */
  onExportPng?: () => void;
};

export function StageShareBar({
  api,
  baseName,
  guide,
  onSetGuide,
  peahenBadge,
  onSetPeahenBadge,
  canExport,
  gateReason,
  onExport,
  remixState,
  onSurpriseMe,
  onCopyImage,
  onExportPng,
}: StageShareBarProps) {
  const [copied, setCopied] = useState<'none' | 'image' | 'link'>('none');
  const [shareOpen, setShareOpen] = useState(false);
  const remixLink = remixState ? remixUrl(remixState) : undefined;

  const clearCopied = useCallback(() => setCopied('none'), []);

  const copyImage = useCallback(async () => {
    const ok = api ? await api.copyPng({ peahenBadge }) : (onCopyImage ? await onCopyImage() : false);
    if (ok) {
      setCopied('image');
      setTimeout(clearCopied, 1800);
      toast('PNG copied to clipboard — paste into X, WhatsApp, Discord.', 'success');
    } else {
      toast('Clipboard blocked — download the PNG instead.', 'error');
    }
  }, [api, peahenBadge, onCopyImage, clearCopied]);

  const copyLink = useCallback(async () => {
    if (!remixLink) return;
    const ok = await copyRemixLink(remixState!);
    if (ok) {
      setCopied('link');
      setTimeout(clearCopied, 1800);
      toast('Remix link copied — friends can open your exact creation.', 'success');
    } else {
      toast('Clipboard blocked — copy from the address bar.', 'error');
    }
  }, [remixLink, remixState, clearCopied]);

  const postOnX = useCallback(() => {
    if (!remixLink) return;
    const text = encodeURIComponent(`Made this in NIHCAS — remix it: ${remixLink}`);
    window.open(`https://x.com/intent/post?text=${text}`, '_blank', 'width=550,height=420');
    toast('Opening X post composer.', 'info');
  }, [remixLink]);

  const handleExport = useCallback(
    (format: 'PNG' | 'MP4' | 'GLB') => {
      if (!canExport) {
        toast(gateReason ?? 'Export limit reached — upgrade to Pro or grab a 7-Day Pass.', 'error');
        return;
      }
      onExport?.(format);
    },
    [canExport, gateReason, onExport],
  );

  const handleSurpriseMe = useCallback(() => {
    onSurpriseMe?.();
    toast('Look remixed — enjoy!', 'success');
  }, [onSurpriseMe]);

  return (
    <>
      <div className="stage-share-bar">
        <div className="stage-share-bar__row">
          <button
            type="button"
            className={cn('stage-share-btn', copied === 'image' && 'is-copied')}
            onClick={copyImage}
            disabled={!api && !onCopyImage}
          >
            <Copy size={13} aria-hidden="true" />
            {copied === 'image' ? 'COPIED!' : 'COPY IMAGE'}
          </button>
          <button
            type="button"
            className="stage-share-btn stage-share-btn--png"
            onClick={() => {
              const exp = api ? () => api.exportPng({ peahenBadge }).then((b) => downloadBlob(b, `${baseName}_4k.png`)) : onExportPng;
              exp?.();
            }}
            disabled={!api && !onExportPng}
          >
            <Download size={13} aria-hidden="true" /> EXPORT PNG
          </button>
          {api && (
            <button
              type="button"
              className="stage-share-btn stage-share-btn--video"
              onClick={() => handleExport('MP4')}
              disabled={!canExport}
            >
              <Film size={13} aria-hidden="true" /> EXPORT MP4
            </button>
          )}
          {api && (
            <button
              type="button"
              className="stage-share-btn stage-share-btn--glb"
              onClick={() => handleExport('GLB')}
              disabled={!canExport}
            >
              <Globe size={13} aria-hidden="true" /> EXPORT GLB
            </button>
          )}
          <button
            type="button"
            className={cn('stage-share-btn stage-share-btn--link', copied === 'link' && 'is-copied')}
            onClick={copyLink}
            disabled={!remixLink}
          >
            <Share2 size={13} aria-hidden="true" />
            {copied === 'link' ? 'COPIED!' : 'SHARE REMIX'}
          </button>
          {onSurpriseMe && (
            <button type="button" className="stage-share-btn stage-share-btn--surprise" onClick={handleSurpriseMe}>
              <RefreshCw size={13} aria-hidden="true" /> SURPRISE ME
            </button>
          )}
        </div>
      </div>

      {shareOpen && (
        <div className="stage-share-popover">
          <div className="stage-share-popover__body">
            <div className="stage-share-popover__head">
              <span className="stage-share-popover__title">SHARE REMIX</span>
              <button type="button" className="stage-share-popover__close" onClick={() => setShareOpen(false)}>
                <X size={14} aria-hidden="true" />
              </button>
            </div>
            <p className="stage-share-popover__hint">Open this link to remix your exact creation — no uploads, fully local.</p>
            <div className="stage-share-popover__link">
              <input
                className="stage-share-popover__input"
                readOnly
                defaultValue={remixLink ?? ''}
              />
              <button type="button" className="stage-share-btn stage-share-btn--copy" onClick={copyLink} disabled={!remixLink}>
                COPY
              </button>
            </div>
            <div className="stage-share-popover__actions">
              <button type="button" className="stage-share-btn stage-share-btn--x" onClick={postOnX} disabled={!remixLink}>
                <Share2 size={13} aria-hidden="true" /> POST ON X
              </button>
              <button type="button" className="stage-share-btn stage-share-btn--ghost" onClick={() => setShareOpen(false)}>
                CLOSE
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
