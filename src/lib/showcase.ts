export type ShowcaseTag = 'CHROME' | 'GLASS' | 'CLAY' | 'ACID' | 'REELS';

export interface ShowcaseCreator {
  handle: string;
  name: string;
  bio: string;
  location: string;
  links: { label: string; href: string }[];
}

export interface ShowcaseItem {
  slug: string;
  title: string;
  creator: ShowcaseCreator;
  tagline: string;
  description: string;
  tags: ShowcaseTag[];
  presetId: string;
  likes: number;
  remixes: number;
  art: {
    kind: 'word' | 'burst' | 'ring' | 'peahen' | 'bolt';
    label: string;
    sub: string;
    theme: number;
  };
  featured?: boolean;
}

export const SHOWCASE_TAGS: Array<'ALL' | ShowcaseTag> = ['ALL', 'CHROME', 'GLASS', 'CLAY', 'ACID', 'REELS'];

const CREATORS: Record<string, ShowcaseCreator> = {
  'mira.designs': {
    handle: 'mira.designs',
    name: 'Mira Okafor',
    bio: 'Brand designer turning quiet logos into loud little objects. Currently obsessed with chrome that feels like candy.',
    location: 'Lagos → London',
    links: [
      { label: 'X / @miradesigns', href: 'https://x.com/' },
      { label: 'mira.designs', href: 'https://example.com/' },
    ],
  },
  studio_kito: {
    handle: 'studio_kito',
    name: 'Kito Studio',
    bio: 'Two-person motion and identity studio. We make things wobble on purpose.',
    location: 'Rotterdam',
    links: [{ label: 'X / @studio_kito', href: 'https://x.com/' }],
  },
  'lume.lab': {
    handle: 'lume.lab',
    name: 'Lume Lab',
    bio: 'Lighting studies, glass experiments, and the occasional impossible lens flare.',
    location: 'Copenhagen',
    links: [{ label: 'X / @lumelab', href: 'https://x.com/' }],
  },
  'fernando.cut': {
    handle: 'fernando.cut',
    name: 'Fernando Cut',
    bio: 'Clay, paper, and type. Senior designer by day, ceramics-adjacent 3D tinkerer by night.',
    location: 'São Paulo',
    links: [{ label: 'X / @fernandocut', href: 'https://x.com/' }],
  },
  'sol.morning': {
    handle: 'sol.morning',
    name: 'Sol Morning',
    bio: 'Pool-blue palettes, sunrise gradients, and an unreasonable love of the word “leisure”.',
    location: 'Lisbon',
    links: [{ label: 'X / @solmorning', href: 'https://x.com/' }],
  },
  thebrandsmith: {
    handle: 'thebrandsmith',
    name: 'The Brand Smith',
    bio: 'Identity systems with a little metal in them. Gold is a neutral.',
    location: 'Melbourne',
    links: [{ label: 'X / @thebrandsmith', href: 'https://x.com/' }],
  },
  'tobias.types': {
    handle: 'tobias.types',
    name: 'Tobias Types',
    bio: 'Type designer. If it has a counter, I have opinions about it.',
    location: 'Berlin',
    links: [{ label: 'X / @tobiastypes', href: 'https://x.com/' }],
  },
  'lottie.motion': {
    handle: 'lottie.motion',
    name: 'Lottie Motion',
    bio: 'Loops for launches. Six seconds is plenty if the easing is right.',
    location: 'Toronto',
    links: [{ label: 'X / @lottiemotion', href: 'https://x.com/' }],
  },
  'noor.studio': {
    handle: 'noor.studio',
    name: 'Noor Studio',
    bio: 'Architecture-trained designer making small, precise digital objects.',
    location: 'Amman',
    links: [{ label: 'X / @noorstudio', href: 'https://x.com/' }],
  },
  'clay.press': {
    handle: 'clay.press',
    name: 'Clay Press',
    bio: 'Risograph brains in a browser world. Warm colors only.',
    location: 'Mexico City',
    links: [{ label: 'X / @claypress', href: 'https://x.com/' }],
  },
  'nightshift.3d': {
    handle: 'nightshift.3d',
    name: 'Nightshift 3D',
    bio: 'Dark chrome, late launches, zero daylight. We only render after 11pm.',
    location: 'Seoul',
    links: [{ label: 'X / @nightshift3d', href: 'https://x.com/' }],
  },
};

