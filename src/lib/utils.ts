import type { GeometryOptions, LightingSettings, LookSnapshot, MaterialTuning } from './studioTypes';

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function uid(prefix = 'id'): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatCurrency(amount: number, currency: 'USD' | 'INR'): string {
  if (currency === 'INR') return `₹${amount.toLocaleString('en-IN')}`;
  return `$${amount.toLocaleString('en-US')}`;
}

export function formatDate(iso: string | number | Date, options?: Intl.DateTimeFormatOptions): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', options ?? { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(iso: string | number | Date): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} · ${date.toLocaleTimeString(
    'en-US',
    { hour: 'numeric', minute: '2-digit' },
  )}`;
}

export function timeAgo(iso: string | number | Date): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  const seconds = Math.max(1, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(date, { month: 'short', day: 'numeric' });
}

/** Only allow in-app redirects such as `/studio?panel=materials`. */
export function safeRedirect(value: string | null | undefined, fallback = '/studio'): string {
  if (!value) return fallback;
  if (!value.startsWith('/') || value.startsWith('//')) return fallback;
  return value;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy path
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'true');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  triggerDownload(url, filename);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function triggerDownload(href: string, filename: string): void {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function baseName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '').replace(/[^a-z0-9_-]+/gi, '_') || 'nihcas';
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value: string): string {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeLook(look: LookSnapshot): string {
  return toBase64Url(JSON.stringify(look));
}

export function decodeLook(value: string | null | undefined): LookSnapshot | null {
  if (!value) return null;
  try {
    const raw = JSON.parse(fromBase64Url(value)) as Partial<LookSnapshot>;
    if (!raw || typeof raw !== 'object' || typeof raw.materialId !== 'string') return null;
    const tuning = raw.tuning as Partial<MaterialTuning> | undefined;
    const lighting = raw.lighting as Partial<LightingSettings> | undefined;
    const geometry = raw.geometry as Partial<GeometryOptions> | undefined;
    return {
      materialId: raw.materialId,
      tuning: {
        roughness: Number(tuning?.roughness ?? 0.2),
        metalness: Number(tuning?.metalness ?? 1),
        clearcoat: Number(tuning?.clearcoat ?? 0.5),
        iridescence: Number(tuning?.iridescence ?? 0),
      },
      lighting: {
        key: Number(lighting?.key ?? 1.5),
        fill: Number(lighting?.fill ?? 0.8),
        rim: Number(lighting?.rim ?? 1.2),
        temp: lighting?.temp === 'warm' || lighting?.temp === 'cool' ? lighting.temp : 'neutral',
        tone: lighting?.tone === 'neutral' ? 'neutral' : 'agx',
      },
      geometry: {
        depth: Number(geometry?.depth ?? 48),
        bevel: Number(geometry?.bevel ?? 8),
        puff: Number(geometry?.puff ?? 0),
        curveSegments: Number(geometry?.curveSegments ?? 12),
      },
    };
  } catch {
    return null;
  }
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function padNumber(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}
