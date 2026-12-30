import { Link } from 'react-router-dom';
import { ArrowRight, Database, Eye, FileText, Lock, Mail, ShieldCheck } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Sticker } from '../../components/ui/Sticker';
import { usePageTitle } from '../../lib/hooks';

const UPDATED = 'December 1, 2026';

/* ─────────────────────────────────────────────────────────────
   /privacy
   ───────────────────────────────────────────────────────────── */

export function PrivacyPage() {
  usePageTitle('Privacy');
  return (
    <PageShell className="page--legal">
      <Container>
        <header className="subhero legal-hero">
          <div>
            <span className="eyebrow">LEGAL / PRIVACY</span>
            <h1 className="subhero__title">
              Your files never
              <br />
              <span className="hl-mint">leave this tab</span>.
            </h1>
            <p className="subhero__copy">
              NIHCAS is local-first: SVGs are parsed, rendered, and exported in your browser, and artwork is never uploaded. Accounts, billing, showcase, and waitlist use a small optional backend; in demo mode they fall back to this device’s storage. This page explains — in plain English — what lives on your device and what does not.
            </p>
            <div className="legal-hero__meta">
              <Pill tone="mint">LOCAL-FIRST RENDERING</Pill>
              <Pill tone="cream">NO ARTWORK UPLOAD</Pill>
              <Pill tone="lilac">OPTIONAL BACKEND</Pill>
              <span className="legal-hero__updated mono">Last updated {UPDATED}</span>
            </div>
          </div>
          <Sticker tone="yellow" rotate={4} className="legal-hero__sticker">
            100% ON-DEVICE
          </Sticker>
        </header>

        <div className="legal-layout">
          <aside className="legal-aside">
            <OSWindow title="privacy-tldr.txt" titleMeta="THE SHORT VERSION" tone="mint">
              <ul className="cheat-list">
                <li>
                  <ShieldCheck size={14} aria-hidden="true" /> SVGs are parsed and rendered in your browser only
                </li>
                <li>
                  <Database size={14} aria-hidden="true" /> Projects, exports log, and saved looks live in IndexedDB
                </li>
                <li>
                  <Lock size={14} aria-hidden="true" /> Session, plan, and prefs live in localStorage
                </li>
                <li>
                  <Eye size={14} aria-hidden="true" /> No cookies, no tracking pixels, no third-party scripts
                </li>
                <li>
                  <Mail size={14} aria-hidden="true" /> Auth and checkout are simulated — no emails, no cards
                </li>
              </ul>
            </OSWindow>
            <OSWindow title="erase-your-data.app" titleMeta="YOU ARE IN CONTROL" tone="pink">
              <p className="panel-note">
                Settings → Reset demo data wipes every NIHCAS key in localStorage and deletes the{' '}
                <code>nihcas_local</code> IndexedDB database, then reloads a clean demo.
              </p>
              <Link to="/settings" className="btn btn--ghost btn--sm btn--block">
                OPEN SETTINGS <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </OSWindow>
          </aside>

          <article className="legal-doc">
            <section>
              <span className="eyebrow">01 / WHO WE ARE</span>
              <h2>About this policy</h2>
              <p>
                NIHCAS is a browser-native SVG → 3D studio built as a self-contained web application. In this v1.0 demo
                build, “we” means the application running in your browser tab. There is no NIHCAS server that receives your
                artwork, your identity, or your usage.
              </p>
              <p>
                Because nothing is transmitted, the usual questions about data collection have short answers. The rest of
                this page is detail so you can verify that claim yourself — DevTools → Network stays quiet after assets load.
              </p>
            </section>

            <section>
              <span className="eyebrow">02 / WHAT STAYS ON YOUR DEVICE</span>
              <h2>Files and state we store locally</h2>
              <div className="docs-table-wrap">
                <table className="docs-table">
                  <thead>
                    <tr>
                      <th scope="col">Where</th>
                      <th scope="col">What</th>
                      <th scope="col">Why</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <code>localStorage</code> · <code>nihcas.studio.v1</code>
                      </td>
                      <td>
                        Current draft: SVG source up to 160,000 characters, material, surface tuning, lighting, form
                        sliders, motion type and duration
                      </td>
                      <td>So reloading the tab doesn’t lose your work</td>
                    </tr>
                    <tr>
                      <td>
                        <code>localStorage</code> · <code>nihcas.session.v1</code>
                      </td>
                      <td>Demo handle, email you typed, provider label, member-since date, plan flag, export count, demo receipts</td>
                      <td>So demo sign-in and plan state survive a refresh</td>
                    </tr>
                    <tr>
                      <td>
                        <code>localStorage</code> · <code>nihcas.prefs.v1</code>
                      </td>
                      <td>Default export format, stage theme, pixel-cursor switch</td>
                      <td>Your workspace preferences</td>
                    </tr>
                    <tr>
                      <td>
                        <code>IndexedDB</code> · <code>nihcas_local</code>
                      </td>
                      <td>Projects, export log (metadata only — not the files), saved looks, demo submissions</td>
                      <td>Your library, kept locally</td>
                    </tr>
                    <tr>
                      <td>
                        <code>sessionStorage</code>
                      </td>
                      <td>Temporary checkout order IDs used to avoid duplicate demo receipts</td>
                      <td>Clears when the tab closes</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p>
                Exported GLB, PNG, MP4, and WebM files are written straight to your browser’s Downloads folder. NIHCAS never
                receives a copy of the exported bytes. Shareable “look links” encode the finish in the URL itself; they are
                only shared if you copy and send them.
              </p>
            </section>

            <section>
              <span className="eyebrow">03 / WHAT WE DON’T DO</span>
              <h2>No servers, no trackers, no AI in the cloud</h2>
              <ul className="legal-list">
                <li>
                  <strong>No uploads.</strong> SVG files you drop into the studio or the SVG checker are read with the
                  browser’s FileReader and processed in memory. There is no endpoint to send them to.
                </li>
                <li>
                  <strong>No analytics or advertising.</strong> No Google Analytics, no pixels, no session replay, no
                  fingerprinting.
                </li>
                <li>
                  <strong>No third-party requests at runtime.</strong> Fonts are bundled with the app, and there are no
                  remote images, CDNs, or embeds. The demo showcase art is generated locally.
                </li>
                <li>
                  <strong>No cloud AI.</strong> The Style Bar uses a deterministic parser. If your browser offers a
                  built-in on-device LanguageModel, it may be consulted locally; prompts are never sent to a NIHCAS server
                  or any external API.
                </li>
                <li>
                  <strong>No real accounts or payments.</strong> Sign-in buttons, magic links, and checkout are simulations.
                  No OAuth provider is contacted, no email is sent, no card details are collected, and no money moves.
                </li>
              </ul>
            </section>

            <section>
              <span className="eyebrow">04 / EMBEDDED CONTENT</span>
              <h2>Links, showcase credits, and external sites</h2>
              <p>
                The showcase features fictional creators and generated artwork. Links to external sites (for example in
                creator cards or the brand kit) are plain anchors — once you follow one, that site’s own privacy policy
                applies. The demo waitlist stores an email address only in your own localStorage and never sends it anywhere.
              </p>
            </section>

            <section>
              <span className="eyebrow">05 / YOUR CHOICES</span>
              <h2>Access, export, and deletion</h2>
              <p>
                Because all data is on your device, you exercise your rights directly: inspect it in DevTools → Application,
                export projects as GLB/PNG/MP4, or remove everything from Settings. Clearing this site’s data in your browser
                settings has the same effect.
              </p>
              <p>
                If you’re on a shared computer, sign out and reset demo data when you finish — the studio will not sync
                across devices because there is nothing to sync with.
              </p>
            </section>

            <section>
              <span className="eyebrow">06 / CHANGES</span>
              <h2>If this build ever grows a backend</h2>
              <p>
                A future hosted version may add optional accounts, cloud sync, or paid plans. If that happens, this policy
                will be updated before those features ship, with the date at the top changed and the material changes called
                out here. The local-first mode you’re using today will remain available.
              </p>
              <div className="note-box note-box--lilac">
                <FileText size={15} aria-hidden="true" />
                <span>
                  Questions about this demo build? There is no privacy team to email — this is a local demo. The{' '}
                  <Link to="/docs" className="link-inline">
                    docs
                  </Link>{' '}
                  show exactly which storage keys are used.
                </span>
              </div>
            </section>
          </article>
        </div>
      </Container>
    </PageShell>
  );
}

