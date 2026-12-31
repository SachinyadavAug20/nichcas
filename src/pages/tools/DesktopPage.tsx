import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Clock, GripHorizontal } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow, type WindowTone } from '../../components/ui/OSWindow';
import { Sticker } from '../../components/ui/Sticker';
import { PixelIcon, type PixelIconKind } from '../../components/ui/PixelIcon';
import { PeahenMark } from '../../components/brand/PeahenMark';
import { usePageTitle } from '../../lib/hooks';
import { useStudio } from '../../store/useStudio';
import { dbGetAll, seedProjects, type ProjectRecord } from '../../lib/db';
import { clamp, cn, timeAgo } from '../../lib/utils';

interface WindowState {
  x: number;
  y: number;
}

const WINDOW_ORDER = ['welcome', 'projects', 'launch'] as const;
type WindowId = (typeof WINDOW_ORDER)[number];

const INITIAL_POSITIONS: Record<WindowId, WindowState> = {
  welcome: { x: 118, y: 44 },
  projects: { x: 400, y: 128 },
  launch: { x: 660, y: 320 },
};

const DESK_ICONS: Array<{ id: string; label: string; icon: PixelIconKind; to?: string; window?: WindowId }> = [
  { id: 'studio', label: 'SVG → 3D', icon: 'monitor', to: '/tools/svg-to-3d' },
  { id: 'shader', label: 'Shader Lab', icon: 'sparkle', to: '/tools/shader-lab' },
  { id: 'dither', label: 'Dither Lab', icon: 'file', to: '/tools/dither-lab' },
  { id: 'mockup', label: 'Mockup Stage', icon: 'monitor', to: '/tools/mockup-stage' },
  { id: 'kinetic', label: 'Kinetic Type', icon: 'sparkle', to: '/tools/kinetic-type' },
  { id: 'pixel', label: 'Pixel Forge', icon: 'monitor', to: '/tools/pixel-forge' },
  { id: 'texture', label: 'Texture Lab', icon: 'file', to: '/tools/texture-lab' },
  { id: 'palette', label: 'Palette Lab', icon: 'sparkle', to: '/tools/palette-lab' },
  { id: 'text3d', label: '3D Balloon Text', icon: 'sparkle', to: '/tools/3d-text' },
  { id: 'holo', label: '3D Holo Card', icon: 'monitor', to: '/tools/holo-card' },
  { id: 'doodle', label: 'Doodle → 3D', icon: 'file', to: '/tools/doodle-3d' },
  { id: 'coin', label: '3D Spinning Coin', icon: 'monitor', to: '/tools/3d-coin' },
  { id: 'vinyl', label: '3D Vinyl & CD', icon: 'sparkle', to: '/tools/3d-disc' },
  { id: 'charm', label: '3D Puffy Keychain', icon: 'monitor', to: '/tools/3d-charm' },
  { id: 'cassette', label: '3D Cassette', icon: 'cassette', to: '/tools/3d-cassette' },
  { id: 'capsule', label: '3D Snowglobe', icon: 'capsule', to: '/tools/3d-capsule' },
  { id: 'ticket', label: '3D Holo Ticket', icon: 'ticket', to: '/tools/3d-ticket' },
  { id: 'polaroid', label: '3D Polaroid', icon: 'polaroid', to: '/tools/3d-polaroid' },
  { id: 'can', label: '3D Soda Can', icon: 'can', to: '/tools/3d-can' },
  { id: 'qr', label: '3D QR Sculpture', icon: 'qr', to: '/tools/3d-qr' },
  { id: 'projects', label: 'Projects', icon: 'folder', window: 'projects' },
  { id: 'showcase', label: 'Showcase', icon: 'sparkle', to: '/showcase' },
];

