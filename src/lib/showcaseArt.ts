import type { ShowcaseItem } from './showcase';
import { BOLT_SVG, PEAHEN_SVG, RING_SVG, STARBURST_SVG, textToPixelSvg } from './sampleSvgs';

/**
 * Maps a showcase entry's poster art to a real sample SVG so detail pages and
 * "Remix in Studio" can render the actual 3D scene locally.
 */
export function showcaseSvg(item: ShowcaseItem): { svg: string; name: string } {
  switch (item.art.kind) {
    case 'word': {
      const letters = item.art.label.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase() || 'N';
      return { svg: textToPixelSvg(letters), name: `${item.slug}-wordmark.svg` };
    }
    case 'burst':
      return { svg: STARBURST_SVG, name: 'starburst.svg' };
    case 'ring':
      return { svg: RING_SVG, name: 'ring.svg' };
    case 'peahen':
      return { svg: PEAHEN_SVG, name: 'nihcas-peahen.svg' };
    case 'bolt':
      return { svg: BOLT_SVG, name: 'bolt.svg' };
  }
}
