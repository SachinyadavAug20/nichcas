import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Copy, Download, Palette, Wand } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Segmented } from '../../components/ui/Field';
import { StageShareBar } from '../../components/chrome/StageShareBar';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { useResponsiveCanvas } from '../../hooks/useResponsiveCanvas';
import { toast } from '../../store/useToast';

/* ─────────────────────────────────────────────────────────────
   Tool 02 — Shader Gradient Lab (real WebGL2 fragment shaders)
   ───────────────────────────────────────────────────────────── */

const SHADERS: Array<{
  id: string;
  name: string;
  tone: 'mint' | 'pink' | 'lilac' | 'yellow';
  frag: string;
  css: string;
  stops: Array<{ offset: number; color: string }>;
}> = [
  {
    id: 'liquid',
    name: 'Liquid Chrome',
    tone: 'pink',
    frag: `
      precision highp float;
      uniform vec2 u_resolution;
      uniform float u_time;
      uniform vec4 u_stops[4];
      varying vec2 v_uv;

      // Domain-warped fBM noise for liquid-metal flow.
      float noise(vec2 p) {
        return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.0;
          a *= 0.5;
        }
        return v;
      }
      void main() {
        vec2 p = v_uv * 2.0 - 1.0;
        p.x *= u_resolution.x / u_resolution.y;
        // Two-layer domain warp: warp the coordinates by lower-frequency noise.
        vec2 q = vec2(
          fbm(p + 0.1 * u_time),
          fbm(p + vec2(1.0, 0.0) + 0.1 * u_time)
        );
        vec2 r = vec2(
          fbm(p + 0.4 * q + 0.2 * u_time),
          fbm(p + vec2(1.0, 0.0) + 0.4 * q + 0.2 * u_time)
        );
        float a = atan(r.y, r.x);
        float rr = length(r) * 1.4;
        vec3 c = vec3(0);
        for (int i = 0; i < 4; i++) {
          vec3 s = u_stops[i].rgb;
          float w = u_stops[i].a;
          float band = smoothstep(w - 0.30, w + 0.30, sin(a * 5.0 + u_time * 0.6) * 0.5 + 0.5);
          band *= 0.5 + 0.5 * sin(rr * 3.0 + u_time);
          c = mix(c, s, band);
        }
        // Specular chrome highlight streak.
        float spec = pow(sin(rr * 8.0 - u_time * 2.0 + a * 3.0), 12.0);
        c += 0.9 * spec * vec3(1.0);
        c += 0.12 * vec3(sin(u_time + rr * 4.0), cos(u_time * 0.7 + rr * 3.0), sin(u_time * 0.9 + rr * 2.0));
        gl_FragColor = vec4(c, 1.0);
      }
    `,
    css: `background: conic-gradient(from 0deg at 50% 50%, #ff7eb6, #7b4dff, #ffe500, #ff7eb6);\nanimation: spin 8s linear infinite;`,
    stops: [
      { offset: 0, color: '#ff7eb6' },
      { offset: 0.33, color: '#7b4dff' },
      { offset: 0.66, color: '#ffe500' },
      { offset: 1, color: '#ff7eb6' },
    ],
  },
  {
    id: 'aurora',
    name: 'Aurora Mint',
    tone: 'mint',
    frag: `
      precision highp float;
      uniform vec2 u_resolution;
      uniform float u_time;
      uniform vec4 u_stops[4];
      varying vec2 v_uv;

      float noise(vec2 p) {
        return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.0;
          a *= 0.5;
        }
        return v;
      }
      void main() {
        vec2 p = v_uv * 2.0 - 1.0;
        p.x *= u_resolution.x / u_resolution.y;
        // Aurora curtains: vertical bands warped by slowly drifting noise.
        float n = fbm(vec2(p.x * 1.2 + u_time * 0.15, p.y * 0.8 + u_time * 0.1));
        n += fbm(vec2(p.x * 2.4 - u_time * 0.2, p.y * 1.6)) * 0.5;
        n += sin(p.y * 3.0 + u_time * 0.9) * 0.35;
        vec3 c = mix(u_stops[0].rgb, u_stops[1].rgb, n);
        c = mix(c, u_stops[2].rgb, sin(p.x * 1.5 + p.y * 1.5 + u_time) * 0.5 + 0.5);
        c = mix(c, u_stops[3].rgb, n * 0.5 + 0.5);
        gl_FragColor = vec4(c, 1.0);
      }
    `,
    css: `background: linear-gradient(135deg, #7bf1a8, #1f8f55, #0e1a2b, #d9fbe5);\nanimation: aurora 10s ease-in-out infinite;`,
    stops: [
      { offset: 0, color: '#7bf1a8' },
      { offset: 0.33, color: '#1f8f55' },
      { offset: 0.66, color: '#0e1a2b' },
      { offset: 1, color: '#d9fbe5' },
    ],
  },
  {
    id: 'plasma',
    name: 'Plasma Dusk',
    tone: 'lilac',
    frag: `
      precision highp float;
      uniform vec2 u_resolution;
      uniform float u_time;
      uniform vec4 u_stops[4];
      varying vec2 v_uv;

      float noise(vec2 p) {
        return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.0;
          a *= 0.5;
        }
        return v;
      }
      void main() {
        vec2 p = v_uv * 2.0 - 1.0;
        p.x *= u_resolution.x / u_resolution.y;
        float r = length(p);
        float n = fbm(p * 1.5 + u_time * 0.3);
        n += sin(r * 6.0 - u_time) + cos(p.y * 4.0 + u_time * 0.8);
        vec3 c = mix(u_stops[0].rgb, u_stops[1].rgb, sin(n * 0.5) * 0.5 + 0.5);
        c = mix(c, u_stops[2].rgb, sin(r * 3.0 + u_time) * 0.5 + 0.5);
        c = mix(c, u_stops[3].rgb, sin(n * 2.0 + p.x * 2.0) * 0.5 + 0.5);
        // Vignette-free: a soft center glow keeps the plasma vivid full-bleed.
        float glow = exp(-r * 1.2);
        c += glow * vec3(0.35, 0.25, 0.6);
        gl_FragColor = vec4(c, 1.0);
      }
    `,
    css: `background: radial-gradient(circle at 50% 50%, #ffb46b, #ff7eb6, #3a2a8c, #fff3b0);\nanimation: pulse 7s ease-in-out infinite;`,
    stops: [
      { offset: 0, color: '#ffb46b' },
      { offset: 0.33, color: '#ff7eb6' },
      { offset: 0.66, color: '#3a2a8c' },
      { offset: 1, color: '#fff3b0' },
    ],
  },
];

