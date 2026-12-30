import type { NihcasScene } from './three/NihcasScene';
import type { ExportFormat } from './db';

export interface ExportProgress {
  progress: number;
  frame?: number;
  totalFrames?: number;
  etaSeconds?: number;
}

export interface RunExportOptions {
  scene: NihcasScene;
  format: ExportFormat;
  baseName: string;
  transparent: boolean;
  compress: boolean;
  signal?: AbortSignal;
  onProgress: (progress: ExportProgress) => void;
}

export interface ExportResult {
  blob: Blob;
  fileName: string;
  format: ExportFormat;
}

const VIDEO_FPS = 60;
const VIDEO_SIZE = 1080;

function abortError(): DOMException {
  return new DOMException('Export cancelled.', 'AbortError');
}

function hasWebCodecs(): boolean {
  return typeof window !== 'undefined' && 'VideoEncoder' in window && 'VideoFrame' in window;
}

function pickWebmMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
}

/** Deterministic 60fps H.264 MP4 through WebCodecs + Mediabunny. */
async function runMp4Export(
  scene: NihcasScene,
  baseName: string,
  signal: AbortSignal | undefined,
  onProgress: RunExportOptions['onProgress'],
): Promise<ExportResult> {
  const duration = scene.getMotionDuration();
  const totalFrames = Math.max(1, Math.round(duration * VIDEO_FPS));

  const { Output, Mp4OutputFormat, BufferTarget, CanvasSource, Quality } = await import('mediabunny');
  scene.videoBegin(VIDEO_SIZE, VIDEO_SIZE, '#1A0D2E');
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const source = new CanvasSource(scene.getCanvas(), {
    codec: 'avc',
    quality: new Quality({ bitrate: 9_000_000 }),
    keyFrameInterval: 2,
  });
  output.addVideoTrack(source, { frameRate: VIDEO_FPS });

  const startedAt = performance.now();
  try {
    await output.start();
    onProgress({ progress: 0.03, frame: 0, totalFrames, etaSeconds: 1 });
    for (let frame = 0; frame < totalFrames; frame += 1) {
      if (signal?.aborted) throw abortError();
      const time = frame / VIDEO_FPS;
      scene.videoFrameAt(time);
      await source.add(time, 1 / VIDEO_FPS);
      const done = frame + 1;
      const elapsed = (performance.now() - startedAt) / 1000;
      const rate = done / Math.max(0.001, elapsed);
      onProgress({
        progress: Math.min(0.98, 0.03 + (done / totalFrames) * 0.93),
        frame: done,
        totalFrames,
        etaSeconds: Math.max(0, (totalFrames - done) / Math.max(0.01, rate)),
      });
    }
    source.close();
    await output.finalize();
    const buffer = target.buffer;
    if (!buffer) throw new Error('The video encoder returned an empty file.');
    onProgress({ progress: 1, frame: totalFrames, totalFrames, etaSeconds: 0 });
    return {
      blob: new Blob([buffer], { type: 'video/mp4' }),
      fileName: `${baseName}_${Math.round(duration)}s_60fps.mp4`,
      format: 'MP4',
    };
  } catch (error) {
    try {
      if (output.state === 'started') await output.cancel();
    } catch {
      // ignore cancel failure; the original error matters more
    }
    throw error;
  } finally {
    scene.videoEnd();
  }
}

/**
 * Fallback for browsers without WebCodecs: record the canvas in real time
 * with MediaRecorder. The result is a .webm instead of an .mp4.
 */
