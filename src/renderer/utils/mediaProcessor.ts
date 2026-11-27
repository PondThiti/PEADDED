import { tr } from '../../shared/i18n';
import type { AppLanguage, BgLoopMode } from '../../shared/types';

export const MAX_BG_MEDIA_FRAMES = 120;
export const MAX_OVERLAY_MEDIA_FRAMES = 60;
export const MAX_PRESET_FRAMES = 24;
export const MAX_VIDEO_SAMPLE_SPAN_SEC = 10;
export const MIN_FRAME_DURATION_SEC = 0.016;
export const MAX_FRAME_DURATION_SEC = 2.0;

interface WebCodecsVideoFrame {
  close(): void;
  duration?: number | null;
  displayWidth?: number;
  displayHeight?: number;
}

interface WebCodecsImageDecoder {
  completed?: Promise<void>;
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

interface VideoFrameCallbackMetadata {
  mediaTime: number;
  presentedFrames: number;
}

type VideoWithFrameCallback = HTMLVideoElement & {
  requestVideoFrameCallback?: (
    cb: (now: number, metadata: VideoFrameCallbackMetadata) => void,
  ) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

export interface RawFrameBuffer {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

export interface ExtractedBgMedia {
  mediaType: 'image' | 'gif' | 'video';
  framesDataUrls: string[];
  staticDataUrl: string;
  suggestedFrameDuration: number;
  extractedFrameCount: number;
  sourceFrameCount: number;
  sourceDurationSec: number;
  sourceFps: number;
}

export interface GreenScreenExtractionResult {
  rawFrames: RawFrameBuffer[];
  keyedDataUrls: string[];
  suggestedFrameDuration: number;
  extractedFrameCount: number;
  sourceFrameCount: number;
  sourceDurationSec: number;
  sourceFps: number;
  greenPercent: number;
}

interface DecodedAnimationResult {
  frames: RawFrameBuffer[];
  suggestedFrameDuration: number;
  sourceFrameCount: number;
  sourceDurationSec: number;
  sourceFps: number;
}

interface ProbedVideoMeta {
  fps: number;
  frameCount?: number;
  durationSec?: number;
}

function clampFrameDuration(sec: number): number {
  const safe = Number.isFinite(sec) && sec > 0 ? sec : 0.04;
  return Number(Math.max(MIN_FRAME_DURATION_SEC, Math.min(MAX_FRAME_DURATION_SEC, safe)).toFixed(3));
}

function round1(n: number): number {
  return Number((Number.isFinite(n) ? n : 0).toFixed(1));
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

function readFourCC(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  );
}

interface IsoBox {
  type: string;
  payloadStart: number;
  boxEnd: number;
}

function iterIsoBoxes(view: DataView, start: number, end: number): IsoBox[] {
  const boxes: IsoBox[] = [];
  let offset = start;
  while (offset + 8 <= end) {
    let size = view.getUint32(offset);
    const type = readFourCC(view, offset + 4);
    let headerSize = 8;
    if (size === 1) {
      if (offset + 16 > end) break;
      size = view.getUint32(offset + 8) * 4294967296 + view.getUint32(offset + 12);
      headerSize = 16;
    } else if (size === 0) {
      size = end - offset;
    }
    if (!Number.isFinite(size) || size < headerSize) break;
    const boxEnd = Math.min(end, offset + size);
    boxes.push({ type, payloadStart: offset + headerSize, boxEnd });
    if (boxEnd <= offset) break;
    offset = boxEnd;
  }
  return boxes;
}

async function readMp4MoovBuffer(file: File): Promise<ArrayBuffer | null> {
  let offset = 0;
  let hops = 0;
  while (offset + 8 <= file.size && hops < 128) {
    hops++;
    const headBuf = await file.slice(offset, Math.min(file.size, offset + 16)).arrayBuffer();
    if (headBuf.byteLength < 8) break;
    const view = new DataView(headBuf);
    let size = view.getUint32(0);
    const type = readFourCC(view, 4);
    let headerSize = 8;
    if (size === 1) {
      if (headBuf.byteLength < 16) break;
      size = view.getUint32(8) * 4294967296 + view.getUint32(12);
      headerSize = 16;
    } else if (size === 0) {
      size = file.size - offset;
    }
    if (!Number.isFinite(size) || size < headerSize) break;
    if (type === 'moov') {
      const readLen = Math.min(size, 16 * 1024 * 1024);
      return file.slice(offset, Math.min(file.size, offset + readLen)).arrayBuffer();
    }
    offset += size;
  }
  return null;
}

/**
 * Inspect MP4 / MOV / M4V `moov` metadata to obtain exact native video FPS & frame count.
 */
async function probeMp4VideoMeta(file: File): Promise<ProbedVideoMeta | null> {
  try {
    const moovBuf = await readMp4MoovBuffer(file);
    if (!moovBuf || moovBuf.byteLength < 16) return null;
    const view = new DataView(moovBuf);
    const rootBoxes = iterIsoBoxes(view, 0, moovBuf.byteLength);
    const moov = rootBoxes.find((b) => b.type === 'moov');
    if (!moov) return null;

    for (const trak of iterIsoBoxes(view, moov.payloadStart, moov.boxEnd)) {
      if (trak.type !== 'trak') continue;
      const mdia = iterIsoBoxes(view, trak.payloadStart, trak.boxEnd).find((b) => b.type === 'mdia');
      if (!mdia) continue;

      let isVideo = false;
      let timescale = 0;
      let mdhdDuration = 0;
      let sttsFrames = 0;
      let sttsDelta = 0;
      let stszFrames = 0;

      for (const child of iterIsoBoxes(view, mdia.payloadStart, mdia.boxEnd)) {
        if (child.type === 'hdlr' && child.payloadStart + 12 <= child.boxEnd) {
          if (readFourCC(view, child.payloadStart + 8) === 'vide') {
            isVideo = true;
          }
        } else if (child.type === 'mdhd' && child.payloadStart + 20 <= child.boxEnd) {
          const version = view.getUint8(child.payloadStart);
          if (version === 0 && child.payloadStart + 20 <= child.boxEnd) {
            timescale = view.getUint32(child.payloadStart + 12);
            mdhdDuration = view.getUint32(child.payloadStart + 16);
          } else if (version === 1 && child.payloadStart + 32 <= child.boxEnd) {
            timescale = view.getUint32(child.payloadStart + 20);
            mdhdDuration =
              view.getUint32(child.payloadStart + 24) * 4294967296 +
              view.getUint32(child.payloadStart + 28);
          }
        } else if (child.type === 'minf') {
          const stbl = iterIsoBoxes(view, child.payloadStart, child.boxEnd).find(
            (b) => b.type === 'stbl',
          );
          if (!stbl) continue;
          for (const tbl of iterIsoBoxes(view, stbl.payloadStart, stbl.boxEnd)) {
            if (tbl.type === 'stts' && tbl.payloadStart + 8 <= tbl.boxEnd) {
              const entryCount = view.getUint32(tbl.payloadStart + 4);
              let pos = tbl.payloadStart + 8;
              for (let i = 0; i < entryCount && pos + 8 <= tbl.boxEnd; i++, pos += 8) {
                const count = view.getUint32(pos);
                const delta = view.getUint32(pos + 4);
                sttsFrames += count;
                sttsDelta += count * delta;
              }
            } else if (tbl.type === 'stsz' && tbl.payloadStart + 12 <= tbl.boxEnd) {
              stszFrames = view.getUint32(tbl.payloadStart + 8);
            }
          }
        }
      }

      if (!isVideo || timescale <= 0) continue;

      if (sttsFrames > 0 && sttsDelta > 0) {
        const durationSec = sttsDelta / timescale;
        const fps = (sttsFrames * timescale) / sttsDelta;
        if (Number.isFinite(fps) && fps >= 0.5 && fps <= 240) {
          return { fps, frameCount: sttsFrames, durationSec };
        }
      }

      if (stszFrames > 0 && mdhdDuration > 0) {
        const durationSec = mdhdDuration / timescale;
        const fps = stszFrames / durationSec;
        if (Number.isFinite(fps) && fps >= 0.5 && fps <= 240) {
          return { fps, frameCount: stszFrames, durationSec };
        }
      }
    }
  } catch {
    // fallback to other probes
  }
  return null;
}

function readEbmlVint(
  bytes: Uint8Array,
  offset: number,
  keepMarker: boolean,
): { value: number; length: number; unknown: boolean } | null {
  if (offset >= bytes.length) return null;
  const first = bytes[offset];
  if (first === 0) return null;
  let mask = 0x80;
  let length = 1;
  while (length <= 8 && (first & mask) === 0) {
    mask >>= 1;
    length++;
  }
  if (length > 8 || offset + length > bytes.length) return null;

  let value = keepMarker ? first : first & ~mask;
  let allOnes = !keepMarker && value === mask - 1;
  for (let i = 1; i < length; i++) {
    const b = bytes[offset + i];
    value = value * 256 + b;
    if (b !== 0xff) allOnes = false;
  }
  return { value, length, unknown: !keepMarker && allOnes };
}

function readBigEndianUint(bytes: Uint8Array, offset: number, length: number): number {
  let v = 0;
  for (let i = 0; i < length; i++) {
    v = v * 256 + bytes[offset + i];
  }
  return v;
}

/**
 * Inspect WebM / MKV EBML Tracks header for video track DefaultDuration (nanoseconds/frame).
 */
async function probeWebmVideoMeta(file: File): Promise<ProbedVideoMeta | null> {
  try {
    const buf = await file.slice(0, Math.min(file.size, 256 * 1024)).arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (
      bytes.length < 16 ||
      bytes[0] !== 0x1a ||
      bytes[1] !== 0x45 ||
      bytes[2] !== 0xdf ||
      bytes[3] !== 0xa3
    ) {
      return null;
    }

    const walk = (start: number, end: number, insideTracks = false): number | null => {
      let pos = start;
      while (pos < end) {
        const id = readEbmlVint(bytes, pos, true);
        if (!id) break;
        pos += id.length;
        const size = readEbmlVint(bytes, pos, false);
        if (!size) break;
        pos += size.length;
        const elemEnd = size.unknown ? end : Math.min(end, pos + size.value);
        if (elemEnd < pos) break;

        if (id.value === 0x18538067) {
          // Segment
          const found = walk(pos, elemEnd, false);
          if (found !== null) return found;
        } else if (id.value === 0x1654ae6b) {
          // Tracks
          const found = walk(pos, elemEnd, true);
          if (found !== null) return found;
        } else if (insideTracks && id.value === 0xae) {
          // TrackEntry
          let tPos = pos;
          let trackType = 0;
          let defaultDurationNs = 0;
          while (tPos < elemEnd) {
            const tid = readEbmlVint(bytes, tPos, true);
            if (!tid) break;
            tPos += tid.length;
            const tsize = readEbmlVint(bytes, tPos, false);
            if (!tsize) break;
            tPos += tsize.length;
            const tEnd = tsize.unknown ? elemEnd : Math.min(elemEnd, tPos + tsize.value);
            if (tEnd < tPos) break;
            if (tid.value === 0x83 && tEnd - tPos <= 4) {
              trackType = readBigEndianUint(bytes, tPos, tEnd - tPos);
            } else if (tid.value === 0x23e383 && tEnd - tPos <= 8) {
              defaultDurationNs = readBigEndianUint(bytes, tPos, tEnd - tPos);
            }
            tPos = tEnd;
          }
          if (
            trackType === 1 &&
            defaultDurationNs >= 4_000_000 &&
            defaultDurationNs <= 2_000_000_000
          ) {
            return 1_000_000_000 / defaultDurationNs;
          }
        }
        pos = elemEnd;
      }
      return null;
    };

    const fps = walk(0, bytes.length);
    if (fps && Number.isFinite(fps) && fps >= 0.5 && fps <= 240) {
      return { fps };
    }
  } catch {
    // ignore and fallback
  }
  return null;
}

/**
 * Runtime fallback to measure FPS of videos lacking container timing metadata (e.g. WebM/OGV).
 */
async function probeVideoFpsViaPlayback(video: HTMLVideoElement): Promise<number | null> {
  const v = video as VideoWithFrameCallback;
  if (typeof v.requestVideoFrameCallback !== 'function' || !document.body) {
    return null;
  }

  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-9999px';
  wrapper.style.top = '-9999px';
  wrapper.style.width = '2px';
  wrapper.style.height = '2px';
  wrapper.style.opacity = '0';
  wrapper.style.pointerEvents = 'none';
  wrapper.style.overflow = 'hidden';
  wrapper.appendChild(video);
  document.body.appendChild(wrapper);

  let handle = 0;
  try {
    const mediaTimes: number[] = [];
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        if (handle && typeof v.cancelVideoFrameCallback === 'function') {
          try {
            v.cancelVideoFrameCallback(handle);
          } catch {
            // ignore
          }
        }
        resolve();
      };

      const timer = window.setTimeout(finish, 550);
      const onFrame = (_now: number, meta: VideoFrameCallbackMetadata) => {
        if (done) return;
        if (
          mediaTimes.length === 0 ||
          meta.mediaTime > mediaTimes[mediaTimes.length - 1] + 0.001
        ) {
          mediaTimes.push(meta.mediaTime);
        }
        if (mediaTimes.length >= 7) {
          finish();
          return;
        }
        handle = v.requestVideoFrameCallback!(onFrame);
      };

      handle = v.requestVideoFrameCallback!(onFrame);
      try {
        video.currentTime = 0;
      } catch {
        // ignore
      }
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => finish());
      }
    });

    const deltas: number[] = [];
    for (let i = 1; i < mediaTimes.length; i++) {
      const dt = mediaTimes[i] - mediaTimes[i - 1];
      if (dt >= 0.004 && dt <= 1.0) deltas.push(dt);
    }
    if (deltas.length >= 2) {
      deltas.sort((a, b) => a - b);
      const median = deltas[Math.floor(deltas.length / 2)];
      const fps = 1 / median;
      if (Number.isFinite(fps) && fps >= 1 && fps <= 120) {
        return fps;
      }
    }
  } catch {
    // ignore
  } finally {
    try {
      video.pause();
    } catch {
      // ignore
    }
    if (wrapper.parentNode) {
      wrapper.parentNode.removeChild(wrapper);
    }
  }

  return null;
}

