/**
 * NIHCAS viral remix links.
 *
 * A remix link is a URL hash `#remix=<base64url-json>` carrying a tool's
 * deterministic state (text, preset, colors, parameters). Strictly zero user
 * photos are uploaded to any server — a photo referenced in a remix state is a
 * local file the recipient must already have, or a built-in fallback is shown.
 *
 * Format (JSON, base64url-encoded, no padding):
 *   {
 *     v: 1,            // schema version
 *     t: 'text'|'card'|'doodle'|'coin'|'disc'|'charm',  // tool id
 *     ...tool fields
 *   }
 *
 * Opening a `#remix=...` link restores the exact 3D scene and shows a floating
 * "Remixing a NIHCAS look — edit anything & export yours!" banner.
 */

export type RemixTool =
  | 'text'
  | 'card'
  | 'doodle'
  | 'coin'
  | 'disc'
  | 'charm'
  | 'cassette'
  | 'capsule'
  | 'ticket'
  | 'polaroid'
  | 'can'
  | 'qr';

export interface RemixState {
  v: number;
  t: RemixTool;
  /** Display text (names, titles, rim copy, etc.). */
  text?: string;
  /** Material preset id. */
  preset?: string;
  /** Primary accent color (hex). */
  color?: string;
  /** Secondary color (hex). */
  color2?: string;
  /** Numeric parameters, tool-specific. */
  params?: Record<string, number | string>;
  /** Built-in avatar/photo fallback id (not an upload). */
  photo?: string;
}

const SCHEMA_VERSION = 1;
const REMIX_HASH = 'remix=';

/** Encode a remix state into a URL hash fragment (`#remix=...`). */
export function encodeRemix(state: RemixState): string {
  const payload: RemixState = { ...state, v: SCHEMA_VERSION };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  return `#${REMIX_HASH}${b64}`;
}

/** Decode a URL hash fragment back into a remix state, or null if invalid. */
export function decodeRemix(hash: string | null | undefined): RemixState | null {
  if (!hash) return null;
  const marker = hash.includes('#') ? hash.split('#')[1] : hash;
  if (!marker.startsWith(REMIX_HASH)) return null;
  const b64 = marker.slice(REMIX_HASH.length);
  try {
    const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<RemixState>;
    if (!parsed || parsed.v !== SCHEMA_VERSION || !parsed.t) return null;
    return parsed as RemixState;
  } catch {
    return null;
  }
}

/** Read the remix state from the current location's hash. */
export function readRemixFromLocation(): RemixState | null {
  if (typeof window === 'undefined') return null;
  return decodeRemix(window.location.hash);
}

/** Navigate (replace) to a remix link without reloading. */
export function pushRemixLink(state: RemixState): void {
  if (typeof window === 'undefined') return;
  const hash = encodeRemix(state);
  try {
    window.history.replaceState(null, '', hash);
  } catch {
    // best-effort
  }
}

/** Clear the remix hash from the URL. */
export function clearRemixLink(): void {
  if (typeof window === 'undefined') return;
  try {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  } catch {
    // best-effort
  }
}

/** Full remix URL for sharing (origin + path + hash). */
export function remixUrl(state: RemixState): string {
  if (typeof window === 'undefined') return encodeRemix(state);
  return `${window.location.origin}${window.location.pathname}${encodeRemix(state)}`;
}

/** Copy the remix link to the clipboard. Returns true on success. */
export async function copyRemixLink(state: RemixState): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(remixUrl(state));
    return true;
  } catch {
    // fallback: try execCommand via a hidden textarea
    try {
      const area = document.createElement('textarea');
      area.value = remixUrl(state);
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
}
