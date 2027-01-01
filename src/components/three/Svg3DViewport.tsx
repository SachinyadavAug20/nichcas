import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { NihcasScene, GUIDE_RATIOS } from '../../lib/three/NihcasScene';
import {
  DEFAULT_CAMERA,
  DEFAULT_GEOMETRY,
  DEFAULT_LIGHTING,
  DEFAULT_MOTION,
  DEFAULT_TUNING,
  type AspectGuide,
  type CameraSettings,
  type GeometryOptions,
  type LayerOverride,
  type LightingSettings,
  type MaterialTuning,
  type ModelStats,
  type MotionSettings,
} from '../../lib/studioTypes';
import { cn } from '../../lib/utils';
import { PeahenMark } from '../brand/PeahenMark';
import { RotateCcw } from 'lucide-react';

export type StageTheme = 'violet' | 'obsidian' | 'light' | 'lilac' | 'ink';

export interface Svg3DViewportProps {
  svg: string;
  geometry?: GeometryOptions;
  materialId?: string;
  tuning?: MaterialTuning;
  wireframe?: boolean;
  lighting?: LightingSettings;
  motion?: MotionSettings;
  camera?: CameraSettings;
  layers?: Record<number, LayerOverride>;
  interactive?: boolean;
  autoRotate?: boolean;
  showGround?: boolean;
  guide?: AspectGuide;
  stage?: StageTheme;
  className?: string;
  children?: ReactNode;
  onStats?: (stats: ModelStats) => void;
  onReady?: (scene: NihcasScene) => void;
  ariaLabel?: string;
}

const RATIO_VALUES: Record<AspectGuide, number> = {
  none: 1,
  '16:9': GUIDE_RATIOS['16:9'],
  '1:1': 1,
  '9:16': GUIDE_RATIOS['9:16'],
  '4:5': GUIDE_RATIOS['4:5'],
};

export function Svg3DViewport({
  svg,
  geometry = DEFAULT_GEOMETRY,
  materialId = 'bubblegum-chrome',
  tuning = DEFAULT_TUNING,
  wireframe = false,
  lighting = DEFAULT_LIGHTING,
  motion = DEFAULT_MOTION,
  camera = DEFAULT_CAMERA,
  layers,
  interactive = true,
  autoRotate = false,
  showGround = true,
  guide = 'none',
  stage = 'violet',
  className,
  children,
  onStats,
  onReady,
  ariaLabel = 'Interactive 3D preview',
}: Svg3DViewportProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<NihcasScene | null>(null);
  const [generation, setGeneration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [lost, setLost] = useState(false);

  // Keep the newest callbacks without forcing the WebGL scene to rebuild.
  const onStatsRef = useRef(onStats);
  const onReadyRef = useRef(onReady);
  onStatsRef.current = onStats;
  onReadyRef.current = onReady;

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;

    setError(null);
    setLost(false);
    let scene: NihcasScene;
    try {
      scene = new NihcasScene({
        canvas,
        svg,
        geometry,
        materialId,
        tuning,
        wireframe,
        lighting,
        motion,
        camera,
        layers,
        interactive,
        showGround,
        onStats: (stats) => onStatsRef.current?.(stats),
        onContextLost: () => setLost(true),
      });
    } catch (err) {
      console.warn('NIHCAS viewport could not start WebGL:', err);
      setError('WebGL 2 could not start in this browser.');
      return;
    }
    sceneRef.current = scene;
    scene.setAutoRotate(autoRotate);
    onReadyRef.current?.(scene);

    const rect = wrapper.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) scene.resize(rect.width, rect.height);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) scene.resize(width, height);
    });
    resizeObserver.observe(wrapper);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) scene.setVisible(entry.isIntersecting);
      },
      { rootMargin: '120px' },
    );
    intersectionObserver.observe(wrapper);

    return () => {
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      scene.dispose();
      sceneRef.current = null;
    };
    // Scene creation is intentionally mount/generation-scoped; props sync through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generation]);

  useEffect(() => {
    sceneRef.current?.setSvg(svg);
  }, [svg]);

  useEffect(() => {
    sceneRef.current?.setGeometry(geometry);
  }, [geometry]);

  useEffect(() => {
    sceneRef.current?.setMaterial(materialId, tuning, wireframe);
  }, [materialId, tuning, wireframe]);

  useEffect(() => {
    sceneRef.current?.setLighting(lighting);
  }, [lighting]);

  useEffect(() => {
    sceneRef.current?.setMotion(motion);
  }, [motion]);

  useEffect(() => {
    sceneRef.current?.setCamera(camera);
  }, [camera]);

  useEffect(() => {
    sceneRef.current?.setLayers(layers ?? {});
  }, [layers]);

  useEffect(() => {
    sceneRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  const ratio = RATIO_VALUES[guide];
  const wrapperStyle = { '--guide-ratio': ratio } as CSSProperties;
  const guideStyle: CSSProperties | undefined =
    guide === 'none'
      ? undefined
      : {
          width: `min(86cqw, calc(80cqh * ${ratio}))`,
          aspectRatio: `${ratio}`,
        };

  return (
    <div
      ref={wrapperRef}
      className={cn('viewport', `viewport--${stage}`, error && 'viewport--error', className)}
      style={wrapperStyle}
    >
      <canvas ref={canvasRef} className="viewport__canvas" aria-label={ariaLabel} role="img" />
      {guide !== 'none' && (
        <div className="viewport__guide" style={guideStyle} aria-hidden="true">
          <span className="stage-safe-pill bg-[#140a24]/85 text-[#7BF1A8] border border-[#7BF1A8]/60 font-bold px-2.5 py-0.5 font-mono text-[11px]">
            {guide} SAFE FRAME
          </span>
        </div>
      )}
      {children}
      {lost && (
        <div className="viewport__fallback" role="alert">
          <div className="viewport__fallback-card">
            <strong>GPU context lost</strong>
            <p>Your SVG is still safe on this device. Restore the viewport to keep working.</p>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => {
                setLost(false);
                setGeneration((value) => value + 1);
              }}
            >
              <RotateCcw size={14} aria-hidden="true" /> RESTORE VIEWPORT
            </button>
          </div>
        </div>
      )}
      {error && (
        <div className="viewport__fallback" role="alert">
          <div className="viewport__fallback-card">
            <PeahenMark size={44} />
            <strong>WebGL 2 is taking a nap</strong>
            <p>{error} Try a current version of Chrome, Edge, Firefox, or Safari with hardware acceleration on.</p>
          </div>
        </div>
      )}
    </div>
  );
}
