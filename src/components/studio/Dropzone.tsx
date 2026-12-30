import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Upload } from 'lucide-react';
import { inspectSvg, readFileAsText } from '../../lib/svg';
import { cn } from '../../lib/utils';

interface DropzoneProps {
  onAccept: (input: { svg: string; name: string }) => void;
  className?: string;
  children?: ReactNode;
  label?: string;
}

const MAX_BYTES = 3_500_000;

/**
 * Accessible SVG picker + drag & drop target. Files are read and sanitized in
 * the browser; nothing is uploaded.
 */
export function Dropzone({ onAccept, className, children, label = 'Drop an SVG here, or click to browse' }: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const acceptFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const looksLikeSvg = file.name.toLowerCase().endsWith('.svg') || file.type === 'image/svg+xml';
    if (!looksLikeSvg) {
      setError(`“${file.name}” is not an SVG. Export your artwork as .svg and try again.`);
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('That file is larger than 3.5 MB. Run it through SVGO, then drop it again.');
      return;
    }
    setBusy(true);
    try {
      const text = await readFileAsText(file);
      const result = inspectSvg(text);
      if (!result.diagnostics.ok) {
        setError(result.diagnostics.error ?? 'That SVG has no shapes NIHCAS can extrude.');
        return;
      }
      onAccept({ svg: result.svg, name: file.name });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that file. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const onDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    void acceptFile(file);
  };

  return (
    <div className={cn('dropzone-wrap', className)}>
      <button
        type="button"
        className={cn('dropzone', dragging && 'is-dragging', error && 'has-error')}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        disabled={busy}
        aria-label={label}
      >
        {children ?? (
          <span className="dropzone__default">
            <span className="dropzone__icon" aria-hidden="true">
              <Upload size={20} />
            </span>
            <strong className="dropzone__title">{busy ? 'READING SVG…' : 'DROP SVG HERE'}</strong>
            <span className="dropzone__hint">or click to browse · max 3.5 MB · stays on device</span>
          </span>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".svg,image/svg+xml"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0];
          void acceptFile(file);
          event.target.value = '';
        }}
      />
      {error && (
        <p className="dropzone__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
