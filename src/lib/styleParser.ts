import { getMaterial, MATERIAL_MAP } from './materials';
import type { GeometryOptions, LightingSettings, MaterialTuning, MotionSettings } from './studioTypes';
import { clamp } from './utils';

/**
 * A strict, clamped description of how a look should change. Every field is
 * optional: the parser only includes what it actually recognised in the prompt.
 */
export interface StylePatch {
  materialId?: string;
  tuning?: Partial<MaterialTuning>;
  lighting?: Partial<LightingSettings>;
  geometry?: Partial<GeometryOptions>;
  motion?: Partial<Pick<MotionSettings, 'type' | 'duration'>>;
  /** Short, human-readable list of what was applied. */
  summary: string[];
  /** Names of the cues that matched, for the UI chips. */
  matched: string[];
}

export interface StyleSuggestion {
  label: string;
  prompt: string;
}

export const STYLE_SUGGESTIONS: StyleSuggestion[] = [
  { label: 'Wet pink chrome', prompt: 'wet pink chrome, violet rim light, deep bevel, slow spin' },
  { label: 'Quiet noir', prompt: 'quiet obsidian noir, cool dramatic light, subtle bevel, slow pendulum' },
  { label: 'Acid gummy', prompt: 'acid lime gummy, big bevel, deep puff, fast spin and bob' },
  { label: 'Frosted glass', prompt: 'frosted arctic glass, cool soft studio light, shallow depth, slow turntable' },
  { label: 'Warm terracotta', prompt: 'matte terracotta clay, warm afternoon key light, gentle bevel, slow bob' },
  { label: 'Holo foil', prompt: 'hologram foil, bright studio light, medium depth, spin and bob' },
];

interface MaterialRule {
  id: string;
  pattern: RegExp;
  label: string;
}

const MATERIAL_RULES: MaterialRule[] = [
  { id: 'bubblegum-chrome', pattern: /\b(bubblegum|bubble gum|pink chrome|candy chrome)\b/, label: 'bubblegum chrome' },
  { id: 'liquid-mercury', pattern: /\b(liquid mercury|mercury|silver chrome|molten)\b/, label: 'liquid mercury' },
  { id: 'brushed-gold', pattern: /\b(brushed gold|gold|golden metal|brass)\b/, label: 'brushed gold' },
  { id: 'obsidian', pattern: /\b(obsidian|noir|onyx|black glass|black chrome)\b/, label: 'obsidian' },
  { id: 'matte-clay', pattern: /\b(matte clay|matte|clay|ceramic|chalk)\b/, label: 'matte clay' },
  { id: 'acid-slime', pattern: /\b(acid|slime|toxic|neon green|radioactive)\b/, label: 'acid slime' },
  { id: 'hologram-foil', pattern: /\b(hologram|holographic|holo|foil|iridescent)\b/, label: 'hologram foil' },
  { id: 'optical-glass', pattern: /\b(optical glass|crystal|glass|transparent|translucent)\b/, label: 'optical glass' },
  { id: 'poolsuite-blue', pattern: /\b(poolsuite|poolside|swimming pool|pool blue|aqua)\b/, label: 'poolsuite blue' },
  { id: 'terracotta-clay', pattern: /\b(terracotta|terracotta clay|rust|earthenware|raw clay)\b/, label: 'terracotta clay' },
  { id: 'op1-aluminum', pattern: /\b(op-?1|alumin(i)?um|brushed steel|gunmetal)\b/, label: 'OP-1 aluminum' },
  { id: 'gummy-berry', pattern: /\b(gummy|jelly|candy|berry|gummy bear|candy resin)\b/, label: 'gummy berry' },
];

/** Material keywords that are also useful without an explicit noun ("chrome", "blue", "lime"). */
const FALLBACK_MATERIAL_RULES: Array<{ id: string; pattern: RegExp; label: string }> = [
  { id: 'bubblegum-chrome', pattern: /\bchrome\b/, label: 'chrome' },
  { id: 'poolsuite-blue', pattern: /\bblue\b/, label: 'poolside blue' },
  { id: 'acid-slime', pattern: /\b(lime|acidic)\b/, label: 'acid lime' },
  { id: 'gummy-berry', pattern: /\b(strawberry|raspberry)\b/, label: 'gummy berry' },
  { id: 'matte-clay', pattern: /\b(dry|unglazed)\b/, label: 'matte clay' },
];

function clampNumber(value: unknown, min: number, max: number, fallback?: number): number | undefined {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return clamp(numeric, min, max);
}

