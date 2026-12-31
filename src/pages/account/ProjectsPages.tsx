import { useShallow } from 'zustand/react/shallow';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Copy,
  Download,
  FolderOpen,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { AccountShell } from '../../components/chrome/AccountShell';
import { Modal } from '../../components/ui/Modal';
import { Pill } from '../../components/ui/Pill';
import { OSWindow } from '../../components/ui/OSWindow';
import { PosterArt } from '../../components/showcase/PosterArt';
import { usePageTitle } from '../../lib/hooks';
import { useSession, canExportWithPlan, effectivePlan } from '../../store/useSession';
import { useStudio } from '../../store/useStudio';
import { toast } from '../../store/useToast';
import { PRESETS, getPreset } from '../../lib/presets';
import { getMaterial, swatchGradient } from '../../lib/materials';
import { svgToDataUrl } from '../../lib/svg';
import {
  dbDelete,
  dbGetAll,
  dbPut,
  seedCustomPresets,
  seedExports,
  seedProjects,
  type CustomPresetRecord,
  type ExportRecord,
  type ExportFormat,
  type ProjectRecord,
} from '../../lib/db';
import {
  cn,
  copyText,
  encodeLook,
  formatBytes,
  formatDateTime,
  timeAgo,
  uid,
} from '../../lib/utils';
import type { LookSnapshot } from '../../lib/studioTypes';

/* ─────────────────────────────────────────────────────────────
   Shared bits
   ───────────────────────────────────────────────────────────── */

function GuestNotice() {
  return (
    <div className="note-box note-box--lilac account-guest-note">
      <span>
        You’re browsing as a guest on this device. Projects and exports below are stored locally either way —{' '}
        <Link to="/login?redirect=/projects" className="link-inline">
          sign in
        </Link>{' '}
        to claim them under your handle.
      </span>
    </div>
  );
}

export function projectBackground(project: ProjectRecord): string {
  const material = getMaterial(project.snapshot.materialId);
  return swatchGradient(material);
}

/* ─────────────────────────────────────────────────────────────
   /projects
   ───────────────────────────────────────────────────────────── */

type ProjectFilter = 'all' | 'favorites';

