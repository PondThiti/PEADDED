import { tr } from '../../shared/i18n';
import type { AppLanguage } from '../../shared/types';

interface WebCodecsVideoFrame {
  close(): void;
  duration?: number | null;
  displayWidth?: number;
  displayHeight?: number;
}

interface WebCodecsImageDecoder {
  tracks: {
    ready: Promise<void>;
    selectedTrack: { frameCount: number } | null;
  };
  decode(options?: { frameIndex?: number }): Promise<{ image: WebCodecsVideoFrame }>;
  close(): void;
}

type WebCodecsImageDecoderCtor = new (init: {
  data: BufferSource;
  type: string;
}) => WebCodecsImageDecoder;

export interface RawFrameBuffer {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

interface ExtractedBgMedia {
  mediaType: 'image' | 'gif' | 'video';
  framesDataUrls: string[];
  staticDataUrl: string;
  suggestedFrameDuration: number;
}

interface GreenScreenExtractionResult {
  rawFrames: RawFrameBuffer[];
  keyedDataUrls: string[];
  suggestedFrameDuration: number;
  greenPercent: number;
}

function getImageDecoderCtor(): WebCodecsImageDecoderCtor | null {
  const w = globalThis as unknown as { ImageDecoder?: WebCodecsImageDecoderCtor };
  return typeof w.ImageDecoder === 'function' ? w.ImageDecoder : null;
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d > 0) {
    if (max === rn) {
      h = 60 * (((gn - bn) / d) % 6);
    } else if (max === gn) {
      h = 60 * ((bn - rn) / d + 2);
    } else {
      h = 60 * ((rn - gn) / d + 4);
    }
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

function fitDimensions(
  srcW: number,
  srcH: number,
  maxW: number,
  maxH: number,
): { width: number; height: number } {
  if (srcW <= 0 || srcH <= 0) return { width: maxW, height: maxH };
  const scale = Math.min(1, maxW / srcW, maxH / srcH);
  return {
    width: Math.max(16, Math.round(srcW * scale)),
    height: Math.max(16, Math.round(srcH * scale)),
  };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = src;
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
): void {
  const scale = Math.max(dstW / Math.max(1, srcW), dstH / Math.max(1, srcH));
  const dw = srcW * scale;
  const dh = srcH * scale;
  ctx.clearRect(0, 0, dstW, dstH);
  ctx.drawImage(source, (dstW - dw) / 2, (dstH - dh) / 2, dw, dh);
}

/**
 * Center-crop any image file to a crisp 256x256 PNG data URL suitable for Minecraft pack_icon.png.
 */
export async function normalizePackIconFile(file: File, lang: AppLanguage): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(url);
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(tr(lang, 'ไม่สามารถสร้าง Canvas ได้', 'Failed to create canvas'));
    drawCover(ctx, img, img.naturalWidth || img.width, img.naturalHeight || img.height, size, size);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function decodeVideoFrames(
  file: File,
  targetFrames: number,
  maxW: number,
  maxH: number,
  coverToTarget: boolean,
  lang: AppLanguage,
): Promise<{ frames: RawFrameBuffer[]; suggestedFrameDuration: number }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(
        () => reject(new Error(tr(lang, 'โหลดไฟล์วิดีโอเกินเวลาที่กำหนด', 'Timed out loading video'))),
        12000,
      );
      video.onloadedmetadata = () => {
        window.clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timer);
        reject(
          new Error(
            tr(
              lang,
              'ไม่สามารถอ่านไฟล์วิดีโอนี้ได้ กรุณาใช้ไฟล์ .mp4 หรือ .webm (H.264 / VP8 / VP9)',
              'Unable to decode this video. Please use .mp4 or .webm (H.264 / VP8 / VP9).',
            ),
          ),
        );
      };
    });

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const srcW = video.videoWidth || maxW;
    const srcH = video.videoHeight || maxH;
    const outDims = coverToTarget ? { width: maxW, height: maxH } : fitDimensions(srcW, srcH, maxW, maxH);

    const sampleSpan = Math.min(duration, 10);
    const count = Math.max(4, Math.min(24, targetFrames));
    const canvas = document.createElement('canvas');
    canvas.width = outDims.width;
    canvas.height = outDims.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas unavailable');

    const frames: RawFrameBuffer[] = [];
    for (let i = 0; i < count; i++) {
      const t = Math.min(Math.max(0, duration - 0.04), (i / count) * sampleSpan);
      await new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve();
        };
        const tOut = window.setTimeout(finish, 1800);
        video.onseeked = () => {
          window.clearTimeout(tOut);
          finish();
        };
        try {
          video.currentTime = t;
        } catch {
          window.clearTimeout(tOut);
          finish();
        }
      });

      if (coverToTarget) {
        drawCover(ctx, video, srcW, srcH, outDims.width, outDims.height);
      } else {
        ctx.clearRect(0, 0, outDims.width, outDims.height);
        ctx.drawImage(video, 0, 0, outDims.width, outDims.height);
      }
      const imgData = ctx.getImageData(0, 0, outDims.width, outDims.height);
      frames.push({
        width: outDims.width,
        height: outDims.height,
        rgba: new Uint8ClampedArray(imgData.data),
      });
    }

    const interval = sampleSpan / count;
    const suggestedFrameDuration = Number(Math.max(0.03, Math.min(0.18, interval)).toFixed(2));
    return { frames, suggestedFrameDuration };
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