const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

function readMeasure(prompt: string, keys: string): number | undefined {
  const pattern = new RegExp(`\\b(?:${keys})\\s*(?:of|to|at|=|:)?\\s*(\\d+(?:\\.\\d+)?)`, 'i');
  const match = pattern.exec(prompt);
  if (!match) return undefined;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : undefined;
}

function readDuration(prompt: string): number | undefined {
  const match = /\b(\d+(?:\.\d+)?)\s*(?:s|sec|secs|second|seconds)\b/i.exec(prompt);
  if (match) {
    const value = Number(match[1]);
    if (Number.isFinite(value)) return clamp(value, 2, 10);
  }
  const wordMatch = /\b(one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:s|sec|secs|second|seconds)\b/i.exec(prompt);
  if (wordMatch) return clamp(NUMBER_WORDS[wordMatch[1].toLowerCase()] ?? 6, 2, 10);
  return undefined;
}

function has(prompt: string, pattern: RegExp): boolean {
  return pattern.test(prompt);
}

/**
 * Deterministic, offline parser: plain English in, a strict StylePatch out.
 * No network, no randomness — the same sentence always produces the same patch.
 */
export function parseStyle(input: string): StylePatch {
  const source = input.trim();
  const prompt = source.toLowerCase();
  const patch: StylePatch = { summary: [], matched: [] };
  const push = (label: string) => {
    if (!patch.matched.includes(label)) patch.matched.push(label);
  };

  // 1. Material / finish.
  let materialRule = MATERIAL_RULES.find((rule) => rule.pattern.test(prompt));
  if (!materialRule) materialRule = FALLBACK_MATERIAL_RULES.find((rule) => rule.pattern.test(prompt));
  // Frosted glass: the texture modifier suggests glass when nothing else matched.
  if (!materialRule && has(prompt, /\b(frosted|frost)\b/)) {
    materialRule = MATERIAL_RULES.find((rule) => rule.id === 'optical-glass');
  }
  if (materialRule) {
    patch.materialId = materialRule.id;
    push(`material: ${materialRule.id}`);
  }

  // 2. Surface tuning.
  const tuning: Partial<MaterialTuning> = {};
  if (has(prompt, /\b(wet|glossy|gloss|shiny|mirror|polished|lacquered|slick)\b/)) {
    tuning.roughness = 0.05;
    tuning.clearcoat = 0.95;
    push('finish: wet / glossy');
  }
  if (has(prompt, /\b(matte|dry|chalky|soft[- ]touch|non[- ]?reflective|foggy)\b/)) {
    tuning.roughness = 0.74;
    tuning.clearcoat = 0.08;
    tuning.metalness = patch.materialId === 'brushed-gold' || patch.materialId === 'liquid-mercury' ? 0.55 : 0.15;
    push('finish: matte');
  }
  if (has(prompt, /\b(frosted|frost)\b/)) {
    tuning.roughness = 0.58;
    tuning.clearcoat = 0.3;
    push('finish: frosted');
  }
  if (has(prompt, /\b(metallic|metal|mirror[- ]like)\b/) && !has(prompt, /\bmatte\b/)) {
    tuning.metalness = 1;
    push('finish: metallic');
  }
  if (has(prompt, /\b(soft touch|velvet|suede)\b/) && tuning.roughness === undefined) {
    tuning.roughness = 0.62;
    tuning.clearcoat = 0.1;
    push('finish: soft touch');
  }
  if (Object.keys(tuning).length > 0) patch.tuning = tuning;

  // 3. Lighting.
  const lighting: Partial<LightingSettings> = {};
  if (has(prompt, /\b(warm|golden|sunset|sunlit|afternoon|cozy|candle|amber)\b/)) {
    lighting.temp = 'warm';
    push('light: warm lamps');
  } else if (has(prompt, /\b(cool|cold|icy|arctic|moonlit|moonlight|blue hour|winter)\b/)) {
    lighting.temp = 'cool';
    push('light: cool lamps');
  } else if (has(prompt, /\b(neutral light|neutral lamps|daylight|white light)\b/)) {
    lighting.temp = 'neutral';
    push('light: neutral lamps');
  }

  if (has(prompt, /\b(rim[- ]?light|rim light|rim|backlit|backlight|halo)\b/)) {
    lighting.rim = 1.85;
    push('light: strong rim');
  }
  if (has(prompt, /\b(soft|gentle|diffuse[d]?|even light|softbox)\b/)) {
    lighting.key = 1.1;
    lighting.fill = 1.3;
    lighting.rim = 0.9;
    push('light: soft fill');
  }
  if (has(prompt, /\b(dramatic|moody|low[- ]key|dark|noir|theatrical|cinematic)\b/)) {
    lighting.key = 0.95;
    lighting.fill = 0.35;
    lighting.rim = 1.85;
    push('light: dramatic');
  }
  if (has(prompt, /\b(bright|high[- ]key|studio|clean|product shot|airy)\b/)) {
    lighting.key = 1.75;
    lighting.fill = 1.1;
    lighting.rim = 1.0;
    push('light: bright studio');
  }
  if (has(prompt, /\b(agx|filmic|cinema tone|cine)\b/)) {
    lighting.tone = 'agx';
    push('tone: AgX');
  } else if (has(prompt, /\bneutral tone|neutral color|neutral colour|flat tone\b/)) {
    lighting.tone = 'neutral';
    push('tone: Neutral');
  }
  if (Object.keys(lighting).length > 0) patch.lighting = lighting;

  // 4. Geometry.
  const geometry: Partial<GeometryOptions> = {};
  const depthValue = readMeasure(prompt, 'depth|deep|thick|extrude|extrusion');
  if (depthValue !== undefined) {
    geometry.depth = clamp(depthValue, 4, 140);
    push(`depth: ${Math.round(geometry.depth)}`);
  }
  const bevelValue = readMeasure(prompt, 'bevel|chamfer');
  if (bevelValue !== undefined) {
    geometry.bevel = clamp(bevelValue, 0, 28);
    push(`bevel: ${geometry.bevel}`);
  }
  const puffValue = readMeasure(prompt, 'puff|inflate|inflation|balloon');
  if (puffValue !== undefined) {
    geometry.puff = clamp(puffValue, 0, 24);
    push(`puff: ${geometry.puff}`);
  }
  if (has(prompt, /\b(deep|thick|chunky|bold|chonky|hefty|fat)\b/) && geometry.depth === undefined) {
    geometry.depth = 78;
    push('geometry: deep');
  }
  if (has(prompt, /\b(shallow|thin|slim|subtle|wafer)\b/)) {
    geometry.depth = geometry.depth === undefined ? 22 : Math.min(geometry.depth, 26);
    if (geometry.bevel === undefined && has(prompt, /\bbevel\b/)) geometry.bevel = 4;
    push('geometry: shallow');
  }
  if (has(prompt, /\b(big bevel|large bevel|chunky bevel|soft edges|rounded edges)\b/)) {
    geometry.bevel = geometry.bevel === undefined ? 15 : Math.max(geometry.bevel, 13);
    push('geometry: large bevel');
  }
  if (has(prompt, /\b(no bevel|sharp edges|crisp edges|hard edges)\b/)) {
    geometry.bevel = 1;
    push('geometry: sharp edges');
  }
  if (has(prompt, /\b(puffy|puffed|inflated|inflate|balloon|pillowy|bloated)\b/) && geometry.puff === undefined) {
    geometry.puff = 11;
    push('geometry: inflated');
  }
  if (has(prompt, /\b(smooth curves?|high detail|dense curves?)\b/)) {
    geometry.curveSegments = 20;
    push('curves: detailed');
  }
  if (Object.keys(geometry).length > 0) patch.geometry = geometry;

  // 5. Motion.
  const motion: Partial<Pick<MotionSettings, 'type' | 'duration'>> = {};
  const motionOrder: Array<{ type: MotionSettings['type']; pattern: RegExp; label: string }> = [
    { type: 'spinBob', pattern: /\b(spin and bob|spin \+ bob|tumble|tumbling|orbit and bounce)\b/, label: 'spin + bob' },
    { type: 'pendulum', pattern: /\b(pendulum|swing|swinging|rock|rocking|tilt)\b/, label: 'pendulum' },
    { type: 'bob', pattern: /\b(bob|bobbing|bounce|bouncing|float|floating|hover|hovering)\b/, label: 'bob' },
    { type: 'spin', pattern: /\b(spin|spinning|rotate|rotating|turntable|whirl|turn)\b/, label: 'spin' },
    { type: 'none', pattern: /\b(no motion|no movement|still|static|frozen|freeze|stop moving|stationary)\b/, label: 'still' },
  ];
  const motionRule = motionOrder.find((rule) => rule.pattern.test(prompt));
  if (motionRule) {
    motion.type = motionRule.type;
    push(`motion: ${motionRule.label}`);
  }
  const duration = readDuration(prompt);
  if (duration !== undefined) {
    motion.duration = Math.round(duration * 4) / 4;
    push(`loop: ${motion.duration}s`);
  } else if (motionRule && motionRule.type !== 'none') {
    if (has(prompt, /\bslow\b|\bslowly\b|\blazy\b/)) {
      motion.duration = 9;
      push('loop: slow 9s');
    } else if (has(prompt, /\bfast\b|\bquick\b|\brapid\b|\bsnappy\b/)) {
      motion.duration = 3;
      push('loop: fast 3s');
    }
  }
  if (Object.keys(motion).length > 0) patch.motion = motion;

  // A lone adjective such as "warm" still deserves a sensible look.
  if (!patch.materialId && patch.matched.length > 0 && !has(prompt, /\b(light|lights|motion|spin|bob|depth|bevel|puff|loop|tone)\b/)) {
    patch.materialId = 'bubblegum-chrome';
    push('material: bubblegum-chrome');
  }

  return patch;
}