export default function DesktopPage() {
  usePageTitle('Desktop');
  const navigate = useNavigate();
  const areaRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    id: WindowId;
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    maxX: number;
    maxY: number;
  } | null>(null);

  const [positions, setPositions] = useState<Record<WindowId, WindowState>>(INITIAL_POSITIONS);
  const [order, setOrder] = useState<WindowId[]>([...WINDOW_ORDER]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [selectedIcon, setSelectedIcon] = useState<string | null>(null);
  const [closed, setClosed] = useState<Record<WindowId, boolean>>({ welcome: false, projects: false, launch: false });
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await seedProjects();
      const rows = await dbGetAll<ProjectRecord>('projects');
      if (!cancelled) setProjects([...rows].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const focusWindow = (id: WindowId) => {
    setOrder((prev) => [...prev.filter((item) => item !== id), id]);
  };

  const restoreWindow = (id: WindowId) => {
    setClosed((prev) => ({ ...prev, [id]: false }));
    focusWindow(id);
  };

  const startDrag = (id: WindowId) => (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    focusWindow(id);
    const wrapper = event.currentTarget.parentElement;
    const area = areaRef.current;
    if (!wrapper || !area) return;
    const winRect = wrapper.getBoundingClientRect();
    const areaRect = area.getBoundingClientRect();
    dragRef.current = {
      id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: positions[id].x,
      originY: positions[id].y,
      maxX: Math.max(0, areaRect.width - winRect.width),
      maxY: Math.max(0, areaRect.height - winRect.height),
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  const onDragMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const x = clamp(drag.originX + (event.clientX - drag.startX), 0, drag.maxX);
    const y = clamp(drag.originY + (event.clientY - drag.startY), 0, drag.maxY);
    setPositions((prev) => ({ ...prev, [drag.id]: { x, y } }));
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const openProject = (project: ProjectRecord) => {
    const studio = useStudio.getState();
    studio.applySnapshot(project.snapshot, project.presetId);
    studio.setProjectName(project.name);
    studio.setProjectId(project.id);
    navigate('/studio');
  };

  const clock = useMemo(() => now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }), [now]);

  const windowChrome = (id: WindowId, title: string, tone: WindowTone, meta: string, body: ReactNode, width: number) => {
    if (closed[id]) return null;
    const z = order.indexOf(id) + 1;
    const style = {
      '--x': `${positions[id].x}px`,
      '--y': `${positions[id].y}px`,
      width: `${width}px`,
      zIndex: z,
    } as CSSProperties;
    return (
      <div
        key={id}
        id={`desk-win-${id}`}
        className={cn('desk-win', z === order.length && 'is-front')}
        style={style}
        onPointerDown={() => focusWindow(id)}
      >
        <div
          className="desk-win__grab"
          role="presentation"
          title="Drag to move"
          onPointerDown={startDrag(id)}
          onPointerMove={onDragMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <GripHorizontal size={13} aria-hidden="true" />
        </div>
        <OSWindow
          title={title}
          titleMeta={meta}
          tone={tone}
          onClose={() => setClosed((prev) => ({ ...prev, [id]: true }))}
          onMinimize={() => setClosed((prev) => ({ ...prev, [id]: true }))}
          className="desk-win__window"
        >
          {body}
        </OSWindow>
      </div>
    );
  };

  const allClosed = closed.welcome && closed.projects && closed.launch;

  return (
    <PageShell className="page--desktop">
      <Container>
        <header className="subhero desktop-hero">
          <div>
            <span className="eyebrow">DESKTOP / OS 9</span>
            <h1 className="subhero__title">
              The whole suite,
              <br />
              arranged like it’s <span className="hl-yellow">1999</span>.
            </h1>
            <p className="subhero__copy">
              A draggable little desktop that ties the tools together. Open a project from the folder, launch the studio, or
              just rearrange windows until it feels right.
            </p>
          </div>
          <Sticker tone="lilac" rotate={-4} className="desktop-hero__sticker" draggable>
            DRAG · CLICK · LAUNCH
          </Sticker>
        </header>

        <OSWindow
          title="nihcas.desktop"
          titleMeta="OS 9 · MINT & LILAC"
          tone="cream"
          noPadding
          className="desktop-shell"
          footer={
            <>
              <span className="desktop-shell__status">
                <span className="desktop-shell__dot" aria-hidden="true" /> {projects.length} objects in Projects · local disk
              </span>
              <span className="modal__footer-note">
                Tip: drag windows by the grip above their title bar. Closed one? Reopen it from the desktop icons.
              </span>
            </>
          }
        >
          <div className="desktop__area" ref={areaRef}>
            <div className="desktop__strip">
              <div className="desktop__strip-left">
                <PeahenMark size={15} />
                <span>NIHCAS OS 9</span>
                <span className="desktop__strip-sep" aria-hidden="true">
                  /
                </span>
                <span>MINT &amp; LILAC</span>
              </div>
              <div className="desktop__strip-right">
                <span>{clock}</span>
                <span className="desktop__strip-battery" aria-hidden="true" />
              </div>
            </div>

            <nav className="desk-icons" aria-label="Desktop icons">
              {DESK_ICONS.map((item) => {
                const inner = (
                  <>
                    <span className="desk-icon__art">
                      <PixelIcon kind={item.icon} size={44} />
                    </span>
                    <span className="desk-icon__label">{item.label}</span>
                  </>
                );
                if (item.to) {
                  return (
                    <Link key={item.id} to={item.to} className="desk-icon" onClick={() => setSelectedIcon(item.id)}>
                      {inner}
                    </Link>
                  );
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={cn('desk-icon', selectedIcon === item.id && 'is-selected')}
                    onClick={() => {
                      setSelectedIcon(item.id);
                      if (item.window) restoreWindow(item.window);
                    }}
                  >
                    {inner}
                  </button>
                );
              })}
            </nav>

            <div className="desktop__windows">
              {windowChrome(
                'welcome',
                'welcome.txt',
                'yellow',
                'READ ME',
                <div className="desk-welcome">
                  <div className="desk-welcome__head">
                    <PeahenMark size={40} />
                    <div>
                      <h2>Welcome to NIHCAS Desktop</h2>
                      <p>Everything local. Everything yours.</p>
                    </div>
                  </div>
                  <p>
                    Single-click manners, double-click energy: pick an icon on the left or open a project from the folder
                    window. Nothing here touches a server.
                  </p>
                  <ul className="desk-welcome__list">
                    <li>
                      <strong>Studio</strong> turns SVG artwork into 3D objects.
                    </li>
                    <li>
                      <strong>Shader Lab</strong> mixes live WebGL2 gradients.
                    </li>
                    <li>
                      <strong>Dither Lab</strong> halftones any image.
                    </li>
                    <li>
                      <strong>Mockup Stage</strong> frames screenshots in chrome.
                    </li>
                    <li>
                      <strong>Kinetic Type</strong> animates words into loops.
                    </li>
                    <li>
                      <strong>Pixel Forge</strong> draws 16×16 stickers.
                    </li>
                    <li>
                      <strong>Texture Lab</strong> generates seamless grain.
                    </li>
                    <li>
                      <strong>Palette Lab</strong> mixes WCAG-safe tokens.
                    </li>
                    <li>
                      <strong>3D Balloon Text</strong> puffs any word into 3D typography.
                    </li>
                    <li>
                      <strong>3D Holo Card</strong> mints an iridescent foil trading card.
                    </li>
                    <li>
                      <strong>Doodle → 3D</strong> inflates your sketch into a pillow-soft form.
                    </li>
                    <li>
                      <strong>3D Spinning Coin</strong> mints a reeded-edge medal.
                    </li>
                    <li>
                      <strong>3D Vinyl & CD</strong> spins a record or iridescent CD case.
                    </li>
                    <li>
                      <strong>3D Puffy Keychain</strong> wraps an icon in glossy acrylic.
                    </li>
                    <li>
                      <strong>3D Cassette</strong> spins a mixtape in dual spools.
                    </li>
                    <li>
                      <strong>3D Snowglobe</strong> seals a centerpiece in glass.
                    </li>
                    <li>
                      <strong>3D Holo Ticket</strong> mints a foil ticket or receipt.
                    </li>
                    <li>
                      <strong>3D Polaroid</strong> fans out an instant-photo stack.
                    </li>
                    <li>
                      <strong>3D Soda Can</strong> wraps a brand on a beveled can.
                    </li>
                    <li>
                      <strong>3D QR Sculpture</strong> extrudes a scannable QR code.
                    </li>
                    <li>
                      <strong>Projects</strong> opens drafts saved on this device.
                    </li>
                    <li>
                      <strong>Showcase</strong> is where remixes and creators live.
                    </li>
                  </ul>
                  <Link to="/studio/new" className="btn btn--primary btn--sm">
                    LAUNCH STUDIO <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                </div>,
                400,
              )}

              {windowChrome(
                'projects',
                'projects.folder',
                'lilac',
                `${projects.length} ITEMS`,
                <div className="desk-projects">
                  {projects.length === 0 ? (
                    <p className="panel-note">No projects yet. Save one from the studio and it will appear here.</p>
                  ) : (
                    <ul className="recent-list recent-list--compact">
                      {projects.map((project) => (
                        <li key={project.id}>
                          <button type="button" className="recent-row" onClick={() => openProject(project)}>
                            <span className="recent-row__glyph" aria-hidden="true">
                              <PixelIcon kind="file" size={26} />
                            </span>
                            <span className="recent-row__text">
                              <strong>{project.name}</strong>
                              <small>
                                <Clock size={11} aria-hidden="true" /> {timeAgo(project.updatedAt)} · {project.snapshot.svgName}
                              </small>
                            </span>
                            <ArrowUpRight size={15} aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Link to="/projects" className="btn btn--ghost btn--sm btn--block">
                    OPEN ALL PROJECTS
                  </Link>
                </div>,
                420,
              )}

              {windowChrome(
                'launch',
                'studio.app',
                'mint',
                'READY',
                <div className="desk-launch">
                  <div className="desk-launch__art" aria-hidden="true">
                    <PixelIcon kind="monitor" size={52} />
                  </div>
                  <div>
                    <strong>SVG → 3D is ready.</strong>
                    <p>WebGL2, 12 materials, 32 looks, 60fps loops. One free export on the house.</p>
                  </div>
                  <div className="desk-launch__actions">
                    <Link to="/studio" className="btn btn--primary btn--sm btn--block">
                      OPEN STUDIO <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                    <Link to="/studio/new" className="btn btn--ghost btn--sm btn--block">
                      START FROM AN SVG
                    </Link>
                  </div>
                </div>,
                310,
              )}
            </div>

            {allClosed && (
              <div className="desk-empty">
                <PeahenMark size={40} />
                <p>All windows closed. Reopen one from the icons on the left.</p>
                <button type="button" className="btn btn--primary btn--sm" onClick={() => {
                  setClosed({ welcome: false, projects: false, launch: false });
                  setPositions(INITIAL_POSITIONS);
                }}>
                  RESET DESKTOP
                </button>
              </div>
            )}
          </div>
        </OSWindow>
      </Container>
    </PageShell>
  );
}