/**
 * Parse GIF87a/GIF89a blocks directly to obtain exact frame count and total loop duration.
 */
function probeGifHeaderMeta(bytes: Uint8Array): { frameCount: number; totalDurationSec: number } {
  if (bytes.length < 14 || bytes[0] !== 0x47 || bytes[1] !== 0x49 || bytes[2] !== 0x46) {
    return { frameCount: 0, totalDurationSec: 0 };
  }

  const packed = bytes[10];
  let pos = 13;
  if (packed & 0x80) {
    pos += 3 * (1 << ((packed & 0x07) + 1));
  }

  let frameCount = 0;
  let totalDurationSec = 0;
  let pendingDelaySec: number | null = null;

  const skipSubBlocks = () => {
    while (pos < bytes.length) {
      const len = bytes[pos++];
      if (len === 0) break;
      pos += len;
    }
  };

  while (pos < bytes.length) {
    const marker = bytes[pos++];
    if (marker === 0x3b) break; // Trailer
    if (marker === 0x21) {
      if (pos >= bytes.length) break;
      const label = bytes[pos++];
      if (label === 0xf9) {
        // Graphic Control Extension
        if (pos >= bytes.length) break;
        const blockSize = bytes[pos++];
        if (blockSize >= 4 && pos + blockSize <= bytes.length) {
          const delayCs = bytes[pos + 1] | (bytes[pos + 2] << 8);
          // Match standard Chromium/HTML GIF timing: delays <= 10ms normalize to 100ms
          pendingDelaySec = delayCs <= 1 ? 0.1 : delayCs * 0.01;
        }
        pos += blockSize;
        skipSubBlocks();
      } else {
        skipSubBlocks();
      }
    } else if (marker === 0x2c) {
      // Image Descriptor
      if (pos + 9 > bytes.length) break;
      frameCount++;
      totalDurationSec += pendingDelaySec ?? 0.1;
      pendingDelaySec = null;
      const imgPacked = bytes[pos + 8];
      pos += 9;
      if (imgPacked & 0x80) {
        pos += 3 * (1 << ((imgPacked & 0x07) + 1));
      }
      if (pos >= bytes.length) break;
      pos++; // LZW minimum code size
      skipSubBlocks();
    } else {
      break;
    }
  }

  return { frameCount, totalDurationSec };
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

function computeFrameMeanDiff(a: RawFrameBuffer, b: RawFrameBuffer): number {
  const len = Math.min(a.rgba.length, b.rgba.length);
  if (len < 4) return 255;
  // Strided pixel sampling (~1 in 12 pixels) for fast, accurate perceptual diff
  const step = 48;
  let sum = 0;
  let samples = 0;
  for (let i = 0; i + 2 < len; i += step) {
    sum +=
      Math.abs(a.rgba[i] - b.rgba[i]) +
      Math.abs(a.rgba[i + 1] - b.rgba[i + 1]) +
      Math.abs(a.rgba[i + 2] - b.rgba[i + 2]);
    samples += 3;
  }
  return samples > 0 ? sum / samples : 255;
}

function isNearBlackFrame(frame: RawFrameBuffer): boolean {
  const len = frame.rgba.length;
  if (len < 4) return true;
  const step = 48;
  let sum = 0;
  let samples = 0;
  for (let i = 0; i + 2 < len; i += step) {
    sum += frame.rgba[i] + frame.rgba[i + 1] + frame.rgba[i + 2];
    samples += 3;
  }
  return samples > 0 ? sum / samples < 3.5 : true;
}

function blendRawFrames(from: RawFrameBuffer, to: RawFrameBuffer, alpha: number): RawFrameBuffer {
  const inv = 1 - alpha;
  const len = Math.min(from.rgba.length, to.rgba.length);
  const out = new Uint8ClampedArray(len);
  for (let i = 0; i < len; i += 4) {
    out[i] = Math.round(from.rgba[i] * inv + to.rgba[i] * alpha);
    out[i + 1] = Math.round(from.rgba[i + 1] * inv + to.rgba[i + 1] * alpha);
    out[i + 2] = Math.round(from.rgba[i + 2] * inv + to.rgba[i + 2] * alpha);
    out[i + 3] = Math.round(from.rgba[i + 3] * inv + to.rgba[i + 3] * alpha);
  }
  return { width: from.width, height: from.height, rgba: out };
}

/**
 * Eliminates video loop stutter by:
 * 1) Removing unpainted black frames and frozen audio-padded duplicate tail frames,
 * 2) Dropping duplicate loop-seam frames (last == first),
 * 3) Applying smoothstep overlap crossfade when loopMode === 'crossfade' and the clip isn't already naturally seamless.
 */
function prepareSeamlessLoopFrames(
  rawFrames: RawFrameBuffer[],
  loopMode: BgLoopMode = 'crossfade',
): RawFrameBuffer[] {
  if (rawFrames.length <= 2) return rawFrames;

  const frames = rawFrames.slice();

  // Drop accidental unpainted leading black frame if frame 1 has real picture
  if (frames.length >= 4 && isNearBlackFrame(frames[0]) && !isNearBlackFrame(frames[1])) {
    frames.shift();
  }

  // Trim frozen duplicate or black padding frames at the tail (up to 20% of total frames)
  const maxTailTrim = Math.max(1, Math.floor(frames.length * 0.2));
  let trimmed = 0;
  while (frames.length >= 4 && trimmed < maxTailTrim) {
    const last = frames[frames.length - 1];
    const prev = frames[frames.length - 2];
    const blackTail = isNearBlackFrame(last) && !isNearBlackFrame(frames[0]);
    const frozenTail = computeFrameMeanDiff(last, prev) < 1.4;
    if (blackTail || frozenTail) {
      frames.pop();
      trimmed++;
    } else {
      break;
    }
  }

  // If the last frame duplicates frame 0, remove it so frame 0 does not pause 2x at the seam
  if (frames.length >= 4 && computeFrameMeanDiff(frames[frames.length - 1], frames[0]) < 2.4) {
    frames.pop();
  }

  if (loopMode !== 'crossfade' || frames.length < 8) {
    return frames;
  }

  // If the source video is already a natural seamless loop, keep every frame sharp with no blending
  const seamDiff = computeFrameMeanDiff(frames[frames.length - 1], frames[0]);
  if (seamDiff < 9.5) {
    return frames;
  }

  // True overlap smoothstep crossfade: Out[M-1] flows continuously into frames[overlap] (= Out[0])
  const n = frames.length;
  const overlap = Math.max(3, Math.min(14, Math.floor(n / 4), Math.round(n * 0.16)));
  const outLen = n - overlap;
  if (outLen < 4) return frames;

  const out: RawFrameBuffer[] = [];
  for (let j = overlap; j < n - overlap; j++) {
    out.push(frames[j]);
  }
  for (let i = 0; i < overlap; i++) {
    const u = (i + 1) / (overlap + 1);
    const smoothAlpha = u * u * (3 - 2 * u);
    out.push(blendRawFrames(frames[n - overlap + i], frames[i], smoothAlpha));
  }
  return out;
}

async function decodeVideoFrames(
  file: File,
  maxFrames: number,
  maxW: number,
  maxH: number,
  coverToTarget: boolean,
  lang: AppLanguage,
  overrideFrameCount?: number,
  loopMode: BgLoopMode = 'normal',
): Promise<DecodedAnimationResult> {
  const containerMeta = (await probeMp4VideoMeta(file)) || (await probeWebmVideoMeta(file));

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
      const onReady = () => {
        if (video.readyState >= 2) {
          window.clearTimeout(timer);
          resolve();
        }
      };
      video.onloadeddata = () => {
        window.clearTimeout(timer);
        resolve();
      };
      video.onloadedmetadata = onReady;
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

    // Prefer exact video track duration (prevents sampling frozen audio-padding tail frames!)
    const elDuration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    const trackDuration =
      containerMeta?.durationSec && containerMeta.durationSec > 0 ? containerMeta.durationSec : 0;
    const duration =
      elDuration > 0 && trackDuration > 0
        ? Math.min(elDuration, trackDuration)
        : elDuration || trackDuration || 1;
    const srcW = video.videoWidth || maxW;
    const srcH = video.videoHeight || maxH;
    const outDims = coverToTarget ? { width: maxW, height: maxH } : fitDimensions(srcW, srcH, maxW, maxH);

    let detectedFps = containerMeta?.fps || 0;
    if (!detectedFps) {
      detectedFps = (await probeVideoFpsViaPlayback(video)) || 15;
    }

    const sampleSpan = Math.min(duration, MAX_VIDEO_SAMPLE_SPAN_SEC);
    const nativeFramesInFullVideo =
      containerMeta?.frameCount && containerMeta.frameCount >= 2
        ? containerMeta.frameCount
        : Math.max(2, Math.round(duration * detectedFps));
    const nativeFramesInSpan =
      duration <= MAX_VIDEO_SAMPLE_SPAN_SEC + 0.05
        ? nativeFramesInFullVideo
        : Math.max(2, Math.round(sampleSpan * detectedFps));

    const autoCount = Math.max(2, Math.min(maxFrames, nativeFramesInSpan));
    const count =
      typeof overrideFrameCount === 'number' && Number.isFinite(overrideFrameCount)
        ? Math.max(2, Math.min(maxFrames, Math.round(overrideFrameCount)))
        : autoCount;

    const canvas = document.createElement('canvas');
    canvas.width = outDims.width;
    canvas.height = outDims.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas unavailable');

    const rawFrames: RawFrameBuffer[] = [];
    const stepSec = sampleSpan / Math.max(1, count);
    const endMargin = Math.min(0.03, stepSec * 0.45);
    const maxSeekTime = Math.max(0, duration - endMargin);

    for (let i = 0; i < count; i++) {
      const t = Math.min(maxSeekTime, i * stepSec);
      const needsSeek = Math.abs(video.currentTime - t) >= 0.0015 || video.readyState < 2;
      if (needsSeek) {
        await new Promise<void>((resolve) => {
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            video.onseeked = null;
            resolve();
          };
          const tOut = window.setTimeout(finish, 1400);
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
      }

      if (coverToTarget) {
        drawCover(ctx, video, srcW, srcH, outDims.width, outDims.height);
      } else {
        ctx.clearRect(0, 0, outDims.width, outDims.height);
        ctx.drawImage(video, 0, 0, outDims.width, outDims.height);
      }
      const imgData = ctx.getImageData(0, 0, outDims.width, outDims.height);
      rawFrames.push({
        width: outDims.width,
        height: outDims.height,
        rgba: new Uint8ClampedArray(imgData.data),
      });
    }

    // Preserve exact 1.0x source frame timing based on raw sample step before overlap crossfade
    const interval = sampleSpan / Math.max(1, rawFrames.length);
    const finalFrames = prepareSeamlessLoopFrames(rawFrames, loopMode);
    const suggestedFrameDuration = clampFrameDuration(interval);
    return {
      frames: finalFrames,
      suggestedFrameDuration,
      sourceFrameCount: nativeFramesInFullVideo,
      sourceDurationSec: round1(duration),
      sourceFps: round1(detectedFps),
    };
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

async function decodeGifFrames(
  file: File,
  maxFrames: number,
  maxW: number,
  maxH: number,
  coverToTarget: boolean,
  overrideFrameCount?: number,
): Promise<DecodedAnimationResult> {
  const bytes = await file.arrayBuffer();
  const headerMeta = probeGifHeaderMeta(new Uint8Array(bytes));
  const DecoderCtor = getImageDecoderCtor();

  if (DecoderCtor) {
    try {
      const decoder = new DecoderCtor({ data: bytes, type: 'image/gif' });
      try {
        await decoder.tracks.ready;
        if (decoder.completed) {
          await decoder.completed;
        }
        const total = decoder.tracks.selectedTrack?.frameCount || headerMeta.frameCount || 1;
        const autoDesired = total <= 1 ? 1 : Math.min(total, maxFrames);
        const desired =
          total <= 1
            ? 1
            : typeof overrideFrameCount === 'number' && Number.isFinite(overrideFrameCount)
              ? Math.max(2, Math.min(total, Math.min(maxFrames, Math.round(overrideFrameCount))))
              : autoDesired;

        const frames: RawFrameBuffer[] = [];
        let decodedDurationSumSec = 0;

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
              decodedDurationSumSec += image.duration / 1_000_000;
            } else {
              decodedDurationSumSec += 0.1;
            }
          } finally {
            image.close();
          }
        }

        if (frames.length > 0) {
          const totalDurationSec =
            total === frames.length
              ? decodedDurationSumSec
              : headerMeta.totalDurationSec > 0
                ? headerMeta.totalDurationSec
                : (decodedDurationSumSec / frames.length) * total;

          const avgExtractedDur = totalDurationSec / frames.length;
          const nativeFps = totalDurationSec > 0 ? total / totalDurationSec : 10;

          return {
            frames,
            suggestedFrameDuration: clampFrameDuration(avgExtractedDur),
            sourceFrameCount: total,
            sourceDurationSec: round1(totalDurationSec),
            sourceFps: round1(nativeFps),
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
    const fallbackFps =
      headerMeta.frameCount > 0 && headerMeta.totalDurationSec > 0
        ? headerMeta.frameCount / headerMeta.totalDurationSec
        : 0;
    return {
      frames: [{ width: dims.width, height: dims.height, rgba: new Uint8ClampedArray(imgData.data) }],
      suggestedFrameDuration:
        headerMeta.frameCount > 0 && headerMeta.totalDurationSec > 0
          ? clampFrameDuration(headerMeta.totalDurationSec / headerMeta.frameCount)
          : 0.06,
      sourceFrameCount: Math.max(1, headerMeta.frameCount),
      sourceDurationSec: round1(headerMeta.totalDurationSec),
      sourceFps: round1(fallbackFps),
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
 * When `overrideFrameCount` is omitted, frame count and frame speed automatically match the source Video/GIF.
 */
export async function extractBackgroundMedia(
  file: File,
  lang: AppLanguage,
  overrideFrameCount?: number,
  loopMode: BgLoopMode = 'crossfade',
): Promise<ExtractedBgMedia> {
  const kind = detectFileKind(file);

  if (kind === 'video') {
    const res = await decodeVideoFrames(
      file,
      MAX_BG_MEDIA_FRAMES,
      480,
      270,
      true,
      lang,
      overrideFrameCount,
      loopMode,
    );
    const urls = res.frames.map(rawFrameToPngDataUrl).filter(Boolean);
    return {
      mediaType: urls.length > 1 ? 'video' : 'image',
      framesDataUrls: urls,
      staticDataUrl: urls[0] || '',
      suggestedFrameDuration: res.suggestedFrameDuration,
      extractedFrameCount: urls.length,
      sourceFrameCount: res.sourceFrameCount,
      sourceDurationSec: res.sourceDurationSec,
      sourceFps: res.sourceFps,
    };
  }

  if (kind === 'gif') {
    const res = await decodeGifFrames(
      file,
      MAX_BG_MEDIA_FRAMES,
      480,
      270,
      true,
      overrideFrameCount,
    );
    const urls = res.frames.map(rawFrameToPngDataUrl).filter(Boolean);
    return {
      mediaType: urls.length > 1 ? 'gif' : 'image',
      framesDataUrls: urls,
      staticDataUrl: urls[0] || '',
      suggestedFrameDuration: res.suggestedFrameDuration,
      extractedFrameCount: urls.length,
      sourceFrameCount: res.sourceFrameCount,
      sourceDurationSec: res.sourceDurationSec,
      sourceFps: res.sourceFps,
    };
  }

  const single = await decodeStaticImageFrame(file, 640, 360, true);
  const url = rawFrameToPngDataUrl(single);
  return {
    mediaType: 'image',
    framesDataUrls: [url],
    staticDataUrl: url,
    suggestedFrameDuration: 0.04,
    extractedFrameCount: 1,
    sourceFrameCount: 1,
    sourceDurationSec: 0,
    sourceFps: 0,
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
 * and produce transparent chroma-keyed RGBA PNG frames matched to the source Video/GIF.
 */
export async function extractAndValidateGreenScreen(
  file: File,
  threshold: number,
  smoothness: number,
  lang: AppLanguage,
  overrideFrameCount?: number,
): Promise<GreenScreenExtractionResult> {
  const kind = detectFileKind(file);
  let rawFrames: RawFrameBuffer[] = [];
  let suggestedFrameDuration = 0.05;
  let sourceFrameCount = 1;
  let sourceDurationSec = 0;
  let sourceFps = 0;

  if (kind === 'video') {
    const res = await decodeVideoFrames(
      file,
      MAX_OVERLAY_MEDIA_FRAMES,
      480,
      270,
      false,
      lang,
      overrideFrameCount,
    );
    rawFrames = res.frames;
    suggestedFrameDuration = res.suggestedFrameDuration;
    sourceFrameCount = res.sourceFrameCount;
    sourceDurationSec = res.sourceDurationSec;
    sourceFps = res.sourceFps;
  } else if (kind === 'gif') {
    const res = await decodeGifFrames(
      file,
      MAX_OVERLAY_MEDIA_FRAMES,
      480,
      270,
      false,
      overrideFrameCount,
    );
    rawFrames = res.frames;
    suggestedFrameDuration = res.suggestedFrameDuration;
    sourceFrameCount = res.sourceFrameCount;
    sourceDurationSec = res.sourceDurationSec;
    sourceFps = res.sourceFps;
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
    extractedFrameCount: keyedDataUrls.length,
    sourceFrameCount,
    sourceDurationSec,
    sourceFps,
    greenPercent: check.greenPercent,
  };
}
