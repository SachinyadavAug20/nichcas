import { optimize } from 'svgo/browser';

export interface SvgWarning {
  id: 'stroke-only' | 'open-paths' | 'live-text' | 'heavy-nodes' | 'missing-viewbox' | 'no-fill' | 'external-content';
  severity: 'info' | 'warn' | 'error';
  title: string;
  detail: string;
}

export interface SvgDiagnostics {
  ok: boolean;
  error?: string;
  originalSize: number;
  cleanedSize: number;
  renderableShapes: number;
  filledShapes: number;
  strokeOnlyShapes: number;
  openSubpaths: number;
  closedSubpaths: number;
  nodeCount: number;
  hasText: boolean;
  hasImage: boolean;
  viewBox: string | null;
  warnings: SvgWarning[];
}

export interface SanitizedSvg {
  svg: string;
  diagnostics: SvgDiagnostics;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const SHAPE_SELECTOR = 'path, rect, circle, ellipse, line, polyline, polygon';
const DROP_SELECTOR = 'script, foreignObject, iframe, object, embed, image, use, style, animate, animateMotion, animateTransform, set, audio, video, canvas';
const STYLE_PROPS = [
  'fill',
  'fill-rule',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-opacity',
  'opacity',
];

function isNonePaint(value: string | null | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return normalized === 'none' || normalized === 'transparent';
}

function isGradientPaint(value: string | null | undefined): boolean {
  return Boolean(value && value.trim().toLowerCase().startsWith('url('));
}

function countNodes(d: string): number {
  return (d.match(/[a-df-zA-DF-Z]/g) ?? []).length;
}

function analyzePathD(d: string): { open: number; closed: number } {
  const moves = (d.match(/[Mm]/g) ?? []).length;
  const closes = (d.match(/[Zz]/g) ?? []).length;
  return { open: Math.max(0, moves - closes), closed: Math.min(moves, closes) };
}

function makeDiagnostics(partial: Partial<SvgDiagnostics>): SvgDiagnostics {
  return {
    ok: false,
    originalSize: 0,
    cleanedSize: 0,
    renderableShapes: 0,
    filledShapes: 0,
    strokeOnlyShapes: 0,
    openSubpaths: 0,
    closedSubpaths: 0,
    nodeCount: 0,
    hasText: false,
    hasImage: false,
    viewBox: null,
    warnings: [],
    ...partial,
  };
}

function inlineStyleToAttrs(element: Element): void {
  const style = element.getAttribute('style');
  if (!style) return;
  const declarations = style.split(';');
  for (const declaration of declarations) {
    const [rawName, ...rest] = declaration.split(':');
    if (!rawName || rest.length === 0) continue;
    const name = rawName.trim().toLowerCase();
    const value = rest.join(':').replace(/!important/gi, '').trim();
    if (!STYLE_PROPS.includes(name) || !value) continue;
    if (!element.hasAttribute(name)) element.setAttribute(name, value);
  }
  element.removeAttribute('style');
}

/**
 * Runs SVGO (browser build) over an already-sanitized SVG string. Keeps the
 * viewBox so SVGLoader can map coordinates, and falls back to the sanitized
 * markup if optimization ever fails or grows the file.
 */
export function optimizeSvg(sanitized: string): string {
  try {
    const result = optimize(sanitized, {
      multipass: true,
      plugins: [
        {
          name: 'preset-default',
          params: {
            overrides: {
              removeViewBox: false,
              cleanupIds: false,
            },
          },
        },
        'removeDimensions',
      ],
    });
    if (result.data && result.data.length > 0 && result.data.length <= sanitized.length) {
      return result.data;
    }
  } catch {
    // Fall through to the sanitized SVG.
  }
  return sanitized;
}

/**
 * Parses, sanitizes, and diagnoses an SVG before it reaches the WebGL stage.
 * Nothing here touches the network: DOM parsing + SVGO run entirely in the browser.
 */
export function inspectSvg(input: string): SanitizedSvg {
  const originalSize = new Blob([input]).size;
  const trimmed = input.trim();
  const fail = (error: string): SanitizedSvg => ({
    svg: '',
    diagnostics: makeDiagnostics({ ok: false, error, originalSize, cleanedSize: 0 }),
  });

  if (!trimmed) return fail('That file is empty. Pick an SVG with at least one filled shape.');
  if (trimmed.length > 3_500_000) return fail('That SVG is larger than 3.5 MB. Run it through SVGO first, then try again.');

  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(trimmed, 'image/svg+xml');
  } catch {
    return fail('This file could not be parsed as XML. Re-export it as a plain SVG.');
  }
  const parserError = doc.querySelector('parsererror');
  if (parserError) return fail('This file is not valid SVG XML. Re-export it from your design tool.');
  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== 'svg') return fail('This file is not an SVG. Try an .svg exported from Figma, Illustrator, or Inkscape.');

  const warnings: SvgWarning[] = [];
  let removedUnsafe = 0;

  // Strip anything executable, animated, or fetched from outside the file.
  doc.querySelectorAll(DROP_SELECTOR).forEach((element) => {
    const tag = element.tagName.toLowerCase();
    if (tag === 'image') warnings.push({ id: 'external-content', severity: 'warn', title: 'Embedded raster ignored', detail: 'Raster images are removed. Extrude paths and shapes instead.' });
    removedUnsafe += 1;
    element.remove();
  });

  const allElements = [root, ...Array.from(root.querySelectorAll('*'))];
  for (const element of allElements) {
    if (element.tagName.toLowerCase() === 'svg' && element !== root) {
      // Nested <svg> elements are kept but their x/y offsets are baked in by SVGLoader.
    }
    for (const attr of Array.from(element.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) {
        element.removeAttribute(attr.name);
        removedUnsafe += 1;
        continue;
      }
      if (name === 'href' || name === 'xlink:href') {
        element.removeAttribute(attr.name);
        removedUnsafe += 1;
        continue;
      }
      if (name === 'filter' || name === 'clip-path' || name === 'mask') {
        element.removeAttribute(attr.name);
        removedUnsafe += 1;
      }
    }
    inlineStyleToAttrs(element);
  }

  // Ensure the document carries the SVG namespace so serialization stays valid.
  if (root.namespaceURI !== SVG_NS) return fail('This XML document is not in the SVG namespace.');

  // Make sure we have a usable coordinate system.
  let viewBox = root.getAttribute('viewBox');
  const widthAttr = parseFloat(root.getAttribute('width') ?? '');
  const heightAttr = parseFloat(root.getAttribute('height') ?? '');
  if (!viewBox) {
    if (Number.isFinite(widthAttr) && Number.isFinite(heightAttr) && widthAttr > 0 && heightAttr > 0) {
      viewBox = `0 0 ${widthAttr} ${heightAttr}`;
      root.setAttribute('viewBox', viewBox);
    }
  }
  root.removeAttribute('width');
  root.removeAttribute('height');
  if (viewBox && !root.getAttribute('preserveAspectRatio')) root.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  let filledShapes = 0;
  let strokeOnlyShapes = 0;
  let openSubpaths = 0;
  let closedSubpaths = 0;
  let nodeCount = 0;
  let hasText = false;
  let hasImage = false;

  const walk = (element: Element, inheritedFill: string, inheritedStroke: string): void => {
    const tag = element.tagName.toLowerCase();
    if (tag === 'text' || tag === 'tspan' || tag === 'textPath') hasText = true;
    if (tag === 'image') hasImage = true;

    const ownFill = element.getAttribute('fill');
    const ownStroke = element.getAttribute('stroke');
    let fill = ownFill ?? inheritedFill;
    const stroke = ownStroke ?? inheritedStroke;

    if (isGradientPaint(fill)) fill = '#000';
    if (fill) element.setAttribute('fill', fill);
    if (isGradientPaint(stroke)) element.setAttribute('stroke', 'none');

    if (element.matches(SHAPE_SELECTOR)) {
      const hasFill = !isNonePaint(fill);
      const hasStroke = !isNonePaint(stroke);

      if (tag === 'path') {
        const d = element.getAttribute('d') ?? '';
        nodeCount += countNodes(d);
        const subpaths = analyzePathD(d);
        openSubpaths += subpaths.open;
        closedSubpaths += subpaths.closed;
      } else {
        nodeCount += tag === 'rect' || tag === 'circle' || tag === 'ellipse' ? 4 : Math.max(2, (element.getAttribute('points') ?? '').split(/[\s,]+/).length / 2);
        if (tag === 'line' || tag === 'polyline') openSubpaths += 1;
        else closedSubpaths += 1;
      }

      if (hasFill) filledShapes += 1;
      else if (hasStroke) strokeOnlyShapes += 1;
    }

    Array.from(element.children).forEach((child) => walk(child, fill, stroke));
  };
  walk(root, root.getAttribute('fill') ?? '#000', root.getAttribute('stroke') ?? 'none');

  const renderableShapes = filledShapes + strokeOnlyShapes;

  if (strokeOnlyShapes > 0 && filledShapes === 0) {
    warnings.push({
      id: 'stroke-only',
      severity: 'warn',
      title: 'Stroke-only artwork detected',
      detail: `${strokeOnlyShapes} ${strokeOnlyShapes === 1 ? 'shape uses' : 'shapes use'} strokes without fills. NIHCAS will outline strokes into closed ribbons so they can be extruded.`,
    });
  } else if (strokeOnlyShapes > 0) {
    warnings.push({
      id: 'stroke-only',
      severity: 'info',
      title: 'A few strokes will be outlined',
      detail: `${strokeOnlyShapes} stroked ${strokeOnlyShapes === 1 ? 'shape has' : 'shapes have'} no fill. They will be converted to ribbons.`,
    });
  }

  if (openSubpaths > 0) {
    warnings.push({
      id: 'open-paths',
      severity: 'warn',
      title: `${openSubpaths} open ${openSubpaths === 1 ? 'path' : 'paths'} found`,
      detail: 'Open paths are filled as if closed. If a shape looks inside-out, close it in your vector editor or flip its winding order.',
    });
  }
  if (hasText) {
    warnings.push({
      id: 'live-text',
      severity: 'warn',
      title: 'Live text cannot be extruded',
      detail: 'Convert text to outlines in your design tool before exporting the SVG. Pixel-letter presets in the starter kit already come as paths.',
    });
  }
  if (nodeCount > 1400) {
    warnings.push({
      id: 'heavy-nodes',
      severity: 'warn',
      title: 'Heavy vector — simplify before extruding',
      detail: `About ${nodeCount.toLocaleString()} curve commands detected. Turn on “Simplify curves” to lower the curve detail and keep the viewport at 60fps.`,
    });
  }
  if (!viewBox) {
    warnings.push({
      id: 'missing-viewbox',
      severity: 'warn',
      title: 'Missing viewBox',
      detail: 'Add a viewBox to your SVG so NIHCAS knows where the artwork starts and ends.',
    });
  }
  if (renderableShapes === 0) {
    warnings.push({
      id: 'no-fill',
      severity: 'error',
      title: 'No vector shapes to extrude',
      detail: 'The file has no filled or stroked paths. Convert text and strokes to paths, then try again.',
    });
  }

  const sanitized = new XMLSerializer().serializeToString(root);
  const cleaned = optimizeSvg(sanitized);
  return {
    svg: cleaned,
    diagnostics: makeDiagnostics({
      ok: renderableShapes > 0,
      error: renderableShapes === 0 ? 'No filled vector shapes were found in this SVG. Convert strokes and text to outlines, then try again.' : undefined,
      originalSize,
      cleanedSize: new Blob([cleaned]).size,
      renderableShapes,
      filledShapes,
      strokeOnlyShapes,
      openSubpaths,
      closedSubpaths,
      nodeCount,
      hasText,
      hasImage,
      viewBox,
      warnings,
    }),
  };
}