export function ProjectsPage() {
  usePageTitle('Projects');
  const navigate = useNavigate();
  const handle = useSession((state) => state.handle);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<ProjectFilter>('all');
  const [query, setQuery] = useState('');
  const [renaming, setRenaming] = useState<ProjectRecord | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleting, setDeleting] = useState<ProjectRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    await seedProjects();
    const rows = await dbGetAll<ProjectRecord>('projects');
    setProjects([...rows].sort((a, b) => b.updatedAt - a.updatedAt));
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return projects.filter((project) => {
      if (filter === 'favorites' && !project.favorite) return false;
      if (!needle) return true;
      return [project.name, project.snapshot.svgName, getPreset(project.presetId).name].some((value) =>
        value.toLowerCase().includes(needle),
      );
    });
  }, [filter, projects, query]);

  const favoriteCount = projects.filter((project) => project.favorite).length;

  const openProject = (project: ProjectRecord) => {
    const studio = useStudio.getState();
    studio.applySnapshot(project.snapshot, project.presetId);
    studio.setProjectName(project.name);
    studio.setProjectId(project.id);
    navigate('/studio');
  };

  const toggleFavorite = async (project: ProjectRecord) => {
    const next: ProjectRecord = { ...project, favorite: !project.favorite };
    await dbPut('projects', next);
    setProjects((prev) => prev.map((item) => (item.id === project.id ? next : item)));
    toast(next.favorite ? `Starred “${project.name}”.` : `Removed “${project.name}” from favorites.`, 'success');
  };

  const duplicate = async (project: ProjectRecord) => {
    const copy: ProjectRecord = {
      ...project,
      id: uid('prj'),
      name: `${project.name} copy`.slice(0, 60),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      favorite: false,
      snapshot: { ...project.snapshot, tuning: { ...project.snapshot.tuning }, lighting: { ...project.snapshot.lighting }, geometry: { ...project.snapshot.geometry } },
    };
    await dbPut('projects', copy);
    setProjects((prev) => [copy, ...prev]);
    toast(`Duplicated as “${copy.name}”.`, 'success');
  };

  const submitRename = async (event: FormEvent) => {
    event.preventDefault();
    if (!renaming) return;
    const name = renameValue.trim();
    if (!name) {
      toast('A project needs a name.', 'info');
      return;
    }
    setBusy(true);
    const next: ProjectRecord = { ...renaming, name: name.slice(0, 60), updatedAt: Date.now() };
    await dbPut('projects', next);
    setProjects((prev) => prev.map((item) => (item.id === next.id ? next : item)));
    setBusy(false);
    setRenaming(null);
    toast('Project renamed.', 'success');
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    await dbDelete('projects', deleting.id);
    setProjects((prev) => prev.filter((item) => item.id !== deleting.id));
    if (useStudio.getState().projectId === deleting.id) useStudio.getState().setProjectId(null);
    setBusy(false);
    setDeleting(null);
    toast(`Deleted “${deleting.name}”.`, 'info');
  };

  return (
    <AccountShell
      title="Projects"
      eyebrow="YOUR WORKSPACE / PROJECTS"
      description="Every draft you save lives in this browser. Open one in the studio, star a favorite, duplicate a starting point, or clear it out."
      aside={
        <Link to="/studio/new" className="btn btn--primary">
          <Plus size={15} aria-hidden="true" /> NEW PROJECT
        </Link>
      }
    >
      {!handle && <GuestNotice />}

      <div className="library-toolbar">
        <div className="chip-row" role="group" aria-label="Filter projects">
          <button
            type="button"
            className={cn('chip', filter === 'all' && 'is-active')}
            aria-pressed={filter === 'all'}
            onClick={() => setFilter('all')}
          >
            All projects <span className="chip__count">{projects.length}</span>
          </button>
          <button
            type="button"
            className={cn('chip', filter === 'favorites' && 'is-active')}
            aria-pressed={filter === 'favorites'}
            onClick={() => setFilter('favorites')}
          >
            <Star size={12} aria-hidden="true" /> Favorites <span className="chip__count">{favoriteCount}</span>
          </button>
        </div>
        <div className="library-search">
          <Search size={15} aria-hidden="true" />
          <label className="sr-only" htmlFor="projects-search">
            Search projects
          </label>
          <input
            id="projects-search"
            type="search"
            className="input"
            placeholder="Search projects…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="library-loading" role="status">
          <span className="spinner" aria-hidden="true" /> Reading local projects…
        </div>
      ) : visible.length === 0 ? (
        <div className="empty-state empty-state--window">
          <FolderOpen size={30} aria-hidden="true" />
          <span className="empty-state__title">
            {projects.length === 0 ? 'No projects saved yet' : 'Nothing matches those filters'}
          </span>
          <p className="empty-state__desc">
            {projects.length === 0
              ? 'Open the studio, drop an SVG, and hit Save — your draft will show up here with its finish and geometry.'
              : 'Try clearing the search or switching back to All projects.'}
          </p>
          {projects.length === 0 ? (
            <Link to="/studio/new" className="btn btn--primary btn--sm">
              <Plus size={14} aria-hidden="true" /> START A PROJECT
            </Link>
          ) : (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                setFilter('all');
                setQuery('');
              }}
            >
              CLEAR FILTERS
            </button>
          )}
        </div>
      ) : (
        <div className="proj-grid">
          {visible.map((project) => {
            const preset = getPreset(project.presetId);
            return (
              <article key={project.id} className="proj-card">
                <button
                  type="button"
                  className="proj-card__art"
                  style={{ background: projectBackground(project) }}
                  onClick={() => openProject(project)}
                  aria-label={`Open ${project.name} in the studio`}
                >
                  <img src={svgToDataUrl(project.snapshot.svg)} alt="" loading="lazy" />
                  {project.favorite && (
                    <span className="proj-card__star" aria-label="Favorite">
                      <Star size={13} fill="currentColor" aria-hidden="true" />
                    </span>
                  )}
                  <span className="proj-card__preset">{preset.name}</span>
                </button>
                <div className="proj-card__body">
                  <div className="proj-card__head">
                    <h3 className="proj-card__name">{project.name}</h3>
                    <span className="proj-card__time">{timeAgo(project.updatedAt)}</span>
                  </div>
                  <p className="proj-card__meta">
                    {project.snapshot.svgName} · updated {formatDateTime(project.updatedAt)}
                  </p>
                  <div className="proj-card__actions">
                    <button type="button" className="btn btn--primary btn--sm proj-card__open" onClick={() => openProject(project)}>
                      OPEN IN STUDIO
                    </button>
                    <button
                      type="button"
                      className={cn('icon-btn icon-btn--sm', project.favorite && 'is-active')}
                      aria-label={project.favorite ? `Unstar ${project.name}` : `Star ${project.name}`}
                      aria-pressed={project.favorite}
                      title={project.favorite ? 'Remove from favorites' : 'Add to favorites'}
                      onClick={() => void toggleFavorite(project)}
                    >
                      <Star size={14} fill={project.favorite ? 'currentColor' : 'none'} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn--sm"
                      aria-label={`Duplicate ${project.name}`}
                      title="Duplicate"
                      onClick={() => void duplicate(project)}
                    >
                      <Copy size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn--sm"
                      aria-label={`Rename ${project.name}`}
                      title="Rename"
                      onClick={() => {
                        setRenaming(project);
                        setRenameValue(project.name);
                      }}
                    >
                      <Pencil size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn--sm icon-btn--danger"
                      aria-label={`Delete ${project.name}`}
                      title="Delete"
                      onClick={() => setDeleting(project)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(renaming)}
        onClose={() => setRenaming(null)}
        title="rename-project.app"
        meta="LOCAL ONLY"
        tone="lilac"
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setRenaming(null)}>
              CANCEL
            </button>
            <button type="submit" form="rename-project-form" className="btn btn--primary btn--sm" disabled={busy}>
              SAVE NAME
            </button>
          </>
        }
      >
        <form id="rename-project-form" className="stack" onSubmit={submitRename}>
          <div className="field">
            <label className="field__label" htmlFor="rename-project-input">
              Project name
            </label>
            <input
              id="rename-project-input"
              className="input"
              value={renameValue}
              maxLength={60}
              autoFocus
              onChange={(event) => setRenameValue(event.target.value)}
            />
            <p className="field__hint">Up to 60 characters. The file inside the project keeps its original name.</p>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="delete-project.app"
        meta="CANNOT BE UNDONE"
        tone="pink"
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setDeleting(null)}>
              KEEP IT
            </button>
            <button type="button" className="btn btn--danger btn--sm" disabled={busy} onClick={() => void confirmDelete()}>
              <Trash2 size={14} aria-hidden="true" /> DELETE PROJECT
            </button>
          </>
        }
      >
        <p className="modal-copy">
          Delete <strong>“{deleting?.name}”</strong> from this device? The SVG and its look go with it. Exports you already
          downloaded are not affected.
        </p>
      </Modal>
    </AccountShell>
  );
}