/** Validates and clamps an untrusted patch (for example, one suggested by built-in AI). */
export function coerceStylePatch(raw: unknown): StylePatch | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const patch: StylePatch = { summary: [], matched: [] };

  if (typeof value.materialId === 'string' && MATERIAL_MAP[value.materialId]) {
    patch.materialId = value.materialId;
    patch.matched.push(`material: ${value.materialId}`);
  }
  if (value.tuning && typeof value.tuning === 'object') {
    const source = value.tuning as Record<string, unknown>;
    const tuning: Partial<MaterialTuning> = {};
    const roughness = clampNumber(source.roughness, 0, 1);
    const metalness = clampNumber(source.metalness, 0, 1);
    const clearcoat = clampNumber(source.clearcoat, 0, 1);
    const iridescence = clampNumber(source.iridescence, 0, 1);
    if (roughness !== undefined) tuning.roughness = roughness;
    if (metalness !== undefined) tuning.metalness = metalness;
    if (clearcoat !== undefined) tuning.clearcoat = clearcoat;
    if (iridescence !== undefined) tuning.iridescence = iridescence;
    if (Object.keys(tuning).length > 0) patch.tuning = tuning;
  }
  if (value.lighting && typeof value.lighting === 'object') {
    const source = value.lighting as Record<string, unknown>;
    const lighting: Partial<LightingSettings> = {};
    const key = clampNumber(source.key, 0, 2);
    const fill = clampNumber(source.fill, 0, 2);
    const rim = clampNumber(source.rim, 0, 2);
    if (key !== undefined) lighting.key = key;
    if (fill !== undefined) lighting.fill = fill;
    if (rim !== undefined) lighting.rim = rim;
    if (source.temp === 'warm' || source.temp === 'cool' || source.temp === 'neutral') lighting.temp = source.temp;
    if (source.tone === 'agx' || source.tone === 'neutral') lighting.tone = source.tone;
    if (Object.keys(lighting).length > 0) patch.lighting = lighting;
  }
  if (value.geometry && typeof value.geometry === 'object') {
    const source = value.geometry as Record<string, unknown>;
    const geometry: Partial<GeometryOptions> = {};
    const depth = clampNumber(source.depth, 4, 140);
    const bevel = clampNumber(source.bevel, 0, 28);
    const puff = clampNumber(source.puff, 0, 24);
    const curveSegments = clampNumber(source.curveSegments, 4, 32);
    if (depth !== undefined) geometry.depth = depth;
    if (bevel !== undefined) geometry.bevel = bevel;
    if (puff !== undefined) geometry.puff = puff;
    if (curveSegments !== undefined) geometry.curveSegments = Math.round(curveSegments);
    if (Object.keys(geometry).length > 0) patch.geometry = geometry;
  }
  if (value.motion && typeof value.motion === 'object') {
    const source = value.motion as Record<string, unknown>;
    const motion: Partial<Pick<MotionSettings, 'type' | 'duration'>> = {};
    if (source.type === 'none' || source.type === 'spin' || source.type === 'bob' || source.type === 'pendulum' || source.type === 'spinBob') {
      motion.type = source.type;
    }
    const duration = clampNumber(source.duration, 2, 10);
    if (duration !== undefined) motion.duration = Math.round(duration * 4) / 4;
    if (Object.keys(motion).length > 0) patch.motion = motion;
  }

  if (Object.keys(patch).filter((key) => key !== 'summary' && key !== 'matched').length === 0) return null;
  patch.summary = patch.matched.slice();
  return patch;
}

