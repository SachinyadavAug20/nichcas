import { Link } from 'react-router-dom';
import { ArrowRight, Box } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { Sticker } from '../../components/ui/Sticker';
import { OSWindow } from '../../components/ui/OSWindow';
import { PeahenMark } from '../../components/brand/PeahenMark';
import { PixelPeahen } from '../../components/brand/PixelPeahen';
import { usePageTitle } from '../../lib/hooks';

const PRINCIPLES = [
  {
    n: '01',
    title: 'Local by default',
    copy: 'Your SVG is parsed in the tab, your frames render on your GPU, and your library lives in this browser. There is no upload button because there is no server to upload to.',
  },
  {
    n: '02',
    title: 'Deterministic over clever',
    copy: 'Same SVG, same look, same frames. The Style Bar’s parser produces the same patch every time. Loops are functions of time you can reproduce frame for frame.',
  },
  {
    n: '03',
    title: 'One job, with presence',
    copy: 'We do not sculpt characters or edit films. We turn flat vectors into polished objects with real materials, and then we get out of the way.',
  },
  {
    n: '04',
    title: 'Software can be a sticker pack',
    copy: 'Menus, tape, pixel folders, and a peahen. Tools you use every day should feel like they belong on your desk, not in a procurement portal.',
  },
];

export function AboutPage() {
  usePageTitle('About');
  return (
    <PageShell>
      <section className="subhero">
        <Container>
          <div className="subhero__stickers">
            <Sticker tone="pink" rotate={-2}>
              ABOUT NIHCAS
            </Sticker>
            <Sticker tone="mint" shape="tag" rotate={2}>
              BUILT ON A LAPTOP · RENDERED ON YOURS
            </Sticker>
          </div>
          <div className="subhero__split">
            <div>
              <h1 className="display subhero__title">
                Software that feels like <span className="hl-yellow">a sticker pack.</span>
              </h1>
            </div>
            <p className="lead subhero__lead">
              NIHCAS started with a small frustration: turning a flat logo into a nice 3D object took an afternoon and a
              very large application. We thought that should take about a minute, in a browser tab, without asking
              anyone’s permission.
            </p>
          </div>
        </Container>
      </section>

      <section className="section section--tight section--flush-top">
        <Container>
          <div className="about-grid">
            <div className="about-story">
              <p>
                <strong>Why “NIHCAS”?</strong> It is the sound the peahen makes — or close enough after midnight. The
                peacock gets the feathers and the logos; the peahen gets the job done. She became our mascot: a 16 × 16
                pixel bird in the menu bar and a monoline geometric mark everywhere else.
              </p>
              <p>
                Everything you see in the studio runs on open web technology: Three.js for rendering, WebCodecs and
                Mediabunny for video, glTF-Transform for lean model files, and IndexedDB for a library that belongs to
                you. No accounts are required to start, no artwork is uploaded, and no server bills are hiding in your
                exports.
              </p>
              <p>
                The visual language is OS 9 after a good night out: mint pinstripe title bars, lilac dot-grid desktops,
                hard offset shadows, and a dangerous amount of bubblegum. We think serious tools can be a little joyful.
                There are no fruit logos anywhere on this site — just a peahen.
              </p>
            </div>
            <div className="about-cards">
              <OSWindow title="mascot.icns" titleMeta="GETTING IT DONE SINCE 2026" tone="mint" tape="tr">
                <div className="about-mascot">
                  <div className="about-mascot__frame">
                    <PixelPeahen size={96} title="The 16 × 16 pixel peahen" />
                  </div>
                  <span className="about-mascot__arrow" aria-hidden="true">
                    →
                  </span>
                  <div className="about-mascot__frame about-mascot__frame--lilac">
                    <PeahenMark size={104} title="The monoline geometric peahen" />
                  </div>
                </div>
                <p className="about-mascot__caption">
                  One mascot, two renderings: 1-bit menu-bar pixel and monoline geometric mark. Neither one has a fruit
                  anywhere near it.
                </p>
              </OSWindow>
              <div className="about-numbers">
                <div className="stat">
                  <div className="stat__value">12</div>
                  <div className="stat__label">PBR materials</div>
                </div>
                <div className="stat">
                  <div className="stat__value">32</div>
                  <div className="stat__label">Curated looks</div>
                </div>
                <div className="stat">
                  <div className="stat__value">0</div>
                  <div className="stat__label">Files uploaded</div>
                </div>
                <div className="stat">
                  <div className="stat__value">1</div>
                  <div className="stat__label">Free export</div>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="section section--tight">
        <Container>
          <div className="section-head">
            <div className="section-head__copy">
              <span className="eyebrow">WHAT WE BELIEVE</span>
              <h2 className="section-head__title">Four rules on the wall</h2>
            </div>
          </div>
          <div className="principle-grid">
            {PRINCIPLES.map((principle) => (
              <article key={principle.n} className="principle">
                <span className="principle__n">{principle.n}</span>
                <h3>{principle.title}</h3>
                <p>{principle.copy}</p>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="section section--tight">
        <Container>
          <div className="cta-band">
            <div>
              <span className="eyebrow eyebrow--light">ENOUGH ABOUT US</span>
              <h2 className="cta-band__title">Go make your logo look expensive.</h2>
              <p className="cta-band__desc">The studio is open and your first export is on the house.</p>
            </div>
            <div className="cta-band__actions">
              <Link to="/studio" className="btn btn--primary btn--lg">
                <Box size={17} aria-hidden="true" /> OPEN THE STUDIO <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </Container>
      </section>
    </PageShell>
  );
}