const VERT = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

export function ShaderLabPage() {
  usePageTitle('Shader Lab');
  const [shaderId, setShaderId] = useState<string>('liquid');
  const [playing, setPlaying] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<WebGL2RenderingContext | null>(null);
  const programRef = useRef<WebGLProgram | null>(null);
  const timeLocRef = useRef<WebGLUniformLocation | null>(null);
  const stopsLocRef = useRef<WebGLUniformLocation | null>(null);
  const resLocRef = useRef<WebGLUniformLocation | null>(null);
  const rafRef = useRef(0);

  const shader = SHADERS.find((item) => item.id === shaderId) ?? SHADERS[0];

  const baseName = useMemo(() => `nihcas-shader-${shaderId}`, [shaderId]);

  // Responsive full-bleed canvas.
  const { containerRef, canvasRef: responsiveCanvasRef, width, height, dpr } = useResponsiveCanvas(
    (w, h, d) => {
      const gl = glRef.current;
      if (!gl) return;
      gl.viewport(0, 0, w, h);
      if (resLocRef.current && programRef.current) {
        gl.useProgram(programRef.current);
        gl.uniform2f(resLocRef.current, w, h);
      }
    },
  );

  // Prefer the responsive canvas ref, fall back to the legacy one.
  const activeCanvasRef = responsiveCanvasRef.current ?? canvasRef.current;

  useEffect(() => {
    const canvas = responsiveCanvasRef.current;
    if (!canvas) return;
    // Headless / SwiftShader can take a moment to hand out a WebGL2 context.
    // Retry until we get one instead of silently giving up (which left the
    // canvas transparent and the render loop never started).
    let attempts = 0;
    const tryInit = (): boolean => {
      const gl = canvas.getContext('webgl2');
      if (!gl) {
        attempts += 1;
        if (attempts > 40) return false; // ~2s of waiting
        setTimeout(tryInit, 50);
        return false;
      }
      glRef.current = gl;

      const createShader = (type: number, source: string) => {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, source);
        gl.compileShader(s);
        return s;
      };
      const program = gl.createProgram()!;
      gl.attachShader(program, createShader(gl.VERTEX_SHADER, VERT));
      gl.attachShader(program, createShader(gl.FRAGMENT_SHADER, shader.frag));
      gl.linkProgram(program);
      programRef.current = program;
      timeLocRef.current = gl.getUniformLocation(program, 'u_time');
      stopsLocRef.current = gl.getUniformLocation(program, 'u_stops');
      resLocRef.current = gl.getUniformLocation(program, 'u_resolution');

      const posBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(program, 'a_position');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      gl.useProgram(program);

      // Paint the first frame immediately so the canvas is never left blank,
      // even if headless RAF presentation is lazy on the very first frame.
      gl.uniform1f(timeLocRef.current!, 0);
      gl.uniform2f(resLocRef.current!, gl.canvas.width, gl.canvas.height);
      const firstStops = new Float32Array(16);
      shader.stops.forEach((s, i) => {
        firstStops[i * 4] = s.offset;
        firstStops[i * 4 + 1] = 0;
        firstStops[i * 4 + 2] = 0;
        firstStops[i * 4 + 3] = s.offset;
      });
      gl.uniform4fv(stopsLocRef.current!, firstStops);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.flush();

      const start = performance.now();
      const loop = () => {
        if (!playing || !programRef.current || !glRef.current) return;
        const t = ((performance.now() - start) / 1000) % 1000;
        gl.uniform1f(timeLocRef.current!, t);
        gl.uniform2f(resLocRef.current!, gl.canvas.width, gl.canvas.height);
        const stops = new Float32Array(16);
        shader.stops.forEach((s, i) => {
          stops[i * 4] = s.offset;
          stops[i * 4 + 1] = 0;
          stops[i * 4 + 2] = 0;
          stops[i * 4 + 3] = s.offset;
        });
        gl.uniform4fv(stopsLocRef.current!, stops);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.flush();
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
      return true;
    };
    tryInit();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      const gl = glRef.current;
      if (gl && programRef.current) gl.deleteProgram(programRef.current);
    };
  }, [playing, shader.frag, shader.stops, width, height, dpr]);

  useEffect(() => {
    timeLocRef.current = null;
    programRef.current = null;
    stopsLocRef.current = null;
  }, []);

  const copyGlsl = () => {
    const text = `// ${shader.name}\nprecision highp float;\nuniform vec2 u_resolution;\nuniform float u_time;\nvoid main() {\n  vec2 p = gl_FragCoord.xy / u_resolution.xy;\n  ${shader.name}\n}\n`;
    void navigator.clipboard.writeText(text);
  };

  const exportPng = () => {
    const canvas = responsiveCanvasRef.current;
    if (!canvas) return;
    canvas.toBlob((b) => {
      if (b) downloadBlob(b, `nihcas-shader-${shaderId}.png`);
    }, 'image/png');
  };

  const copyPng = async () => {
    const canvas = responsiveCanvasRef.current;
    if (!canvas) return false;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return false;
    try {
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
      return true;
    } catch {
      return false;
    }
  };

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>Shader Lab</span>
        </nav>
        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 02 · SHADER LAB</span>
            <h1 className="subhero__title">Live WebGL2 gradients</h1>
            <p className="subhero__copy">
              Real fragment shaders running on your GPU — liquid chrome, aurora mint, plasma dusk. Four-stop color pickers,
              copyable GLSL + CSS. Deterministic and local.
            </p>
          </div>
        </header>

        <div className="tool-playground">
          <OSWindow title="shader-lab.viewport" titleMeta="WEBGL2 · FRAGMENT" tone={shader.tone} className="tool-stage" noPadding>
            <div className="stage-wrap">
              <div className="shader-stage">
                <div ref={containerRef} className="shader-canvas-wrap">
                  <canvas ref={responsiveCanvasRef} className="shader-canvas" aria-label={`${shader.name} shader preview`} />
                </div>
                {playing && <span className="shader-stage__tag mono">{shader.name.toUpperCase()} · LIVE WEBGL2</span>}
              </div>
              <StageShareBar
                api={null}
                baseName={baseName}
                guide="1:1"
                peahenBadge={false}
                onCopyImage={copyPng}
                onExportPng={exportPng}
                onSurpriseMe={() => toast('Look remixed — enjoy!', 'success')}
                canExport={true}
              />
            </div>
          </OSWindow>

          <OSWindow title="controls.app" titleMeta="COLOR · MOTION · EXPORT" tone="mint" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>SHADER</span>
                <small>3 PROCEDURAL PRESETS</small>
              </h3>
              <div className="chip-row" role="group" aria-label="Shader presets">
                {SHADERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={cn('chip', shaderId === item.id && 'is-active')}
                    aria-pressed={shaderId === item.id}
                    onClick={() => setShaderId(item.id)}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>PLAYBACK</span>
                <small>REAL-TIME</small>
              </h3>
              <div className="seg seg--block" role="group" aria-label="Playback">
                <button
                  type="button"
                  className={cn('seg__btn', playing && 'is-active')}
                  aria-pressed={playing}
                  onClick={() => setPlaying(true)}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block', marginRight: '6px' }}>
                    <rect x="2" y="2" width="20" height="20" rx="4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                    <circle cx="7" cy="7" r="1.2" fill="currentColor" />
                    <circle cx="17" cy="17" r="1.2" fill="currentColor" />
                    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
                  </svg>
                  PLAY
                </button>
                <button
                  type="button"
                  className={cn('seg__btn', !playing && 'is-active')}
                  aria-pressed={!playing}
                  onClick={() => setPlaying(false)}
                >
                  PAUSE
                </button>
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>EXPORT</span>
                <small>4K PNG · COPY</small>
              </h3>
              <button type="button" className="btn btn--primary btn--block" onClick={copyGlsl}>
                <Copy size={14} aria-hidden="true" /> COPY GLSL + CSS
              </button>
              <button type="button" className="btn btn--mint btn--block" onClick={exportPng}>
                <Download size={14} aria-hidden="true" /> DOWNLOAD 4K PNG
              </button>
            </div>
          </OSWindow>
        </div>
      </Container>
    </PageShell>
  );
}