export const SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    slug: 'peahen-but-make-it-chrome',
    title: 'Peahen, But Make It Chrome',
    creator: CREATORS['mira.designs'],
    tagline: 'A mascot gets the candy-metal treatment.',
    description:
      'Started as a flat 32-node silhouette and ended up looking like a hood ornament for a very friendly spaceship. The bubblegum clearcoat does most of the heavy lifting; a cool rim light keeps the tail feathers from disappearing into the stage.',
    tags: ['CHROME', 'REELS'],
    presetId: 'bubblegum-chrome',
    likes: 1284,
    remixes: 96,
    art: { kind: 'peahen', label: 'PEAHEN', sub: 'BUBBLEGUM CHROME', theme: 1 },
    featured: true,
  },
  {
    slug: 'acid-bloom',
    title: 'Acid Bloom',
    creator: CREATORS['studio_kito'],
    tagline: 'A puffy starburst with a radioactive aftertaste.',
    description:
      'We pushed the inflate slider until the 12-point star started to look like something you could bite. Acid Slime plus a 13-unit bevel gives it that just-bloomed, wet-candy finish. The 5-second spin loop is the one from the reel.',
    tags: ['ACID', 'REELS'],
    presetId: 'acid-slime',
    likes: 842,
    remixes: 61,
    art: { kind: 'burst', label: 'BLOOM', sub: 'ACID SLIME', theme: 2 },
  },
  {
    slug: 'orbital-glass',
    title: 'Orbital Glass',
    creator: CREATORS['lume.lab'],
    tagline: 'One ring, 1.46 refractive index, no mercy.',
    description:
      'A study in what happens when a simple donut leaves 2D. Optical Glass is doing real transmission here, so the stage gradient bends through the front bevel. Try rotating it in 3D and watch the highlight slide around the inner wall.',
    tags: ['GLASS'],
    presetId: 'optical-glass',
    likes: 967,
    remixes: 74,
    art: { kind: 'ring', label: 'ORBIT', sub: 'OPTICAL GLASS', theme: 3 },
  },
  {
    slug: 'clay-club',
    title: 'Clay Club',
    creator: CREATORS['fernando.cut'],
    tagline: 'Soft edges, warm light, zero shine.',
    description:
      'Not every logo needs to look like a bumper. This one is for a ceramics school: Matte Clay at 0.86 roughness, a generous 12-unit bevel, and a warm key light that makes the bevels feel hand-pinched.',
    tags: ['CLAY'],
    presetId: 'matte-clay',
    likes: 611,
    remixes: 38,
    art: { kind: 'word', label: 'CLAY', sub: 'MATTE CLAY', theme: 4 },
  },
  {
    slug: 'poolside-forever',
    title: 'Poolside Forever',
    creator: CREATORS['sol.morning'],
    tagline: 'July, bottled as pool-blue chrome.',
    description:
      'The wordmark is built from five-pixel-wide bars and extruded deep enough to feel architectural. Poolsuite Blue with a warm rim reads like late sun bouncing off water. Best enjoyed with a cold drink and autoplay on.',
    tags: ['CHROME'],
    presetId: 'poolsuite-sunset',
    likes: 1102,
    remixes: 88,
    art: { kind: 'word', label: 'POOL', sub: 'POOLSUITE SUNSET', theme: 5 },
  },
  {
    slug: 'gold-standard',
    title: 'Gold Standard',
    creator: CREATORS['thebrandsmith'],
    tagline: 'For the logo that has a corner office.',
    description:
      'A three-letter monogram that needed to feel expensive without turning into a trophy. Brushed Gold, 0.28 roughness, warm key, and a deep 54-unit extrusion. The kind of mark that looks correct on a black business card and even better in motion.',
    tags: ['CHROME'],
    presetId: 'brushed-gold',
    likes: 735,
    remixes: 42,
    art: { kind: 'word', label: 'AUM', sub: 'BRUSHED GOLD', theme: 6 },
  },
  {
    slug: 'mercury-type',
    title: 'Mercury Type',
    creator: CREATORS['tobias.types'],
    tagline: 'Liquid metal with a type designer’s spacing.',
    description:
      'Four pixel letterforms, one chrome material, zero decoration. Liquid Mercury at 0.04 roughness picks up the whole softbox rig, so the wordmark reads differently at every angle. Turn off the spin and orbit it slowly.',
    tags: ['CHROME'],
    presetId: 'liquid-mercury',
    likes: 590,
    remixes: 33,
    art: { kind: 'word', label: 'TYPE', sub: 'LIQUID MERCURY', theme: 7 },
  },
  {
    slug: 'slime-time-loop',
    title: 'Slime Time Loop',
    creator: CREATORS['lottie.motion'],
    tagline: 'A four-second bounce that sold a launch.',
    description:
      'Built for a 1:1 social slot. A single bolt, Gummy Berry glass, pendulum motion at four seconds. The symmetric swing means the loop restarts without a visible seam — export it as MP4 and drop it straight into the timeline.',
    tags: ['ACID', 'REELS'],
    presetId: 'gummy-berry',
    likes: 1421,
    remixes: 112,
    art: { kind: 'bolt', label: 'ZAP', sub: 'GUMMY BERRY', theme: 8 },
    featured: true,
  },
  {
    slug: 'glasshouse',
    title: 'Glasshouse',
    creator: CREATORS['noor.studio'],
    tagline: 'A frosted aqua study in restraint.',
    description:
      'Sea Glass takes the sharp edges off optical glass: 0.28 roughness, a soft bevel, and a wide, calm fill light. It looks less like a render and more like something that washed up on a design studio’s shore.',
    tags: ['GLASS'],
    presetId: 'sea-glass',
    likes: 503,
    remixes: 27,
    art: { kind: 'burst', label: 'AQUA', sub: 'SEA GLASS', theme: 9 },
  },
  {
    slug: 'holo-foil-flyer',
    title: 'Holo Foil Flyer',
    creator: CREATORS['mira.designs'],
    tagline: 'A sticker that refuses to pick one color.',
    description:
      'Hologram Foil at full iridescence, cut into a 12-point burst and set to spin-bob. The brief was “trading card energy”. Every frame is deterministic, so the loop exports identically every time.',
    tags: ['CHROME', 'REELS'],
    presetId: 'hologram-foil',
    likes: 889,
    remixes: 70,
    art: { kind: 'burst', label: 'HOLO', sub: 'HOLOGRAM FOIL', theme: 10 },
  },
  {
    slug: 'terracotta-type',
    title: 'Terracotta Type',
    creator: CREATORS['clay.press'],
    tagline: 'Warm, dry, and printed on something you can touch.',
    description:
      'A wordmark for a small riso press, rendered like a sun-dried brick. Terracotta Clay keeps the surface matte while the bevel holds a crisp edge; the warm fill light makes the extrusion read like late afternoon.',
    tags: ['CLAY'],
    presetId: 'terracotta-clay',
    likes: 447,
    remixes: 21,
    art: { kind: 'word', label: 'RISO', sub: 'TERRACOTTA CLAY', theme: 11 },
  },
  {
    slug: 'midnight-obsidian',
    title: 'Midnight Obsidian',
    creator: CREATORS['nightshift.3d'],
    tagline: 'Black glass, violet rim, no daylight.',
    description:
      'A single letterform in Obsidian with a cool rim cranked to 1.8. It is the preset we reach for when a launch teaser needs to feel expensive and slightly ominous. Add the spin-bob loop and it becomes a title card.',
    tags: ['CHROME', 'REELS'],
    presetId: 'midnight-chrome',
    likes: 1008,
    remixes: 81,
    art: { kind: 'peahen', label: 'N', sub: 'MIDNIGHT CHROME', theme: 12 },
    featured: true,
  },
  {
    slug: 'summer-mix-cassette',
    title: 'Summer Mix 2027 Cassette',
    creator: CREATORS['lottie.motion'],
    tagline: 'Dual spools spinning inside a mint translucent shell.',
    description:
      'A mixtape made for the open road. Clear Frost shell with the J-card label printed front and center, dark magnetic ribbon, and two spools that actually spin. Exported as a 60fps spin loop straight from the cassette tool.',
    tags: ['REELS'],
    presetId: 'matte-clay',
    likes: 912,
    remixes: 54,
    art: { kind: 'burst', label: 'MIX 2027', sub: 'CLEAR FROST', theme: 13 },
  },
  {
    slug: 'peahen-snowglobe',
    title: 'Peahen Snowglobe',
    creator: CREATORS['lume.lab'],
    tagline: 'A peahen sealed in refractive glass with confetti.',
    description:
      'The NIHCAS peahen floats inside a glossy glass sphere on a lilac mist base. Click SHAKE! and the holographic confetti bursts and swirls deterministically before settling back down.',
    tags: ['GLASS'],
    presetId: 'optical-glass',
    likes: 1044,
    remixes: 68,
    art: { kind: 'peahen', label: 'SHAKE', sub: 'LILAC MIST', theme: 14 },
    featured: true,
  },
  {
    slug: 'nihcas-fizz-can',
    title: 'NIHCAS Fizz Can',
    creator: CREATORS['thebrandsmith'],
    tagline: 'Mint lime on a beveled aluminum can.',
    description:
      'Brand, flavor, and tagline wrapped around a photorealistic 3D beverage can with a metallic lid, pull-tab, and condensation droplets. Acid Yellow finish, 360° ad spin.',
    tags: ['CHROME'],
    presetId: 'acid-slime',
    likes: 768,
    remixes: 41,
    art: { kind: 'word', label: 'FIZZ', sub: 'MINT LIME', theme: 15 },
  },
  {
    slug: 'scan-me-qr',
    title: 'Scan Me QR Sculpture',
    creator: CREATORS['tobias.types'],
    tagline: 'A real QR code, extruded in gold on obsidian.',
    description:
      'A scannable QR matrix encoded deterministically in the browser, every module a beveled 3D block on a high-contrast slab. Phone cameras actually read it. Gold on Obsidian preset.',
    tags: ['CHROME'],
    presetId: 'brushed-gold',
    likes: 1203,
    remixes: 89,
    art: { kind: 'word', label: 'SCAN', sub: 'GOLD ON OBSIDIAN', theme: 16 },
  },
];

export const SHOWCASE_MAP: Record<string, ShowcaseItem> = Object.fromEntries(
  SHOWCASE_ITEMS.map((item) => [item.slug, item]),
);

export function itemsByCreator(handle: string): ShowcaseItem[] {
  return SHOWCASE_ITEMS.filter((item) => item.creator.handle === handle);
}

export const CREATOR_LIST = Object.values(CREATORS);
