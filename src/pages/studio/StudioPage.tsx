import { useShallow } from 'zustand/react/shallow';
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  Box,
  Camera,
  Circle,
  Diamond,
  Download,
  Film,
  Keyboard,
  Layers,
  Lightbulb,
  MousePointer2,
  MoveVertical,
  Palette,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
  Save,
  Share2,
  Sparkles,
  Upload,
  X,
  type LucideIcon,
} from 'lucide-react';
import { PeahenMark } from '../../components/brand/PeahenMark';
import { Svg3DViewport } from '../../components/three/Svg3DViewport';
import { GlobalDropOverlay } from '../../components/chrome/GlobalDropOverlay';
import {
  CameraPanel,
  LayersPanel,
  LightingPanel,
  MaterialsPanel,
  MotionPanel,
  StyleBarPanel,
} from '../../components/studio/panels';
import {
  ExportModal,
  ExportProgressModal,
  PaywallModal,
  ShortcutsModal,
  SvgRepairModal,
  type ExportJob,
  type ExportOptions,
} from '../../components/studio/modals';
import { useStudio } from '../../store/useStudio';
import { canExportWithPlan, effectivePlan, useSession } from '../../store/useSession';
import { api, MOCK_AUTH, getApiToken } from '../../lib/api';
import { usePreferences } from '../../store/usePreferences';
import { toast } from '../../store/useToast';
import { usePageTitle } from '../../lib/hooks';
import { closeOpenContours, inspectSvg, readFileAsText } from '../../lib/svg';
import { PRESET_MAP, getPreset } from '../../lib/presets';
import { dbGetAll, saveNewExport, type ProjectRecord } from '../../lib/db';
import { runExport } from '../../lib/exporters';
import type { NihcasScene } from '../../lib/three/NihcasScene';
import type {
  ModalKey,
  ModelStats,
  PanelKey,
  StudioSnapshot,
  StudioTool,
} from '../../lib/studioTypes';
import {
  baseName,
  clamp,
  cn,
  copyText,
  decodeLook,
  downloadBlob,
  encodeLook,
  uid,
} from '../../lib/utils';

const PANEL_ORDER: PanelKey[] = ['layers', 'materials', 'lighting', 'camera', 'motion', 'ai'];

const PANELS: Record<PanelKey, { label: string; short: string; icon: LucideIcon }> = {
  layers: { label: 'Layers', short: 'Layers', icon: Layers },
  materials: { label: 'Materials & form', short: 'Finish', icon: Palette },
  lighting: { label: 'Lighting rig', short: 'Light', icon: Lightbulb },
  camera: { label: 'Camera', short: 'Camera', icon: Camera },
  motion: { label: 'Motion loop', short: 'Motion', icon: Film },
  ai: { label: 'AI Style Bar', short: 'Style', icon: Sparkles },
};

const TOOLS: Array<{ id: StudioTool; label: string; hint: string; icon: LucideIcon }> = [
  { id: 'select', label: 'Select', hint: 'Orbit and inspect', icon: MousePointer2 },
  { id: 'extrude', label: 'Extrude', hint: 'Drag Depth in Materials', icon: MoveVertical },
  { id: 'bevel', label: 'Bevel', hint: 'Round the edges', icon: Diamond },
  { id: 'inflate', label: 'Inflate', hint: 'Puff the surface', icon: Circle },
  { id: 'camera', label: 'Camera', hint: 'Angles, lens, framing', icon: Camera },
];

const MODAL_KEYS: ModalKey[] = ['export', 'export-progress', 'paywall', 'svg-repair', 'shortcuts'];

function parsePanel(value: string | null): PanelKey {
  return value && (PANEL_ORDER as string[]).includes(value) ? (value as PanelKey) : 'materials';
}

function parseModal(value: string | null): ModalKey | null {
  return value && (MODAL_KEYS as string[]).includes(value) ? (value as ModalKey) : null;
}

const DEFAULT_EXPORT_OPTIONS: ExportOptions = { format: 'GLB', transparent: true, compress: true };