/**
 * Closes every open subpath on filled <path> elements by appending Z. Used by
 * the studio's "Close open contours" repair so fills and holes resolve cleanly.
 * Works on the already-sanitized SVG produced by inspectSvg().
 */
export function closeOpenContours(svg: string): string {
  if (!svg || typeof DOMParser === 'undefined') return svg;
  try {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    if (doc.querySelector('parsererror')) return svg;
    let changed = false;
    doc.querySelectorAll('path').forEach((path) => {
      const fill = (path.getAttribute('fill') ?? '').trim().toLowerCase();
      if (fill === 'none' || fill === 'transparent') return;
      const d = path.getAttribute('d');
      if (!d) return;
      const parts = d.split(/(?=[Mm])/);
      let touched = false;
      const repaired = parts
        .map((part) => {
          const segment = part.trim().replace(/[Zz]\s*$/, '').trim();
          if (!segment) return part;
          if (/[Zz]/.test(part)) return part;
          // Only close subpaths that actually draw something.
          if (!/[LlHhVvCcSsQqTtAa]/.test(segment)) return part;
          touched = true;
          return `${segment} Z`;
        })
        .join(' ');
      if (touched) {
        path.setAttribute('d', repaired);
        changed = true;
      }
    });
    return changed ? new XMLSerializer().serializeToString(doc.documentElement) : svg;
  } catch {
    return svg;
  }
}

/** Small helper used by the SVG Guide and dropzone previews. */
export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read that file. Try again or paste the SVG markup.'));
    reader.readAsText(file);
  });
}
