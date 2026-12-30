import { getPreset } from './presets';
import { N_MARK_SVG, PEAHEN_SVG, STARBURST_SVG, BOLT_SVG, textToPixelSvg } from './sampleSvgs';
import type { GeometryOptions, LightingSettings, MaterialTuning, StudioSnapshot } from './studioTypes';
import { uid } from './utils';

export type StoreName = 'projects' | 'exports' | 'presets' | 'submissions';
export type ExportFormat = 'GLB' | 'PNG' | 'MP4' | 'WEBM';

export interface ProjectRecord {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  favorite: boolean;
  presetId: string;
  snapshot: StudioSnapshot;
}

export interface ExportRecord {
  id: string;
  fileName: string;
  format: ExportFormat;
  size: number;
  createdAt: number;
  projectName: string;
  status: 'complete' | 'expired';
  snapshot: StudioSnapshot;
}

export interface CustomPresetRecord {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  materialId: string;
  tuning: MaterialTuning;
  lighting: LightingSettings;
  geometry: GeometryOptions;
}

export interface SubmissionRecord {
  id: string;
  title: string;
  handle: string;
  presetId: string;
  createdAt: number;
  status: 'in-review';
}

const DB_NAME = 'nihcas_local';
const DB_VERSION = 1;
const STORES: StoreName[] = ['projects', 'exports', 'presets', 'submissions'];
const SEED_KEY = 'nihcas_seed_v1';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        for (const store of STORES) {
          if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function fallbackKey(store: StoreName): string {
  return `nihcas.fallback.${store}`;
}

function fallbackGetAll<T>(store: StoreName): T[] {
  try {
    const raw = localStorage.getItem(fallbackKey(store));
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function fallbackSetAll<T>(store: StoreName, rows: T[]): void {
  try {
    localStorage.setItem(fallbackKey(store), JSON.stringify(rows));
  } catch {
    // Storage can be full or blocked in private mode; the UI still works in-memory for this session.
  }
}

export async function dbGetAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDb();
  if (!db) return fallbackGetAll<T>(store);
  try {
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const request = tx.objectStore(store).getAll();
      request.onsuccess = () => resolve(request.result as T[]);
      request.onerror = () => reject(request.error);
    });
  } catch {
    return fallbackGetAll<T>(store);
  }
}

export async function dbPut<T extends { id: string }>(store: StoreName, value: T): Promise<void> {
  const db = await openDb();
  if (!db) {
    const rows = fallbackGetAll<T>(store);
    const index = rows.findIndex((row) => row.id === value.id);
    if (index >= 0) rows[index] = value;
    else rows.push(value);
    fallbackSetAll(store, rows);
    return;
  }
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const rows = fallbackGetAll<T>(store);
    fallbackSetAll(store, [...rows.filter((row) => row.id !== value.id), value]);
  }
}

export async function dbDelete(store: StoreName, id: string): Promise<void> {
  const db = await openDb();
  if (!db) {
    fallbackSetAll(
      store,
      fallbackGetAll<{ id: string }>(store).filter((row) => row.id !== id),
    );
    return;
  }
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    fallbackSetAll(
      store,
      fallbackGetAll<{ id: string }>(store).filter((row) => row.id !== id),
    );
  }
}

export function snapshotFromPreset(presetId: string, svg: string, svgName: string): StudioSnapshot {
  const preset = getPreset(presetId);
  return {
    svg,
    svgName,
    materialId: preset.materialId,
    tuning: { ...preset.tuning },
    lighting: { ...preset.lighting },
    geometry: { ...preset.geometry },
  };
}

async function seedOnce<T extends { id: string }>(store: StoreName, rows: T[]): Promise<void> {
  let seeded: Record<string, boolean> = {};
  try {
    seeded = JSON.parse(localStorage.getItem(SEED_KEY) ?? '{}') as Record<string, boolean>;
  } catch {
    seeded = {};
  }
  if (seeded[store]) return;
  const existing = await dbGetAll(store);
  if (existing.length === 0) {
    for (const row of rows) await dbPut(store, row);
  }
  seeded[store] = true;
  try {
    localStorage.setItem(SEED_KEY, JSON.stringify(seeded));
  } catch {
    // ignore
  }
}

const HOUR = 3600_000;
const DAY = 24 * HOUR;