export default function StudioPage() {
  usePageTitle('Studio');

  const [searchParams, setSearchParams] = useSearchParams();
  const [ui, setUiState] = useState<{ panel: PanelKey; modal: ModalKey | null }>(() => ({
    panel: parsePanel(searchParams.get('panel')),
    modal: parseModal(searchParams.get('modal')),
  }));
  const [trayOpen, setTrayOpen] = useState(() => {
    if (!searchParams.get('panel')) return false;
    return typeof window !== 'undefined' && window.matchMedia('(max-width: 1180px)').matches;
  });
  const [wireframe, setWireframe] = useState(false);
  const [stats, setStats] = useState<ModelStats | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [exportOptions, setExportOptions] = useState<ExportOptions>(DEFAULT_EXPORT_OPTIONS);
  const [job, setJob] = useState<ExportJob>({ status: 'idle', format: 'GLB', fileName: '', progress: 0 });

  const sceneRef = useRef<NihcasScene | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bootRef = useRef<{ key: string; projectId: string | null; projectApplied: boolean } | null>(null);
  const uiRef = useRef(ui);
  uiRef.current = ui;

  // Studio state
  const projectName = useStudio((state) => state.projectName);
  const svg = useStudio((state) => state.svg);
  const materialId = useStudio((state) => state.materialId);
  const { tuning, lighting, geometry, camera, motion, layers } = useStudio(
    useShallow((state) => ({
      tuning: state.tuning,
      lighting: state.lighting,
      geometry: state.geometry,
      camera: state.camera,
      motion: state.motion,
      layers: state.layers,
    })),
  );
  const simplifyCurves = useStudio((state) => state.simplifyCurves);
  const repairWinding = useStudio((state) => state.repairWinding);
  const activeTool = useStudio((state) => state.activeTool);

  const { plan: rawPlan, passExpiresAt, exportsUsed, recordExport } = useSession(
    useShallow((s) => ({ plan: s.plan, passExpiresAt: s.passExpiresAt, exportsUsed: s.exportsUsed, recordExport: s.recordExport })),
  );
  const plan = effectivePlan(rawPlan, passExpiresAt);
  const viewportTheme = usePreferences((state) => state.viewportTheme);

  /* ── URL state (panel + modal) ─────────────────────────────────────────── */

  const updateUi = useCallback(
    (patch: Partial<{ panel: PanelKey; modal: ModalKey | null }>) => {
      const next = { ...uiRef.current, ...patch };
      uiRef.current = next;
      setUiState(next);
      setSearchParams(
        (prev) => {
          const params = new URLSearchParams(prev);
          if (next.panel === 'materials') params.delete('panel');
          else params.set('panel', next.panel);
          if (next.modal) params.set('modal', next.modal);
          else params.delete('modal');
          return params;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const choosePanel = useCallback(
    (panel: PanelKey) => {
      updateUi({ panel });
      // On tablet/phone the inspector is a drawer: reveal it when a panel is requested.
      if (window.matchMedia('(max-width: 1180px)').matches) setTrayOpen(true);
    },
    [updateUi],
  );

  const closeModal = useCallback(() => updateUi({ modal: null }), [updateUi]);

  /* ── Apply incoming preset / shared look / project ─────────────────────── */

  useEffect(() => {
    const projectId = searchParams.get('project');
    const presetId = searchParams.get('preset');
    const lookParam = searchParams.get('look');
    const key = `${presetId ?? ''}|${lookParam ?? ''}|${projectId ?? ''}`;

    if (!bootRef.current || bootRef.current.key !== key) {
      const studio = useStudio.getState();
      if (presetId && PRESET_MAP[presetId]) {
        studio.applyPreset(presetId);
        studio.setActiveTool('select');
        toast(`Look applied — ${getPreset(presetId).name}`, 'success');
      }
      if (lookParam) {
        const look = decodeLook(lookParam);
        if (look) {
          studio.applyLook(look, 'shared');
          toast('Shared look loaded into the studio.', 'success');
        } else {
          toast('That shared look link is damaged. Using the current look instead.', 'error');
        }
      }
      bootRef.current = { key, projectId: projectId || null, projectApplied: false };
    }

    const boot = bootRef.current;
    if (!boot.projectId || boot.projectApplied) return;

    let cancelled = false;
    void (async () => {
      const projects = await dbGetAll<ProjectRecord>('projects');
      if (cancelled) return;
      boot.projectApplied = true;
      const found = projects.find((item) => item.id === boot.projectId);
      if (found) {
        const studio = useStudio.getState();
        studio.applySnapshot(found.snapshot, found.presetId);
        studio.setProjectName(found.name);
        studio.setProjectId(found.id);
      } else {
        toast('That project was not found on this device.', 'error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  /* ── Diagnostics + live render inputs ──────────────────────────────────── */

  const diagnostics = useMemo(() => inspectSvg(svg).diagnostics, [svg]);
  const renderSvg = useMemo(() => (repairWinding ? closeOpenContours(svg) : svg), [svg, repairWinding]);
  const effectiveGeometry = useMemo(
    () => ({ ...geometry, curveSegments: simplifyCurves ? 5 : geometry.curveSegments }),
    [geometry, simplifyCurves],
  );
  const warningCount = diagnostics.warnings.filter((warning) => warning.severity !== 'info').length;

  /* ── Saving / importing / sharing ──────────────────────────────────────── */

  const buildSnapshot = (): StudioSnapshot => {
    const state = useStudio.getState();
    return {
      svg: state.svg,
      svgName: state.svgName,
      materialId: state.materialId,
      tuning: { ...state.tuning },
      lighting: { ...state.lighting },
      geometry: { ...state.geometry },
    };
  };

  const saveProject = useCallback(async () => {
    const state = useStudio.getState();
    try {
      const projects = await dbGetAll<ProjectRecord>('projects');
      const existing = state.projectId ? projects.find((item) => item.id === state.projectId) : undefined;
      const id = existing?.id ?? state.projectId ?? uid('prj');
      const record: ProjectRecord = {
        id,
        name: state.projectName.trim() || 'Untitled study',
        createdAt: existing?.createdAt ?? Date.now(),
        updatedAt: Date.now(),
        favorite: existing?.favorite ?? false,
        presetId: existing?.presetId ?? 'bubblegum-chrome',
        snapshot: buildSnapshot(),
      };
      const { dbPut } = await import('../../lib/db');
      await dbPut('projects', record);
      state.setProjectId(id);
      setSavedAt(Date.now());
      toast(`Saved “${record.name}” to this device.`, 'success');
    } catch {
      toast('Could not save. Local storage may be full or blocked.', 'error');
    }
  }, []);

  const shareLook = useCallback(async () => {
    const state = useStudio.getState();
    const look = {
      materialId: state.materialId,
      tuning: state.tuning,
      lighting: state.lighting,
      geometry: state.geometry,
    };
    const url = `${window.location.origin}/studio?look=${encodeLook(look)}`;
    try {
      window.history.replaceState(null, '', url);
    } catch {
      // history is best-effort; the copied link still works
    }
    const ok = await copyText(url);
    toast(
      ok ? 'Look link copied. It carries finish, lighting, and form — not the cloud.' : 'Could not reach the clipboard. The look is in the address bar.',
      ok ? 'success' : 'info',
    );
  }, []);

  const applyImportedSvg = useCallback((input: { svg: string; name: string }, source: 'upload' | 'starter' = 'upload') => {
    const studio = useStudio.getState();
    studio.setSvg(input.svg, input.name, source);
    studio.setProjectName(input.name.replace(/\.svg$/i, '').replace(/[_-]+/g, ' ') || 'Imported study');
    studio.setProjectId(null);
    setSavedAt(null);
  }, []);

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.svg') && file.type !== 'image/svg+xml') {
      toast('That is not an SVG. Export your artwork as .svg and try again.', 'error');
      return;
    }
    try {
      const text = await readFileAsText(file);
      const result = inspectSvg(text);
      if (!result.diagnostics.ok) {
        toast(result.diagnostics.error ?? 'That SVG has no shapes NIHCAS can extrude.', 'error');
        return;
      }
      applyImportedSvg({ svg: result.svg, name: file.name });
      toast(`Imported ${file.name}.`, 'success');
      if (result.diagnostics.warnings.some((warning) => warning.severity !== 'info')) {
        updateUi({ modal: 'svg-repair' });
      }
    } catch {
      toast('Could not read that file. Try again.', 'error');
    }
  };

  /* ── Export flow ───────────────────────────────────────────────────────── */

  const base = baseName(projectName || 'nihcas').toLowerCase();
  const predictedFileName =
    exportOptions.format === 'GLB' ? `${base}.glb` : exportOptions.format === 'PNG' ? `${base}_4k.png` : `${base}_loop.mp4`;

  const requestExport = useCallback(async () => {
    const session = useSession.getState();

    // Backend-enforced export gate when a real backend is configured. Falls
    // back to the local gate if the backend is unreachable or no token exists,
    // so the studio keeps working offline and during outages.
    if (!MOCK_AUTH) {
      const token = getApiToken();
      if (token) {
        try {
          const authorized = await api.authorizeExport(token, exportOptions.format);
          if (!authorized.authorized) {
            updateUi({ modal: 'paywall' });
            return;
          }
        } catch {
          // fall through to the local gate below
        }
      }
    }

    if (!canExportWithPlan(session.plan, session.exportsUsed, session.passExpiresAt)) {
      updateUi({ modal: 'paywall' });
      return;
    }
    if (!sceneRef.current) {
      toast('The viewport is still waking up. Try again in a second.', 'info');
      return;
    }
    updateUi({ modal: 'export' });
  }, [updateUi]);

  const startExport = useCallback(async () => {
    const scene = sceneRef.current;
    if (!scene) {
      toast('The viewport is still waking up. Try again in a second.', 'info');
      return;
    }
    const state = useStudio.getState();
    const options = exportOptions;
    const safeBase = baseName(state.projectName || 'nihcas').toLowerCase();
    const predicted =
      options.format === 'GLB' ? `${safeBase}.glb` : options.format === 'PNG' ? `${safeBase}_4k.png` : `${safeBase}_loop.mp4`;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    updateUi({ modal: 'export-progress' });
    setJob({ status: 'running', format: options.format, fileName: predicted, progress: 0 });

    try {
      const result = await runExport({
        scene,
        format: options.format,
        baseName: safeBase,
        transparent: options.transparent,
        compress: options.compress,
        signal: controller.signal,
        onProgress: (progress) => {
          setJob((prev) =>
            prev.status === 'running'
              ? {
                  ...prev,
                  progress: progress.progress,
                  frame: progress.frame ?? prev.frame,
                  totalFrames: progress.totalFrames ?? prev.totalFrames,
                  etaSeconds: progress.etaSeconds,
                }
              : prev,
          );
        },
      });
      downloadBlob(result.blob, result.fileName);
      const snapshot = buildSnapshot();
      try {
        await saveNewExport({
          fileName: result.fileName,
          format: result.format,
          size: result.blob.size,
          projectName: state.projectName.trim() || 'Untitled study',
          snapshot,
        });
      } catch {
        toast('Exported, but the local export log could not be written.', 'info');
      }
      useSession.getState().recordExport();
      setJob({
        status: 'done',
        format: result.format,
        fileName: result.fileName,
        progress: 1,
        result: { blob: result.blob, size: result.blob.size, fileName: result.fileName, format: result.format },
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setJob({ status: 'idle', format: options.format, fileName: predicted, progress: 0 });
        updateUi({ modal: null });
        toast('Export cancelled. Nothing was charged.', 'info');
        return;
      }
      console.warn('NIHCAS export failed:', error);
      setJob((prev) => ({
        ...prev,
        status: 'error',
        error: error instanceof Error ? error.message : 'The export did not finish.',
      }));
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  }, [exportOptions, updateUi]);

  const cancelExport = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const closeProgress = useCallback(() => {
    if (job.status === 'running') {
      abortRef.current?.abort();
      return;
    }
    updateUi({ modal: null });
  }, [job.status, updateUi]);

  const downloadAgain = useCallback(() => {
    if (job.result) downloadBlob(job.result.blob, job.result.fileName);
  }, [job.result]);

  /* ── Tools & motion helpers ────────────────────────────────────────────── */

  const chooseTool = useCallback(
    (tool: StudioTool) => {
      const studio = useStudio.getState();
      studio.setActiveTool(tool);
      if (tool === 'extrude' || tool === 'bevel' || tool === 'inflate') {
        choosePanel('materials');
      } else if (tool === 'camera') {
        choosePanel('camera');
      }
    },
    [choosePanel],
  );

  const togglePlay = useCallback(() => {
    const current = useStudio.getState().motion;
    if (current.type === 'none') return;
    useStudio.getState().setMotion({ playing: !current.playing });
  }, []);

  const resetCamera = useCallback(() => {
    sceneRef.current?.resetCamera();
    toast('Camera reset to the current preset.', 'info');
  }, []);

  const handleReady = useCallback((scene: NihcasScene) => {
    sceneRef.current = scene;
  }, []);

  /* ── Keyboard shortcuts ────────────────────────────────────────────────── */

  const shortcutsRef = useRef<(event: KeyboardEvent) => void>(() => undefined);
  shortcutsRef.current = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    const mod = event.metaKey || event.ctrlKey;
    const key = event.key.toLowerCase();

    if (mod && key === 'e') {
      event.preventDefault();
      if (!uiRef.current.modal) requestExport();
      return;
    }
    if (mod && key === 's') {
      event.preventDefault();
      void saveProject();
      return;
    }
    if (mod || event.altKey) return;
    // While a modal is open, let the modal own the keyboard.
    if (uiRef.current.modal) return;
    if (event.key === 'Escape') {
      setTrayOpen(false);
      return;
    }
    if (event.key === ' ') {
      event.preventDefault();
      togglePlay();
      return;
    }
    if (key === 'r') {
      resetCamera();
      return;
    }
    if (event.key === '?') {
      event.preventDefault();
      updateUi({ modal: 'shortcuts' });
      return;
    }
    const index = Number(event.key);
    if (Number.isInteger(index) && index >= 1 && index <= PANEL_ORDER.length) {
      choosePanel(PANEL_ORDER[index - 1]);
    }
  };

  useEffect(() => {
    const handler = (event: KeyboardEvent) => shortcutsRef.current(event);
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Abort any running export if the studio unmounts.
  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  /* ── Render ────────────────────────────────────────────────────────────── */

  const activeToolDef = TOOLS.find((tool) => tool.id === activeTool) ?? TOOLS[0];
  const activePanel = PANELS[ui.panel];
  const runningJob = job.status === 'running';

  return (
    <div id="main" className="studio">
      <header className="studio__bar">
        <div className="studio__bar-left">
          <Link to="/studio/new" className="studio__logo" aria-label="New project chooser" title="New project chooser">
            <PeahenMark size={24} />
          </Link>
          <span className="studio__crumb">STUDIO</span>
          <input
            className="studio__name"
            aria-label="Project name"
            value={projectName}
            maxLength={48}
            spellCheck={false}
            style={{ width: `${clamp(projectName.length + 2, 11, 34)}ch` }}
            onChange={(event) => {
              useStudio.getState().setProjectName(event.target.value);
              setSavedAt(null);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
            }}
          />
          <span className={cn('studio__saved', Boolean(savedAt) && 'is-saved')}>
            {savedAt ? 'SAVED' : 'LOCAL DRAFT'}
          </span>
        </div>

        <div className="studio__bar-right">
          <input
            ref={fileInputRef}
            type="file"
            accept=".svg,image/svg+xml"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              void handleImportFile(file);
            }}
          />
          <button
            type="button"
            className="studio-btn studio-btn--diagnose studio-hide-md"
            title="SVG diagnostics & repair"
            onClick={() => updateUi({ modal: 'svg-repair' })}
          >
            <Activity size={15} aria-hidden="true" />
            <span className="studio-btn__label">DIAGNOSE</span>
            {warningCount > 0 && <span className="studio-btn__badge">{warningCount}</span>}
          </button>
          <button
            type="button"
            className="studio-btn studio-hide-sm"
            title="Import a different SVG"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} aria-hidden="true" />
            <span className="studio-btn__label">IMPORT</span>
          </button>
          <button type="button" className="studio-btn" title="Save project (⌘S / Ctrl+S)" onClick={() => void saveProject()}>
            <Save size={15} aria-hidden="true" />
            <span className="studio-btn__label">SAVE</span>
          </button>
          <button
            type="button"
            className="studio-btn studio-hide-md"
            title="Copy a shareable look link"
            onClick={() => void shareLook()}
          >
            <Share2 size={15} aria-hidden="true" />
            <span className="studio-btn__label">SHARE LOOK</span>
          </button>
          <button
            type="button"
            className="studio-btn studio-hide-md"
            title="Keyboard shortcuts (?)"
            aria-label="Keyboard shortcuts"
            onClick={() => updateUi({ modal: 'shortcuts' })}
          >
            <Keyboard size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="studio-btn studio__tray-toggle"
            aria-label="Open inspector panels"
            aria-expanded={trayOpen}
            onClick={() => setTrayOpen((open) => !open)}
          >
            <PanelRightOpen size={15} aria-hidden="true" />
            <span className="studio-btn__label">PANELS</span>
          </button>
          <button type="button" className="btn btn--primary btn--sm studio__export" onClick={requestExport}>
            <Download size={15} aria-hidden="true" />
            EXPORT
          </button>
        </div>
      </header>

      <div className="studio__body">
        <aside className="studio__rail" aria-label="Studio tools">
          {TOOLS.map((tool) => (
            <button
              key={tool.id}
              type="button"
              className={cn('rail-btn', activeTool === tool.id && 'is-active')}
              aria-pressed={activeTool === tool.id}
              title={`${tool.label} — ${tool.hint}`}
              onClick={() => chooseTool(tool.id)}
            >
              <tool.icon size={19} aria-hidden="true" />
              <span className="rail-btn__label">{tool.label}</span>
            </button>
          ))}
        </aside>

        <section className="studio__stage" aria-label="3D stage">
          <Svg3DViewport
            svg={renderSvg}
            geometry={effectiveGeometry}
            materialId={materialId}
            tuning={tuning}
            wireframe={wireframe}
            lighting={lighting}
            motion={motion}
            camera={camera}
            layers={layers}
            guide={camera.guide}
            stage={viewportTheme}
            showGround
            className="studio__viewport"
            ariaLabel="3D stage — drag to orbit, scroll to zoom"
            onStats={setStats}
            onReady={handleReady}
          >
            <div className="stage-overlay stage-overlay--tl">
              <span className="stage-chip stage-chip--live">
                <span className="stage-chip__dot" aria-hidden="true" /> LIVE WEBGL2 · 60FPS
              </span>
              <span className="stage-chip">
                {stats
                  ? `${stats.triangles.toLocaleString('en-US')} TRI · ${stats.layers.length} ${stats.layers.length === 1 ? 'LAYER' : 'LAYERS'}`
                  : 'COMPILING MESH…'}
              </span>
              <div className="stage-microbar__dots" role="group" aria-label="Stage backdrop">
                {(['violet', 'obsidian', 'light'] as const).map((theme) => (
                  <button
                    key={theme}
                    type="button"
                    className={cn('stage-microbar__dot', viewportTheme === theme && 'is-active')}
                    style={{
                      background:
                        theme === 'violet'
                          ? 'linear-gradient(135deg, #7a3cff, #1a0d2e)'
                          : theme === 'obsidian'
                            ? 'linear-gradient(135deg, #3a235c, #0b0712)'
                            : 'linear-gradient(135deg, #f4efff, #e6dcfa)',
                    }}
                    aria-label={`Backdrop ${theme}`}
                    aria-pressed={viewportTheme === theme}
                    title={`Backdrop: ${theme}`}
                    onClick={() => usePreferences.getState().setViewportTheme(theme)}
                  />
                ))}
              </div>
            </div>

            <div className="stage-overlay stage-overlay--tr">
              <button
                type="button"
                className={cn('stage-btn', wireframe && 'is-active')}
                aria-pressed={wireframe}
                title="Toggle wireframe"
                onClick={() => setWireframe((value) => !value)}
              >
                <Box size={16} aria-hidden="true" />
                <span>WIREFRAME</span>
              </button>
              <button type="button" className="stage-btn" title="Reset camera (R)" onClick={resetCamera}>
                <RotateCcw size={15} aria-hidden="true" />
                <span>Reset Cam (R)</span>
              </button>
            </div>

            {activeTool !== 'select' && (
              <div className="stage-tool-hint" role="status">
                <strong>{activeToolDef.label.toUpperCase()} TOOL</strong>
                <span>{activeToolDef.hint}</span>
                <button type="button" className="mini-link" onClick={() => useStudio.getState().setActiveTool('select')}>
                  DONE
                </button>
              </div>
            )}

            <div className="stage-overlay stage-overlay--bottom">
              <button
                type="button"
                className="stage-transport"
                disabled={motion.type === 'none'}
                aria-label={motion.playing ? 'Pause motion loop' : 'Play motion loop'}
                title="Play / pause loop (Space)"
                onClick={togglePlay}
              >
                {motion.playing && motion.type !== 'none' ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
                <span className="stage-transport__label">
                  {motion.type === 'none'
                    ? 'STILL'
                    : `${motion.type === 'spinBob' ? 'SPIN + BOB' : motion.type.toUpperCase()} · ${motion.duration.toFixed(1)}S`}{' '}
                  · {motion.playing ? 'Pause' : 'Play'} (Space)
                </span>
              </button>
              <span className="stage-hint-text">DRAG TO ORBIT · SCROLL TO ZOOM</span>
            </div>
          </Svg3DViewport>
        </section>

        <div
          className={cn('studio__tray-backdrop', trayOpen && 'is-open')}
          aria-hidden="true"
          onClick={() => setTrayOpen(false)}
        />

        <aside className={cn('studio__inspector', trayOpen && 'is-open')} aria-label="Inspector">
          <div className="inspector__head">
            <div>
              <span className="inspector__eyebrow">INSPECTOR</span>
              <strong className="inspector__title">{activePanel.label}</strong>
            </div>
            <button
              type="button"
              className="inspector__close"
              aria-label="Close inspector"
              onClick={() => setTrayOpen(false)}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>

          <div className="inspector__tabs" role="tablist" aria-label="Inspector panels">
            {PANEL_ORDER.map((key, index) => {
              const meta = PANELS[key];
              const active = ui.panel === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  id={`tab-${key}`}
                  aria-selected={active}
                  aria-controls={`panel-${key}`}
                  tabIndex={active ? 0 : -1}
                  className={cn('inspector__tab', active && 'is-active')}
                  title={`${meta.label} (${index + 1})`}
                  onClick={() => choosePanel(key)}
                >
                  <meta.icon size={16} aria-hidden="true" />
                  <span>{meta.short}</span>
                </button>
              );
            })}
          </div>

          <div
            className="inspector__body"
            role="tabpanel"
            id={`panel-${ui.panel}`}
            aria-labelledby={`tab-${ui.panel}`}
            tabIndex={0}
          >
            {ui.panel === 'layers' && <LayersPanel stats={stats} />}
            {ui.panel === 'materials' && <MaterialsPanel onRequirePro={() => updateUi({ modal: 'paywall' })} />}
            {ui.panel === 'lighting' && <LightingPanel />}
            {ui.panel === 'camera' && <CameraPanel />}
            {ui.panel === 'motion' && <MotionPanel />}
            {ui.panel === 'ai' && <StyleBarPanel />}
          </div>

          <footer className="inspector__foot">
            <span>
              {plan === 'free'
                ? `${Math.max(0, 1 - exportsUsed)}/1 free exports left`
                : plan === 'pro'
                  ? 'PRO · UNLIMITED EXPORTS'
                  : '7-DAY PASS ACTIVE'}
            </span>
            <button
              type="button"
              className="mini-link"
              onClick={() => updateUi({ modal: 'shortcuts' })}
            >
              SHORTCUTS ?
            </button>
          </footer>
        </aside>
      </div>

      <ExportModal
        open={ui.modal === 'export'}
        onClose={closeModal}
        options={exportOptions}
        onChange={(patch) => setExportOptions((prev) => ({ ...prev, ...patch }))}
        fileName={predictedFileName}
        plan={plan}
        exportsUsed={exportsUsed}
        motion={motion}
        triangles={stats?.triangles ?? 0}
        onStart={() => void startExport()}
      />

      <ExportProgressModal
        open={ui.modal === 'export-progress'}
        job={job}
        onCancel={cancelExport}
        onClose={closeProgress}
        onDownloadAgain={downloadAgain}
        onRetry={() => void startExport()}
      />

      <PaywallModal
        open={ui.modal === 'paywall'}
        onClose={closeModal}
        plan={plan}
        exportsUsed={exportsUsed}
      />

      <SvgRepairModal
        open={ui.modal === 'svg-repair'}
        onClose={closeModal}
        fileName={useStudio.getState().svgName}
        diagnostics={diagnostics}
        simplifyCurves={simplifyCurves}
        onSimplifyCurves={(value) => useStudio.getState().setSimplifyCurves(value)}
        repairWinding={repairWinding}
        onRepairWinding={(value) => useStudio.getState().setRepairWinding(value)}
        onReplace={(input) => {
          applyImportedSvg(input);
          toast(`Replaced with ${input.name}.`, 'success');
        }}
      />

      <ShortcutsModal open={ui.modal === 'shortcuts'} onClose={closeModal} />

      {runningJob && (
        <span className="sr-only" role="status">
          Exporting {job.fileName}: {Math.round(job.progress * 100)} percent
        </span>
      )}
        <GlobalDropOverlay onDrop={handleImportFile} />
      </div>
    </div>
  );
}
