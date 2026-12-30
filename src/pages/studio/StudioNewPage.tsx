import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, FolderOpen, Sparkles } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Sticker } from '../../components/ui/Sticker';
import { Dropzone } from '../../components/studio/Dropzone';
import { PresetCard } from '../../components/showcase/PresetCard';
import { usePageTitle } from '../../lib/hooks';
import { useStudio } from '../../store/useStudio';
import { toast } from '../../store/useToast';
import { STARTER_SVGS, textToPixelSvg } from '../../lib/sampleSvgs';
import { svgToDataUrl } from '../../lib/svg';
import { PRESET_MAP } from '../../lib/presets';
import { dbGetAll, seedProjects, type ProjectRecord } from '../../lib/db';
import { timeAgo } from '../../lib/utils';

const QUICK_LOOK_IDS = ['bubblegum-chrome', 'brushed-gold', 'acid-slime', 'obsidian-noir', 'optical-glass', 'hologram-foil', 'gummy-berry', 'poolsuite-sunset'];
const QUICK_LOOKS = QUICK_LOOK_IDS.map((id) => PRESET_MAP[id]).filter(Boolean);

export default function StudioNewPage() {
  usePageTitle('New project');
  const navigate = useNavigate();
  const [recent, setRecent] = useState<ProjectRecord[]>([]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await seedProjects();
      const projects = await dbGetAll<ProjectRecord>('projects');
      if (cancelled) return;
      setRecent([...projects].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const startWithSvg = (svg: string, name: string, presetId?: string) => {
    const studio = useStudio.getState();
    studio.setSvg(svg, name, 'starter');
    studio.setProjectId(null);
    studio.setProjectName(name.replace(/\.svg$/i, '').replace(/[_-]+/g, ' ') || 'Untitled study');
    studio.setActiveTool('select');
    if (presetId && PRESET_MAP[presetId]) studio.applyPreset(presetId);
    navigate('/studio?panel=materials');
  };

  const startWithPreset = (presetId: string) => {
    const preset = PRESET_MAP[presetId];
    if (!preset) return;
    useStudio.getState().applyPreset(presetId);
    toast(`Look applied — ${preset.name}`, 'success');
    navigate('/studio?panel=materials');
  };

  const openProject = (project: ProjectRecord) => {
    const studio = useStudio.getState();
    studio.applySnapshot(project.snapshot, project.presetId);
    studio.setProjectName(project.name);
    studio.setProjectId(project.id);
    navigate('/studio');
  };

  return (
    <PageShell className="page--studio-new">
      <Container>
        <header className="subhero studio-new__hero">
          <div>
            <span className="eyebrow">STUDIO / NEW PROJECT</span>
            <h1 className="subhero__title">
              Start with an SVG.
              <br />
              Leave with an <span className="hl hl-mint">object</span>.
            </h1>
            <p className="subhero__copy">
              Drop your own artwork, pick a starter shape, or reopen something from this device. Files never leave your
              browser — there is no upload button because there is no server.
            </p>
          </div>
          <Sticker tone="yellow" rotate={5} className="studio-new__sticker">
            NO CLOUD · NO WAITING
          </Sticker>
        </header>

        <div className="studio-new__grid">
          <OSWindow title="new-project.app" titleMeta="DROP · START · OPEN" tone="yellow" className="studio-new__drop">
            <Dropzone
              onAccept={(input) => {
                startWithSvg(input.svg, input.name);
                toast(`Loaded ${input.name}.`, 'success');
              }}
              label="Drop an SVG to start a new project"
            >
              <span className="dropzone__default">
                <span className="dropzone__icon dropzone__icon--big" aria-hidden="true">
                  <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
                    <rect x="8" y="16" width="48" height="34" rx="4" fill="#fff" stroke="#000" strokeWidth="2.5" />
                    <path d="M8 20 h18 l5 6 h25 v24 h-48 Z" fill="#FFE500" stroke="#000" strokeWidth="2.5" strokeLinejoin="round" />
                    <path d="M32 43 V28 M25 34 l7 -7 7 7" fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <strong className="dropzone__title">DROP YOUR SVG HERE</strong>
                <span className="dropzone__hint">or click to browse · .svg up to 3.5 MB · diagnosed before it hits the stage</span>
              </span>
            </Dropzone>
            <ul className="studio-new__checklist">
              <li>Filled paths, holes, and compound shapes all extrude</li>
              <li>Stroke-only icons are outlined into ribbons automatically</li>
              <li>Open contours are flagged with a one-click fix</li>
            </ul>
          </OSWindow>

          <OSWindow title="recent-projects.folder" titleMeta="ON THIS DEVICE" tone="lilac" className="studio-new__recent">
            {recent.length === 0 ? (
              <div className="empty-state">
                <FolderOpen size={26} aria-hidden="true" />
                <span className="empty-state__title">No saved projects yet</span>
                <p className="empty-state__desc">Hit Save in the studio and it will show up here.</p>
              </div>
            ) : (
              <ul className="recent-list">
                {recent.map((project) => (
                  <li key={project.id}>
                    <button type="button" className="recent-row" onClick={() => openProject(project)}>
                      <span className="recent-row__thumb" aria-hidden="true">
                        <img src={svgToDataUrl(project.snapshot.svg)} alt="" loading="lazy" />
                      </span>
                      <span className="recent-row__text">
                        <strong>{project.name}</strong>
                        <small>
                          <Clock size={11} aria-hidden="true" /> {timeAgo(project.updatedAt)} · {project.snapshot.svgName}
                        </small>
                      </span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <a className="btn btn--ghost btn--sm btn--block" href="/projects">
              <FolderOpen size={14} aria-hidden="true" /> ALL PROJECTS
            </a>
          </OSWindow>
        </div>

        <section className="studio-new__section" aria-labelledby="starters-title">
          <div className="section-head">
            <div>
              <span className="eyebrow">STARTER SHAPES</span>
              <h2 id="starters-title" className="section-head__title">
                Borrow a shape, make it yours
              </h2>
            </div>
            <p className="section-head__copy">Four official NIHCAS shapes — each loads with a look already tuned for it.</p>
          </div>
          <div className="starter-grid">
            {STARTER_SVGS.map((starter) => (
              <button
                key={starter.id}
                type="button"
                className="starter-card"
                onClick={() => startWithSvg(starter.svg, `${starter.id}.svg`, starter.preset)}
              >
                <span className="starter-card__art" aria-hidden="true">
                  <img src={svgToDataUrl(starter.svg)} alt="" loading="lazy" />
                </span>
                <span className="starter-card__meta">
                  <strong>{starter.name}</strong>
                  <small>{starter.hint}</small>
                </span>
                <span className="starter-card__go" aria-hidden="true">
                  <ArrowRight size={15} />
                </span>
              </button>
            ))}
            <button
              type="button"
              className="starter-card starter-card--word"
              onClick={() => startWithSvg(textToPixelSvg('OPEN'), 'open.svg', 'bubblegum-chrome')}
            >
              <span className="starter-card__art" aria-hidden="true">
                <img src={svgToDataUrl(textToPixelSvg('OPEN'))} alt="" loading="lazy" />
              </span>
              <span className="starter-card__meta">
                <strong>Pixel Wordmark</strong>
                <small>Your text, blocky</small>
              </span>
              <span className="starter-card__go" aria-hidden="true">
                <ArrowRight size={15} />
              </span>
            </button>
          </div>
        </section>

        <section className="studio-new__section" aria-labelledby="looks-title">
          <div className="section-head">
            <div>
              <span className="eyebrow">FAST START</span>
              <h2 id="looks-title" className="section-head__title">
                Or just chase a look
              </h2>
            </div>
            <p className="section-head__copy">
              Keep the current draft and jump straight into one of these finishes.{' '}
              <Sparkles size={13} aria-hidden="true" style={{ verticalAlign: '-2px' }} /> 32 looks live in the library.
            </p>
          </div>
          <div className="preset-grid preset-grid--tight">
            {QUICK_LOOKS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="look-tile-btn"
                onClick={() => startWithPreset(preset.id)}
                aria-label={`Start with the ${preset.name} look`}
              >
                <PresetCard preset={preset} compact />
              </button>
            ))}
          </div>
        </section>
      </Container>
    </PageShell>
  );
}