export async function seedProjects(): Promise<void> {
  await seedOnce('projects', [
    {
      id: 'demo_peahen_chrome',
      name: 'Peahen, But Make It Chrome',
      createdAt: Date.now() - 4 * DAY,
      updatedAt: Date.now() - 2 * HOUR,
      favorite: true,
      presetId: 'bubblegum-chrome',
      snapshot: snapshotFromPreset('bubblegum-chrome', PEAHEN_SVG, 'nihcas-peahen.svg'),
    },
    {
      id: 'demo_acid_bolt',
      name: 'Acid Bolt Reel',
      createdAt: Date.now() - 3 * DAY,
      updatedAt: Date.now() - 22 * HOUR,
      favorite: false,
      presetId: 'acid-slime',
      snapshot: snapshotFromPreset('acid-slime', BOLT_SVG, 'bolt.svg'),
    },
    {
      id: 'demo_poolside_wordmark',
      name: 'Poolside Wordmark',
      createdAt: Date.now() - 2 * DAY,
      updatedAt: Date.now() - 2 * DAY,
      favorite: true,
      presetId: 'poolsuite-sunset',
      snapshot: snapshotFromPreset('poolsuite-sunset', textToPixelSvg('POOL'), 'pool.svg'),
    },
    {
      id: 'demo_foil_burst',
      name: 'Holo Starburst Sticker',
      createdAt: Date.now() - 6 * DAY,
      updatedAt: Date.now() - 5 * DAY,
      favorite: false,
      presetId: 'hologram-foil',
      snapshot: snapshotFromPreset('hologram-foil', STARBURST_SVG, 'starburst.svg'),
    },
    {
      id: 'demo_obsidian_mark',
      name: 'Obsidian N Mark',
      createdAt: Date.now() - 8 * DAY,
      updatedAt: Date.now() - 7 * DAY,
      favorite: false,
      presetId: 'obsidian-noir',
      snapshot: snapshotFromPreset('obsidian-noir', N_MARK_SVG, 'nihcas-mark.svg'),
    },
    {
      id: 'demo_glass_ring',
      name: 'Optical Glass Ring',
      createdAt: Date.now() - 10 * DAY,
      updatedAt: Date.now() - 9 * DAY,
      favorite: false,
      presetId: 'optical-glass',
      snapshot: snapshotFromPreset('optical-glass', STARBURST_SVG, 'starburst.svg'),
    },
  ] as ProjectRecord[]);
}

export async function seedExports(): Promise<void> {
  const rows: Array<[string, ExportFormat, number, number, string, string, string]> = [
    ['peahen_hero_4k.png', 'PNG', 2_408_332, 2 * HOUR, 'Peahen, But Make It Chrome', 'bubblegum-chrome', PEAHEN_SVG],
    ['acid_bolt_loop.mp4', 'MP4', 6_192_401, 20 * HOUR, 'Acid Bolt Reel', 'acid-slime', BOLT_SVG],
    ['poolside_web.glb', 'GLB', 486_120, 2 * DAY, 'Poolside Wordmark', 'poolsuite-sunset', textToPixelSvg('POOL')],
  ];
  await seedOnce(
    'exports',
    rows.map(([fileName, format, size, age, projectName, presetId, svg], index) => ({
      id: `seed_export_${index}`,
      fileName,
      format,
      size,
      createdAt: Date.now() - age,
      projectName,
      status: 'complete' as const,
      snapshot: snapshotFromPreset(presetId, svg, `${projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`),
    })),
  );
}

export async function seedCustomPresets(): Promise<void> {
  const bubblegum = getPreset('bubblegum-chrome');
  const midnight = getPreset('midnight-chrome');
  await seedOnce('presets', [
    {
      id: 'demo_preset_house_pink',
      name: 'House Pink (a little wetter)',
      createdAt: Date.now() - 5 * DAY,
      updatedAt: Date.now() - 5 * DAY,
      materialId: bubblegum.materialId,
      tuning: { ...bubblegum.tuning, roughness: 0.07, clearcoat: 1 },
      lighting: { ...bubblegum.lighting, rim: 1.7 },
      geometry: { ...bubblegum.geometry, depth: 56, bevel: 11 },
    },
    {
      id: 'demo_preset_quiet_noir',
      name: 'Quiet Noir',
      createdAt: Date.now() - 2 * DAY,
      updatedAt: Date.now() - 2 * DAY,
      materialId: 'obsidian',
      tuning: { roughness: 0.18, metalness: 0.72, clearcoat: 1, iridescence: 0.12 },
      lighting: { key: 1.25, fill: 0.55, rim: 1.85, temp: 'cool', tone: 'agx' },
      geometry: { depth: 52, bevel: 9, puff: 0, curveSegments: 12 },
    },
  ] satisfies CustomPresetRecord[]);
}

export async function saveNewExport(input: {
  fileName: string;
  format: ExportFormat;
  size: number;
  projectName: string;
  snapshot: StudioSnapshot;
}): Promise<ExportRecord> {
  const record: ExportRecord = {
    id: uid('exp'),
    ...input,
    createdAt: Date.now(),
    status: 'complete',
  };
  await dbPut('exports', record);
  return record;
}

export async function saveCustomPreset(input: Omit<CustomPresetRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<CustomPresetRecord> {
  const now = Date.now();
  const record: CustomPresetRecord = {
    id: input.id ?? uid('custom'),
    name: input.name,
    materialId: input.materialId,
    tuning: input.tuning,
    lighting: input.lighting,
    geometry: input.geometry,
    createdAt: now,
    updatedAt: now,
  };
  await dbPut('presets', record);
  return record;
}