/* ─────────────────────────────────────────────────────────────
   /terms
   ───────────────────────────────────────────────────────────── */

export function TermsPage() {
  usePageTitle('Terms');
  return (
    <PageShell className="page--legal">
      <Container>
        <header className="subhero legal-hero">
          <div>
            <span className="eyebrow">LEGAL / TERMS OF USE</span>
            <h1 className="subhero__title">
              A short, honest
              <br />
              <span className="hl-yellow">handshake</span>.
            </h1>
            <p className="subhero__copy">
              These terms cover your use of the NIHCAS v1.0 demo application. The short version: make things, own what you
              make, don’t pretend the demo is a paid production service, and don’t misuse the brand.
            </p>
            <div className="legal-hero__meta">
              <Pill tone="yellow">DEMO BUILD</Pill>
              <Pill tone="cream">NO WARRANTY</Pill>
              <span className="legal-hero__updated mono">Last updated {UPDATED}</span>
            </div>
          </div>
          <Sticker tone="lilac" rotate={-4} className="legal-hero__sticker">
            PLAIN ENGLISH · NO TRAPS
          </Sticker>
        </header>

        <div className="legal-layout">
          <aside className="legal-aside">
            <OSWindow title="terms-tldr.txt" titleMeta="THE SHORT VERSION" tone="yellow">
              <ul className="cheat-list">
                <li>
                  <ShieldCheck size={14} aria-hidden="true" /> Your artwork stays yours
                </li>
                <li>
                  <ShieldCheck size={14} aria-hidden="true" /> Exports are yours to use commercially
                </li>
                <li>
                  <ShieldCheck size={14} aria-hidden="true" /> This is a demo — plans and checkout are simulated
                </li>
                <li>
                  <ShieldCheck size={14} aria-hidden="true" /> The service is provided “as is”
                </li>
                <li>
                  <ShieldCheck size={14} aria-hidden="true" /> Don’t misuse the NIHCAS name or marks
                </li>
              </ul>
            </OSWindow>
            <OSWindow title="related-pages.app" titleMeta="KEEP READING" tone="lilac">
              <div className="legal-links">
                <Link to="/privacy">
                  <span>
                    <strong>Privacy</strong>
                    <small>What lives on your device</small>
                  </span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <Link to="/brand">
                  <span>
                    <strong>Brand kit</strong>
                    <small>Marks, palette, sticker rules</small>
                  </span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <Link to="/pricing">
                  <span>
                    <strong>Pricing</strong>
                    <small>What the demo plans simulate</small>
                  </span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </OSWindow>
          </aside>

          <article className="legal-doc">
            <section>
              <span className="eyebrow">01 / ACCEPTANCE</span>
              <h2>Using NIHCAS means accepting these terms</h2>
              <p>
                By opening the NIHCAS web application (the “app”), you agree to these Terms of Use. If you do not agree,
                please stop using the app. These terms apply to the v1.0 demo build available in your browser.
              </p>
            </section>

            <section>
              <span className="eyebrow">02 / WHAT NIHCAS IS</span>
              <h2>A local-first creative tool and demo</h2>
              <p>
                NIHCAS converts SVG artwork into extruded 3D objects, applies materials, lighting, camera framing, and
                looping motion, and exports GLB models, PNG stills, and MP4/WebM video. All computation runs in your browser.
              </p>
              <p>
                Accounts, sign-in, the waitlist, plan upgrades, and checkout in this build are <strong>simulations</strong>.
                No payment is taken, no subscription is created, no card data is requested, and receipts are clearly labelled
                demo records stored on your device. Nothing in the app creates a real financial relationship.
              </p>
            </section>

            <section>
              <span className="eyebrow">03 / YOUR CONTENT</span>
              <h2>You keep everything you make</h2>
              <p>
                You retain all rights to the SVGs you load and to the renders and models you export. We claim no license or
                ownership over them. Because NIHCAS never receives your files, there is nothing for us to sell, train on, or
                disclose.
              </p>
              <p>
                You are responsible for having the rights to the artwork you process. When you submit a piece or share a look
                link, you confirm you have permission to share it and that it does not infringe another person’s rights or
                break the law.
              </p>
            </section>

            <section>
              <span className="eyebrow">04 / ACCEPTABLE USE</span>
              <h2>Make things, don’t break things</h2>
              <ul className="legal-list">
                <li>Don’t use the app to process or distribute illegal, infringing, hateful, or malicious material.</li>
                <li>Don’t attempt to abuse the local demo to misrepresent a real paid plan or official NIHCAS status.</li>
                <li>Don’t use the NIHCAS name, peahen marks, or sticker artwork in a way that suggests endorsement of another product.</li>
                <li>
                  You may use exported files — including outputs made with demo “Pro” or “7-Day Launch Pass” flags — for
                  commercial and personal work.
                </li>
              </ul>
            </section>

            <section>
              <span className="eyebrow">05 / AVAILABILITY & CHANGES</span>
              <h2>Demo features can change</h2>
              <p>
                The app is provided as a self-contained browser bundle and may be updated, reset, or discontinued at any
                time. Features labelled “In the lab” are previews of future tools and are not part of the shipped v1.0
                feature set. Waitlist sign-ups in this demo are stored locally and do not create a promise of notification or
                availability.
              </p>
            </section>

            <section>
              <span className="eyebrow">06 / DISCLAIMERS</span>
              <h2>Provided “as is”</h2>
              <p>
                To the maximum extent permitted by law, the app is provided “as is” and “as available”, without warranties of
                any kind, whether express or implied, including fitness for a particular purpose, non-infringement, or
                uninterrupted operation. Rendering fidelity varies by browser, GPU driver, and operating system.
              </p>
              <p>
                To the maximum extent permitted by law, NIHCAS and its contributors will not be liable for any indirect,
                incidental, special, consequential, or exemplary damages, or for loss of data, profits, or business
                opportunity arising from use of the app. Data is stored in your browser and can be lost if you clear site
                data — export your work and keep backups.
              </p>
            </section>

            <section>
              <span className="eyebrow">07 / BRAND</span>
              <h2>Using the NIHCAS marks</h2>
              <p>
                You may use the marks from the{' '}
                <Link to="/brand" className="link-inline">
                  brand kit
                </Link>{' '}
                to link to, write about, or honestly describe the app. Any other use — especially implying partnership,
                endorsement, or a modified official product — requires prior written permission.
              </p>
            </section>

            <section>
              <span className="eyebrow">08 / CHANGES TO THESE TERMS</span>
              <h2>Updates</h2>
              <p>
                We may revise these terms as the app evolves; the date at the top shows the latest revision. Continued use
                after an update means you accept the revised terms. If any provision is found unenforceable, the rest remains
                in full effect.
              </p>
              <div className="note-box note-box--yellow">
                <FileText size={15} aria-hidden="true" />
                <span>
                  This page is written for a demo build and is not legal advice for a commercial launch. Review it with a
                  qualified professional before taking real payments or hosting user content.
                </span>
              </div>
            </section>
          </article>
        </div>
      </Container>
    </PageShell>
  );
}