/* ─────────────────────────────────────────────────────────────
   /projects/exports
   ───────────────────────────────────────────────────────────── */

const FORMAT_TONE: Record<ExportFormat, 'mint' | 'pink' | 'yellow' | 'lilac'> = {
  GLB: 'mint',
  PNG: 'pink',
  MP4: 'yellow',
  WEBM: 'lilac',
};

function exportFileTitle(format: ExportFormat): string {
  switch (format) {
    case 'GLB':
      return '3D model · glTF binary';
    case 'PNG':
      return '4K still · 3840 × 3840';
    case 'MP4':
      return 'Motion loop · 1080p 60fps';
    case 'WEBM':
      return 'Motion loop · WebM fallback';
  }
}

export function ExportsPage() {
  usePageTitle('Exports');
  const navigate = useNavigate();
  const { plan: rawPlan, passExpiresAt, exportsUsed } = useSession(
    useShallow((s) => ({ plan: s.plan, passExpiresAt: s.passExpiresAt, exportsUsed: s.exportsUsed })),
  );
  const plan = effectivePlan(rawPlan, passExpiresAt);
  const [exports, setExports] = useState<ExportRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    await seedExports();
    const rows = await dbGetAll<ExportRecord>('exports');
    setExports([...rows].sort((a, b) => b.createdAt - a.createdAt));
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totalBytes = exports.reduce((sum, item) => sum + item.size, 0);
  const quotaMax = plan === 'free' ? 1 : 0;
  const quotaPct = plan === 'free' ? Math.min(100, (exportsUsed / 1) * 100) : 0;

  const reexport = (record: ExportRecord) => {
    const studio = useStudio.getState();
    const matched = PRESETS.find((preset) => preset.materialId === record.snapshot.materialId) ?? PRESETS[0];
    studio.applySnapshot(record.snapshot, matched.id);
    studio.setProjectName(record.projectName);
    studio.setProjectId(null);
    const session = useSession.getState();
    if (!canExportWithPlan(session.plan, session.exportsUsed, session.passExpiresAt)) {
      navigate('/studio?modal=paywall');
    } else {
      navigate('/studio?modal=export');
    }
  };

  const remove = async (record: ExportRecord) => {
    await dbDelete('exports', record.id);
    setExports((prev) => prev.filter((item) => item.id !== record.id));
    toast(`Removed ${record.fileName} from the log. Downloaded files are untouched.`, 'info');
  };

  return (
    <AccountShell
      title="Exports"
      eyebrow="YOUR WORKSPACE / EXPORTS"
      description="A local history of everything you rendered. Files live in your Downloads folder — this is the receipt, with a one-click reload back into the studio."
      aside={
        <Link to="/studio" className="btn btn--primary">
          <Download size={15} aria-hidden="true" /> EXPORT SOMETHING
        </Link>
      }
    >
      <div className="export-top">
        <OSWindow title="quota.meter" titleMeta={plan === 'free' ? 'FREE PLAN' : plan === 'pro' ? 'PRO PLAN' : '7-DAY PASS'} tone="yellow" className="export-quota">
          <div className="quota-meter__head">
            <span className="quota-meter__label">Exports used{plan === 'free' ? ' this plan' : ''}</span>
            <span className="quota-meter__value">
              {plan === 'free' ? `${exportsUsed} / 1` : 'UNLIMITED'}
            </span>
          </div>
          {plan === 'free' ? (
            <>
              <div className="quota-meter__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={quotaPct} aria-label="Free export allowance used">
                <div className={cn('quota-meter__fill', quotaPct >= 100 && 'is-full')} style={{ width: `${quotaPct}%` }} />
              </div>
              <p className="panel-note">
                {exportsUsed >= 1
                  ? 'Your free export is used. Pro and the 7-Day Launch Pass unlock unlimited GLB, PNG, and MP4 exports.'
                  : 'One finished file is on the house. The whole studio is yours to explore before you spend it.'}
              </p>
              <Link to="/pricing" className="btn btn--primary btn--sm">
                UNLOCK UNLIMITED EXPORTS
              </Link>
            </>
          ) : (
            <>
              <div className="quota-meter__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={100} aria-label="Unlimited exports">
                <div className="quota-meter__fill" style={{ width: '100%' }} />
              </div>
              <p className="panel-note">
                {plan === 'pro'
                  ? 'Pro is active on this device. Export as many GLB, 4K PNG, and 60fps MP4 loops as you like.'
                  : '7-Day Launch Pass is active on this device. Unlimited exports in every format until it expires.'}
              </p>
              <Link to="/settings/billing" className="btn btn--ghost btn--sm">
                MANAGE BILLING
              </Link>
            </>
          )}
        </OSWindow>

        <div className="export-stats">
          <div className="stat">
            <span className="stat__value">{exports.length}</span>
            <span className="stat__label">Files in log</span>
          </div>
          <div className="stat">
            <span className="stat__value">{formatBytes(totalBytes)}</span>
            <span className="stat__label">Total size</span>
          </div>
          <div className="stat">
            <span className="stat__value">
              {exports.filter((item) => item.format === 'MP4' || item.format === 'WEBM').length}
            </span>
            <span className="stat__label">Motion loops</span>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="library-loading" role="status">
          <span className="spinner" aria-hidden="true" /> Reading export log…
        </div>
      ) : exports.length === 0 ? (
        <div className="empty-state empty-state--window">
          <Download size={30} aria-hidden="true" />
          <span className="empty-state__title">No exports logged yet</span>
          <p className="empty-state__desc">
            Render a GLB, 4K PNG, or 60fps loop in the studio and this log will remember its settings so you can re-export
            in one click.
          </p>
          <Link to="/studio" className="btn btn--primary btn--sm">
            OPEN THE STUDIO
          </Link>
        </div>
      ) : (
        <OSWindow title="exports.log" titleMeta={`${exports.length} FILES · LOCAL`} tone="mint" noPadding className="export-log-window">
          <div className="export-table-wrap">
            <table className="export-table">
              <thead>
                <tr>
                  <th scope="col">File</th>
                  <th scope="col">Format</th>
                  <th scope="col">Project</th>
                  <th scope="col">Size</th>
                  <th scope="col">Created</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {exports.map((record) => (
                  <tr key={record.id}>
                    <td>
                      <div className="export-file-cell">
                        <span className="export-file-cell__name">{record.fileName}</span>
                        <small>{exportFileTitle(record.format)}</small>
                      </div>
                    </td>
                    <td>
                      <Pill tone={FORMAT_TONE[record.format]}>{record.format}</Pill>
                    </td>
                    <td>
                      <span className="export-project">{record.projectName}</span>
                    </td>
                    <td className="export-mono">{formatBytes(record.size)}</td>
                    <td className="export-mono" title={formatDateTime(record.createdAt)}>
                      {timeAgo(record.createdAt)}
                    </td>
                    <td>
                      <div className="export-row-actions">
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          title="Reload this project’s settings and open the export sheet"
                          onClick={() => reexport(record)}
                        >
                          <RotateCcw size={13} aria-hidden="true" /> RE-EXPORT
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn--sm icon-btn--danger"
                          aria-label={`Remove ${record.fileName} from log`}
                          title="Remove from log"
                          onClick={() => void remove(record)}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </OSWindow>
      )}
    </AccountShell>
  );
}

/* ─────────────────────────────────────────────────────────────
   /projects/presets
   ───────────────────────────────────────────────────────────── */

function presetSeed(preset: CustomPresetRecord): number {
  let hash = 0;
  for (let i = 0; i < preset.name.length; i += 1) hash = (hash * 31 + preset.name.charCodeAt(i)) % 997;
  return hash;
}

function presetLook(preset: CustomPresetRecord): LookSnapshot {
  return {
    materialId: preset.materialId,
    tuning: preset.tuning,
    lighting: preset.lighting,
    geometry: preset.geometry,
  };
}

export function SavedPresetsPage() {
  usePageTitle('Saved looks');
  const navigate = useNavigate();
  const plan = useSession((s) => s.plan);
  const [presets, setPresets] = useState<CustomPresetRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    await seedCustomPresets();
    const rows = await dbGetAll<CustomPresetRecord>('presets');
    setPresets([...rows].sort((a, b) => b.updatedAt - a.updatedAt));
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const applyLook = (preset: CustomPresetRecord) => {
    const studio = useStudio.getState();
    studio.applyLook(presetLook(preset));
    studio.setActiveTool('select');
    navigate('/studio?panel=materials');
  };

  const copyLook = async (preset: CustomPresetRecord) => {
    const url = `${window.location.origin}/studio?look=${encodeLook(presetLook(preset))}`;
    const ok = await copyText(url);
    toast(ok ? `Look link copied for “${preset.name}”.` : 'Clipboard blocked.', ok ? 'success' : 'error');
  };

  const deletePreset = async (preset: CustomPresetRecord) => {
    await dbDelete('presets', preset.id);
    setPresets((prev) => prev.filter((item) => item.id !== preset.id));
    toast(`Deleted “${preset.name}”.`, 'info');
  };

  const customCount = presets.filter((item) => item.id.startsWith('custom_')).length;

  return (
    <AccountShell
      title="Saved looks"
      eyebrow="YOUR WORKSPACE / SAVED LOOKS"
      description="Finishes you tuned and kept. Apply one to the current draft, share it as a link, or clear space for a new experiment."
      aside={
        <Link to="/studio?panel=materials" className="btn btn--primary">
          SAVE A NEW LOOK
        </Link>
      }
    >
      <div className="saved-note">
        <Pill tone={plan === 'free' ? 'yellow' : 'mint'}>{plan === 'free' ? 'FREE · 1 CUSTOM LOOK' : 'UNLIMITED SAVED LOOKS'}</Pill>
        <span className="panel-note">
          {plan === 'free'
            ? `You’ve saved ${customCount} of 1 custom look${customCount === 1 && presets.length > 1 ? ' (the other cards are demo presets)' : ''}. Saving another unlocks with Pro.`
            : 'Your library is unlimited. Saved looks live in this browser’s local database.'}
        </span>
      </div>

      {loading ? (
        <div className="library-loading" role="status">
          <span className="spinner" aria-hidden="true" /> Reading saved looks…
        </div>
      ) : presets.length === 0 ? (
        <div className="empty-state empty-state--window">
          <FolderOpen size={30} aria-hidden="true" />
          <span className="empty-state__title">No saved looks yet</span>
          <p className="empty-state__desc">
            In the studio, open the Finish panel and choose “Save current look”. It will land here with its material, light,
            and form.
          </p>
          <Link to="/studio?panel=materials" className="btn btn--primary btn--sm">
            OPEN FINISH PANEL
          </Link>
        </div>
      ) : (
        <div className="saved-grid">
          {presets.map((preset) => {
            const material = getMaterial(preset.materialId);
            const seed = presetSeed(preset);
            return (
              <article key={preset.id} className="saved-card">
                <div className="saved-card__art">
                  <PosterArt
                    kind={seed % 3 === 0 ? 'ring' : seed % 3 === 1 ? 'burst' : 'word'}
                    label={seed % 3 === 2 ? (preset.name.split(' ')[0] || 'LOOK').toUpperCase().slice(0, 6) : 'LOOK'}
                    sub={material.name.toUpperCase()}
                    theme={seed % 13}
                    showSticker={false}
                  />
                  <span className="saved-card__ball" style={{ background: swatchGradient(material) }} aria-hidden="true" />
                </div>
                <div className="saved-card__body">
                  <div className="saved-card__head">
                    <h3>{preset.name}</h3>
                    {preset.id.startsWith('custom_') ? <Pill tone="mint">YOURS</Pill> : <Pill tone="cream">DEMO</Pill>}
                  </div>
                  <p className="saved-card__meta">
                    {material.name} · R {preset.tuning.roughness.toFixed(2)} · M {preset.tuning.metalness.toFixed(2)} · C{' '}
                    {preset.tuning.clearcoat.toFixed(2)}
                  </p>
                  <p className="saved-card__meta">
                    Depth {preset.geometry.depth} · Bevel {preset.geometry.bevel} · Puff {preset.geometry.puff} ·{' '}
                    {preset.lighting.temp} lights · {preset.lighting.tone === 'agx' ? 'AgX' : 'Neutral'}
                  </p>
                  <div className="saved-card__actions">
                    <button type="button" className="btn btn--primary btn--sm" onClick={() => applyLook(preset)}>
                      APPLY IN STUDIO
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn--sm"
                      aria-label={`Copy link for ${preset.name}`}
                      title="Copy shareable look link"
                      onClick={() => void copyLook(preset)}
                    >
                      <Copy size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn--sm icon-btn--danger"
                      aria-label={`Delete ${preset.name}`}
                      title="Delete saved look"
                      onClick={() => void deletePreset(preset)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </AccountShell>
  );
}