interface BuiltInAI {
  availability?: () => Promise<string>;
  create?: (options?: { systemPrompt?: string }) => Promise<{
    prompt: (input: string) => Promise<string>;
  }>;
}

function getBuiltInAI(): BuiltInAI | null {
  if (typeof window === 'undefined') return null;
  const candidate = (window as unknown as { LanguageModel?: BuiltInAI }).LanguageModel;
  return candidate && typeof candidate.create === 'function' ? candidate : null;
}

export function hasBuiltInAI(): boolean {
  return getBuiltInAI() !== null;
}

const AI_SYSTEM_PROMPT =
  'You convert a short visual style request into JSON for a 3D logo renderer. Reply with JSON only: ' +
  '{"materialId"?: string, "tuning"?: {roughness?, metalness?, clearcoat?, iridescence?}, ' +
  '"lighting"?: {key?, fill?, rim?, temp?: "warm"|"cool"|"neutral", tone?: "agx"|"neutral"}, ' +
  '"geometry"?: {depth?, bevel?, puff?, curveSegments?}, "motion"?: {type?: "none"|"spin"|"bob"|"pendulum"|"spinBob", duration?}}. ' +
  `Valid materialIds: ${Object.keys(MATERIAL_MAP).join(', ')}. Ranges: tuning 0-1, lights 0-2, depth 4-140, bevel 0-28, puff 0-24, curveSegments 4-32, duration 2-10.`;