async function decodeGifFrames(
  file: File,
  targetFrames: number,
  maxW: number,
  maxH: number,
  coverToTarget: boolean,
): Promise<{ frames: RawFrameBuffer[]; suggestedFrameDuration: number }> {
  const DecoderCtor = getImageDecoderCtor();
  if (DecoderCtor) {
    try {
      const bytes = await file.arrayBuffer();
      const decoder = new DecoderCtor({ data: bytes, type: 'image/gif' });
      try {
        await decoder.tracks.ready;
        const total = decoder.tracks.selectedTrack?.frameCount || 1;
        const desired = Math.min(total, Math.max(2, Math.min(24, targetFrames)));
        const frames: RawFrameBuffer[] = [];
        let durationSumSec = 0;

        const canvas = document.createElement('canvas');
        let ctx: CanvasRenderingContext2D | null = null;
        let outW = maxW;
        let outH = maxH;

        for (let i = 0; i < desired; i++) {
          const idx = total <= desired ? i : Math.floor((i * total) / desired);
          const { image } = await decoder.decode({ frameIndex: idx });
          try {
            const srcW = image.displayWidth || maxW;
            const srcH = image.displayHeight || maxH;
            if (!ctx) {
              const dims = coverToTarget
                ? { width: maxW, height: maxH }
                : fitDimensions(srcW, srcH, maxW, maxH);
              outW = dims.width;
              outH = dims.height;
              canvas.width = outW;
              canvas.height = outH;
              ctx = canvas.getContext('2d', { willReadFrequently: true });
            }
            if (ctx) {
              if (coverToTarget) {
                drawCover(ctx, image as unknown as CanvasImageSource, srcW, srcH, outW, outH);
              } else {
                ctx.clearRect(0, 0, outW, outH);
                ctx.drawImage(image as unknown as CanvasImageSource, 0, 0, outW, outH);
              }
              const imgData = ctx.getImageData(0, 0, outW, outH);
              frames.push({
                width: outW,
                height: outH,
                rgba: new Uint8ClampedArray(imgData.data),
              });
            }
            if (typeof image.duration === 'number' && image.duration > 0) {
              durationSumSec += image.duration / 1_000_000;
            } else {
              durationSumSec += 0.08;
            }
          } finally {
            image.close();
          }
        }

        if (frames.length > 0) {
          const stepScale = total / frames.length;
          const avg = (durationSumSec / frames.length) * stepScale;
          return {
            frames,
            suggestedFrameDuration: Number(Math.max(0.03, Math.min(0.18, avg)).toFixed(2)),
          };
        }
      } finally {
        decoder.close();
      }
    } catch {
      // Fallback to single image decode below
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(url);
    const srcW = img.naturalWidth || maxW;
    const srcH = img.naturalHeight || maxH;
    const dims = coverToTarget ? { width: maxW, height: maxH } : fitDimensions(srcW, srcH, maxW, maxH);
    const canvas = document.createElement('canvas');
    canvas.width = dims.width;
    canvas.height = dims.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas unavailable');
    if (coverToTarget) {
      drawCover(ctx, img, srcW, srcH, dims.width, dims.height);
    } else {
      ctx.drawImage(img, 0, 0, dims.width, dims.height);
    }
    const imgData = ctx.getImageData(0, 0, dims.width, dims.height);
    return {
      frames: [{ width: dims.width, height: dims.height, rgba: new Uint8ClampedArray(imgData.data) }],
      suggestedFrameDuration: 0.06,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function decodeStaticImageFrame(
  file: File,
  maxW: number,
  maxH: number,
  coverToTarget: boolean,
): Promise<RawFrameBuffer> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(url);
    const srcW = img.naturalWidth || maxW;
    const srcH = img.naturalHeight || maxH;
    const dims = coverToTarget ? { width: maxW, height: maxH } : fitDimensions(srcW, srcH, maxW, maxH);
    const canvas = document.createElement('canvas');
    canvas.width = dims.width;
    canvas.height = dims.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas unavailable');
    if (coverToTarget) {
      drawCover(ctx, img, srcW, srcH, dims.width, dims.height);
    } else {
      ctx.drawImage(img, 0, 0, dims.width, dims.height);
    }
    const imgData = ctx.getImageData(0, 0, dims.width, dims.height);
    return { width: dims.width, height: dims.height, rgba: new Uint8ClampedArray(imgData.data) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function rawFrameToPngDataUrl(frame: RawFrameBuffer): string {
  const canvas = document.createElement('canvas');
  canvas.width = frame.width;
  canvas.height = frame.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const copy = new Uint8ClampedArray(frame.rgba.length);
  copy.set(frame.rgba);
  ctx.putImageData(new ImageData(copy, frame.width, frame.height), 0, 0);
  return canvas.toDataURL('image/png');
}

function detectFileKind(file: File): 'video' | 'gif' | 'image' {
  const name = file.name.toLowerCase();
  if (file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogv)$/.test(name)) {
    return 'video';
  }
  if (file.type === 'image/gif' || name.endsWith('.gif')) {
    return 'gif';
  }
  return 'image';
}

/**
 * Extract background frames from Video (.mp4/.webm/.mov), GIF (.gif), or static image (.png/.jpg/.webp).
 */
export async function extractBackgroundMedia(
  file: File,
  targetFrames: number,
  lang: AppLanguage,
): Promise<ExtractedBgMedia> {
  const kind = detectFileKind(file);

  if (kind === 'video') {
    const { frames, suggestedFrameDuration } = await decodeVideoFrames(
      file,
      targetFrames,
      480,
      270,
      true,
      lang,
    );
    const urls = frames.map(rawFrameToPngDataUrl).filter(Boolean);
    return {
      mediaType: 'video',
      framesDataUrls: urls,
      staticDataUrl: urls[0] || '',
      suggestedFrameDuration,
    };
  }

  if (kind === 'gif') {
    const { frames, suggestedFrameDuration } = await decodeGifFrames(
      file,
      targetFrames,
      480,
      270,
      true,
    );
    const urls = frames.map(rawFrameToPngDataUrl).filter(Boolean);
    return {
      mediaType: urls.length > 1 ? 'gif' : 'image',
      framesDataUrls: urls,
      staticDataUrl: urls[0] || '',
      suggestedFrameDuration,
    };
  }

  const single = await decodeStaticImageFrame(file, 640, 360, true);
  const url = rawFrameToPngDataUrl(single);
  return {
    mediaType: 'image',
    framesDataUrls: [url],
    staticDataUrl: url,
    suggestedFrameDuration: 0.04,
  };
}

function isGreenScreenPixel(r: number, g: number, b: number, a: number): boolean {
  if (a < 200 || g < 72) return false;
  const maxRB = r > b ? r : b;
  if (g - maxRB < 26) return false;
  const [h, s, v] = rgbToHsv(r, g, b);
  return h >= 72 && h <= 168 && s >= 0.26 && v >= 0.22;
}

function validateGreenScreenFrames(frames: RawFrameBuffer[]): {
  valid: boolean;
  greenPercent: number;
  borderPercent: number;
} {
  if (frames.length === 0) return { valid: false, greenPercent: 0, borderPercent: 0 };

  // Inspect up to 4 representative frames for fast & accurate green-screen verification
  const sampleIndices = Array.from(
    new Set([
      0,
      Math.floor(frames.length / 3),
      Math.floor((frames.length * 2) / 3),
      frames.length - 1,
    ]),
  );

  let totalPixels = 0;
  let greenPixels = 0;
  let borderPixels = 0;
  let borderGreen = 0;

  for (const fi of sampleIndices) {
    const f = frames[fi];
    const { width, height, rgba } = f;
    const borderX = Math.max(2, Math.floor(width * 0.08));
    const borderY = Math.max(2, Math.floor(height * 0.08));

    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        const idx = (y * width + x) * 4;
        const isG = isGreenScreenPixel(rgba[idx], rgba[idx + 1], rgba[idx + 2], rgba[idx + 3]);
        totalPixels++;
        if (isG) greenPixels++;

        const onBorder =
          x < borderX || x >= width - borderX || y < borderY || y >= height - borderY;
        if (onBorder) {
          borderPixels++;
          if (isG) borderGreen++;
        }
      }
    }
  }

  const greenRatio = totalPixels > 0 ? greenPixels / totalPixels : 0;
  const borderRatio = borderPixels > 0 ? borderGreen / borderPixels : 0;
  const valid = (greenRatio >= 0.12 && borderRatio >= 0.18) || greenRatio >= 0.24;

  return {
    valid,
    greenPercent: Math.round(greenRatio * 100),
    borderPercent: Math.round(borderRatio * 100),
  };
}

function chromaKeyFrame(
  frame: RawFrameBuffer,
  threshold: number,
  smoothness: number,
): RawFrameBuffer {
  const out = new Uint8ClampedArray(frame.rgba);
  const thresh = Math.max(0.12, Math.min(0.85, threshold));
  const feather = Math.max(0.02, Math.min(0.35, smoothness));
  // Lower threshold value = stricter (removes only pure green), higher = removes wider range of greens
  const cutoff = 1 - thresh;
  const lowEdge = Math.max(0.04, cutoff - feather);
  const highEdge = Math.min(0.98, cutoff + feather);

  for (let i = 0; i < out.length; i += 4) {
    const r = out[i];
    const g = out[i + 1];
    const b = out[i + 2];
    const a = out[i + 3];
    if (a === 0) continue;

    const maxRB = r > b ? r : b;
    const greenExcess = (g - maxRB) / 255;
    if (greenExcess <= 0.02) continue;

    const [h, s, v] = rgbToHsv(r, g, b);
    if (h < 68 || h > 172 || s < 0.15 || v < 0.14) continue;

    // Closeness to pure green (120deg) weighted by saturation & excess green
    const hueProximity = Math.max(0, 1 - Math.abs(h - 120) / 55);
    const greenScore = greenExcess * 1.45 * (0.45 + 0.55 * hueProximity) * (0.5 + 0.5 * s);

    if (greenScore >= highEdge) {
      out[i + 3] = 0;
    } else if (greenScore > lowEdge) {
      const t = (greenScore - lowEdge) / Math.max(0.001, highEdge - lowEdge);
      out[i + 3] = Math.round(a * (1 - t));
      // Despill green fringe along translucent edges
      const avgRB = Math.round((r + b) * 0.52);
      if (g > avgRB) {
        out[i + 1] = Math.round(g - (g - avgRB) * Math.min(1, t * 1.15));
      }
    } else if (greenExcess > 0.08 && hueProximity > 0.5) {
      // Mild green spill reduction on subject outline
      const avgRB = Math.round((r + b) * 0.58);
      if (g > avgRB) {
        out[i + 1] = Math.round(g - (g - avgRB) * 0.35);
      }
    }
  }

  return { width: frame.width, height: frame.height, rgba: out };
}

export function rekeyGreenScreenFrames(
  rawFrames: RawFrameBuffer[],
  threshold: number,
  smoothness: number,
): string[] {
  return rawFrames
    .map((f) => rawFrameToPngDataUrl(chromaKeyFrame(f, threshold, smoothness)))
    .filter(Boolean);
}

/**
 * Decode custom animation (Video / GIF / Image), strictly verify it has a Green Screen background,
 * and produce transparent chroma-keyed RGBA PNG frames.
 */
export async function extractAndValidateGreenScreen(
  file: File,
  targetFrames: number,
  threshold: number,
  smoothness: number,
  lang: AppLanguage,
): Promise<GreenScreenExtractionResult> {
  const kind = detectFileKind(file);
  let rawFrames: RawFrameBuffer[] = [];
  let suggestedFrameDuration = 0.05;

  if (kind === 'video') {
    const res = await decodeVideoFrames(file, targetFrames, 480, 270, false, lang);
    rawFrames = res.frames;
    suggestedFrameDuration = res.suggestedFrameDuration;
  } else if (kind === 'gif') {
    const res = await decodeGifFrames(file, targetFrames, 480, 270, false);
    rawFrames = res.frames;
    suggestedFrameDuration = res.suggestedFrameDuration;
  } else {
    const single = await decodeStaticImageFrame(file, 480, 270, false);
    rawFrames = [single];
    suggestedFrameDuration = 0.06;
  }

  const check = validateGreenScreenFrames(rawFrames);
  if (!check.valid) {
    throw new Error(
      tr(
        lang,
        `ไฟล์นี้ไม่ใช่พื้นหลัง Green Screen (ตรวจพบสีเขียวเพียง ${check.greenPercent}% และขอบภาพ ${check.borderPercent}%) — อนิเมชันที่ใส่เองต้องใช้พื้นหลังสีเขียว (#00FF00) เพื่อให้ระบบตัดพื้นหลังโปร่งใสได้`,
        `This file does not use a Green Screen background (only ${check.greenPercent}% green overall, ${check.borderPercent}% on edges). Custom animations require a green screen (#00FF00) backdrop for transparent keying.`,
      ),
    );
  }

  const keyedDataUrls = rekeyGreenScreenFrames(rawFrames, threshold, smoothness);
  return {
    rawFrames,
    keyedDataUrls,
    suggestedFrameDuration,
    greenPercent: check.greenPercent,
  };
}
