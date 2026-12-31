import { useCallback, useState } from 'react';
import { Share2 } from 'lucide-react';
import { Segmented } from '../ui/Field';
import { ShareExportModal } from './ShareExportModal';
import { cn } from '../../lib/utils';
import { toast } from '../../store/useToast';
import type { SharedStageApi } from '../../engine/sharedStage';

export type SimpleProMode = 'simple' | 'pro';

interface ViralControlsProps {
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
  onExport: (format: 'PNG' | 'MP4' | 'GLB') => void;
  /** Remix URL to copy/share (computed by the tool). */
  remixUrl?: string;
  /** Roll a curated high-taste look. */
  onSurpriseMe?: () => void;
  /** Current simple/pro mode. */
  mode?: SimpleProMode;
  /** Toggle simple/pro mode. */
  onSetMode?: (mode: SimpleProMode) => void;
  /** Show the Simple/Pro toggle. */
  showSimplePro?: boolean;
  /** Show the Surprise Me button. */
  showSurpriseMe?: boolean;
}

export function ViralControls({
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
  onSurpriseMe,
  mode = 'simple',
  onSetMode,
  showSimplePro = true,
  showSurpriseMe = true,
}: ViralControlsProps) {
  const [shareOpen, setShareOpen] = useState(false);

  const handleSurpriseMe = useCallback(() => {
    onSurpriseMe?.();
    toast('Look remixed — enjoy!', 'success');
  }, [onSurpriseMe]);

  return (
    <>
      <div className="viral-controls">
        <div className="viral-controls__row">
          {showSimplePro && onSetMode && (
            <Segmented
              options={[
                { value: 'simple', label: 'SIMPLE' },
                { value: 'pro', label: 'PRO' },
              ]}
              value={mode}
              onChange={(value) => onSetMode(value as SimpleProMode)}
              ariaLabel="Simple / Pro mode"
              className="viral-controls__mode"
            />
          )}

          <div className="viral-controls__actions">
            {showSurpriseMe && onSurpriseMe && (
              <button
                type="button"
                className="btn btn--mint btn--sm"
                onClick={handleSurpriseMe}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block', marginRight: '6px' }}>
                  <rect x="2" y="2" width="20" height="20" rx="4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                  <circle cx="7" cy="7" r="1.1" fill="currentColor" />
                  <circle cx="17" cy="17" r="1.1" fill="currentColor" />
                  <circle cx="12" cy="12" r="1.1" fill="currentColor" />
                </svg>
                SURPRISE ME
              </button>
            )}
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => setShareOpen(true)}
            >
              <Share2 size={13} aria-hidden="true" /> SHARE / EXPORT
            </button>
          </div>
        </div>

        <ShareExportModal
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          api={api}
          baseName={baseName}
          guide={guide}
          onSetGuide={onSetGuide}
          peahenBadge={peahenBadge}
          onSetPeahenBadge={onSetPeahenBadge}
          canExport={canExport}
          gateReason={gateReason}
          onExport={onExport}
          remixUrl={remixUrl}
        />
      </div>
    </>
  );
}