/**
 * Tries Chrome's built-in LanguageModel when it is available, then always
 * falls back to the deterministic parser. Never throws.
 */
export async function parseStyleSmart(input: string): Promise<{ patch: StylePatch; engine: 'built-in-ai' | 'deterministic' }> {
  const fallback = parseStyle(input);
  const ai = getBuiltInAI();
  if (!ai) return { patch: fallback, engine: 'deterministic' };
  try {
    if (ai.availability) {
      const state = await ai.availability();
      if (state === 'unavailable' || state === 'downloadable' || state === 'downloading') {
        return { patch: fallback, engine: 'deterministic' };
      }
    }
    const session = await ai.create!({ systemPrompt: AI_SYSTEM_PROMPT });
    const reply = await session.prompt(input);
    const start = reply.indexOf('{');
    const end = reply.lastIndexOf('}');
    if (start < 0 || end <= start) return { patch: fallback, engine: 'deterministic' };
    const coerced = coerceStylePatch(JSON.parse(reply.slice(start, end + 1)));
    if (!coerced || coerced.matched.length === 0) return { patch: fallback, engine: 'deterministic' };
    // Merge in any cues the small model missed, keeping its values where given.
    const merged: StylePatch = {
      materialId: coerced.materialId ?? fallback.materialId,
      tuning: { ...fallback.tuning, ...coerced.tuning },
      lighting: { ...fallback.lighting, ...coerced.lighting },
      geometry: { ...fallback.geometry, ...coerced.geometry },
      motion: { ...fallback.motion, ...coerced.motion },
      matched: Array.from(new Set([...coerced.matched, ...fallback.matched])),
      summary: [],
    };
    if (!merged.tuning || Object.keys(merged.tuning).length === 0) delete merged.tuning;
    if (!merged.lighting || Object.keys(merged.lighting).length === 0) delete merged.lighting;
    if (!merged.geometry || Object.keys(merged.geometry).length === 0) delete merged.geometry;
    if (!merged.motion || Object.keys(merged.motion).length === 0) delete merged.motion;
    merged.summary = merged.matched.slice();
    return { patch: merged, engine: 'built-in-ai' };
  } catch {
    return { patch: fallback, engine: 'deterministic' };
  }
}

/** Applies a patch onto a base look, returning a complete look. Used by tests and previews. */
export function applyPatchToLook(
  base: { materialId: string; tuning: MaterialTuning; lighting: LightingSettings; geometry: GeometryOptions },
  patch: StylePatch,
) {
  const material = getMaterial(patch.materialId ?? base.materialId);
  const baseTuning = patch.materialId
    ? {
        roughness: material.roughness,
        metalness: material.metalness,
        clearcoat: material.clearcoat,
        iridescence: material.iridescence,
      }
    : base.tuning;
  return {
    materialId: material.id,
    tuning: { ...baseTuning, ...patch.tuning },
    lighting: { ...base.lighting, ...patch.lighting },
    geometry: { ...base.geometry, ...patch.geometry },
  };
}
