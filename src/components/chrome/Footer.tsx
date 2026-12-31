import { Link } from 'react-router-dom';
import { PixelPeahen } from '../brand/PixelPeahen';
import { Pill } from '../ui/Pill';

const COLUMNS = [
  {
    title: 'Make something',
    links: [
      { to: '/studio', label: 'SVG → 3D Studio' },
      { to: '/tools', label: 'All tools' },
      { to: '/presets', label: 'Preset library' },
      { to: '/showcase', label: 'Community showcase' },
      { to: '/desktop', label: 'Desktop mode' },
    ],
  },
  {
    title: 'Learn',
    links: [
      { to: '/docs', label: 'Docs & quickstart' },
      { to: '/docs/svg-guide', label: 'Preparing clean SVGs' },
      { to: '/use-cases/brand-designers', label: 'For brand designers' },
      { to: '/use-cases/web-developers', label: 'For web developers' },
      { to: '/use-cases/motion-reels', label: 'For motion reels' },
    ],
  },
  {
    title: 'Company',
    links: [
      { to: '/about', label: 'About NIHCAS' },
      { to: '/changelog', label: 'Changelog' },
      { to: '/brand', label: 'Press kit & stickers' },
      { to: '/pricing', label: 'Pricing' },
      { to: '/compare', label: 'Compare' },
    ],
  },
  {
    title: 'The fine print',
    links: [
      { to: '/privacy', label: 'Privacy' },
      { to: '/terms', label: 'Terms & license' },
      { to: '/submit', label: 'Submit to showcase' },
      { to: '/settings/billing', label: 'Billing' },
      { to: '/404', label: '404 (Path Not Closed)' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__stripe" aria-hidden="true" />
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <div className="site-footer__logo">
            <span className="site-footer__mark">
              <PixelPeahen size={22} />
            </span>
            <span>NIHCAS</span>
          </div>
          <p>Twenty creative tools, all local. Vectors in, objects with presence out — nothing uploaded.</p>
          <div className="site-footer__pills">
            <Pill tone="mint">LOCAL GPU</Pill>
            <Pill tone="yellow">NO AI SLOP</Pill>
          </div>
        </div>
        <div className="site-footer__cols">
          {COLUMNS.map((column) => (
            <div key={column.title} className="site-footer__col">
              <h3>{column.title}</h3>
              <ul>
                {column.links.map((link) => (
                  <li key={link.to}>
                    <Link to={link.to}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="site-footer__bottom">
        <span>© 2026 NIHCAS. Built on a laptop. Rendered on yours.</span>
        <span className="site-footer__bottom-right">
          <span>NO FRUIT LOGOS. JUST A PEAHEN.</span>
          <span aria-hidden="true">●</span>
          <span>v1.0</span>
        </span>
      </div>
    </footer>
  );
}