async function runWebmFallback(
  scene: NihcasScene,
  baseName: string,
  signal: AbortSignal | undefined,
  onProgress: RunExportOptions['onProgress'],
): Promise<ExportResult> {
  const mime = pickWebmMime();
  const canvas = scene.getCanvas();
  if (!mime || typeof canvas.captureStream !== 'function') {
    throw new Error('This browser cannot record video. Use a current Chrome, Edge, or Firefox, or export GLB / PNG instead.');
  }

  const duration = scene.getMotionDuration();
  const totalFrames = Math.max(1, Math.round(duration * VIDEO_FPS));
  scene.videoBegin(VIDEO_SIZE, VIDEO_SIZE, '#1A0D2E');
  const stream = canvas.captureStream(0);
  const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
  if (!track) {
    scene.videoEnd();
    throw new Error('The browser refused to capture the viewport for video.');
  }

  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 9_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };
  const finished = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mime.split(';')[0] || 'video/webm' }));
    recorder.onerror = () => reject(new Error('The browser recorder failed while capturing the loop.'));
  });

  const startedAt = performance.now();
  try {
    recorder.start();
    for (let frame = 0; frame < totalFrames; frame += 1) {
      if (signal?.aborted) throw abortError();
      const time = frame / VIDEO_FPS;
      scene.videoFrameAt(time);
      track.requestFrame?.();
      await new Promise((resolve) => window.setTimeout(resolve, 1000 / VIDEO_FPS));
      const done = frame + 1;
      const elapsed = (performance.now() - startedAt) / 1000;
      const rate = done / Math.max(0.001, elapsed);
      onProgress({
        progress: Math.min(0.97, 0.03 + (done / totalFrames) * 0.92),
        frame: done,
        totalFrames,
        etaSeconds: Math.max(0, (totalFrames - done) / Math.max(0.01, rate)),
      });
    }
    recorder.stop();
    const blob = await finished;
    if (blob.size === 0) throw new Error('The browser recorder returned an empty file.');
    onProgress({ progress: 1, frame: totalFrames, totalFrames, etaSeconds: 0 });
    return {
      blob,
      fileName: `${baseName}_${Math.round(duration)}s.webm`,
      format: 'WEBM',
    };
  } catch (error) {
    if (recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // ignore
      }
    }
    await finished.catch(() => undefined);
    throw error;
  } finally {
    track.stop();
    scene.videoEnd();
  }
}

async function runVideoExport(
  scene: NihcasScene,
  baseName: string,
  signal: AbortSignal | undefined,
  onProgress: RunExportOptions['onProgress'],
): Promise<ExportResult> {
  if (hasWebCodecs()) {
    try {
      return await runMp4Export(scene, baseName, signal, onProgress);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error;
      if (signal?.aborted) throw abortError();
      // H.264 encoding is unavailable or refused; try the WebM recorder instead.
      console.warn('NIHCAS: MP4 export failed, trying WebM fallback.', error);
    }
  }
  return runWebmFallback(scene, baseName, signal, onProgress);
}

export async function runExport(options: RunExportOptions): Promise<ExportResult> {
  const { scene, format, baseName, transparent, compress, signal, onProgress } = options;

  if (format === 'GLB') {
    onProgress({ progress: 0.08 });
    let buffer = await scene.exportGlb();
    if (compress) {
      onProgress({ progress: 0.35 });
      try {
        // Keep heavy glTF tooling out of the main bundle.
        const { compressGlb } = await import('./glb');
        const compressed = await compressGlb(buffer);
        if (compressed.byteLength > 0 && compressed.byteLength < buffer.byteLength) buffer = compressed;
      } catch (error) {
        console.warn('NIHCAS: GLB compression skipped.', error);
      }
    }
    if (signal?.aborted) throw abortError();
    onProgress({ progress: 1 });
    return {
      blob: new Blob([buffer], { type: 'model/gltf-binary' }),
      fileName: `${baseName}.glb`,
      format: 'GLB',
    };
  }

  if (format === 'PNG') {
    onProgress({ progress: 0.12 });
    const blob = await scene.exportPng({ width: 3840, height: 3840, transparent, background: '#1A0D2E' });
    if (signal?.aborted) throw abortError();
    onProgress({ progress: 1 });
    return {
      blob,
      fileName: `${baseName}_4k.png`,
      format: 'PNG',
    };
  }

  return runVideoExport(scene, baseName, signal, onProgress);
}
