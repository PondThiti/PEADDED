import { createOggEncoder, type WasmMediaEncoder } from 'wasm-media-encoders';
import { tr } from '../../shared/i18n';
import type { AppLanguage } from '../../shared/types';

interface OggConvertOptions {
  channels: 1 | 2;
  quality: number;
  trimStartSec?: number;
  trimEndSec?: number;
  volume?: number;
  fadeInSec?: number;
  fadeOutSec?: number;
  normalize?: boolean;
  lang?: AppLanguage;
}

interface OggConvertResult {
  oggBytes: Uint8Array;
  durationSec: number;
}

let sharedEncoderPromise: Promise<WasmMediaEncoder<'audio/ogg'>> | null = null;

async function getOggEncoder(): Promise<WasmMediaEncoder<'audio/ogg'>> {
  if (!sharedEncoderPromise) {
    sharedEncoderPromise = createOggEncoder();
  }
  return sharedEncoderPromise;
}

export async function decodeAudioBytes(bytes: Uint8Array): Promise<AudioBuffer> {
  const ctx = new AudioContext();
  try {
    const copy = bytes.slice().buffer;
    return await ctx.decodeAudioData(copy);
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

export function extractWaveformPeaks(audioBuffer: AudioBuffer, barCount = 120): number[] {
  const ch0 = audioBuffer.getChannelData(0);
  const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : null;
  const total = ch0.length;
  if (total === 0) return new Array(barCount).fill(0);

  const blockSize = Math.max(1, Math.floor(total / barCount));
  const step = Math.max(1, Math.floor(blockSize / 48));
  const peaks: number[] = [];

  for (let b = 0; b < barCount; b++) {
    const start = b * blockSize;
    const end = Math.min(total, start + blockSize);
    let maxVal = 0;
    for (let i = start; i < end; i += step) {
      const a0 = Math.abs(ch0[i]);
      const a1 = ch1 ? Math.abs(ch1[i]) : a0;
      const v = a0 > a1 ? a0 : a1;
      if (v > maxVal) maxVal = v;
    }
    peaks.push(maxVal);
  }
  return peaks;
}

export async function convertAudioBytesToOgg(
  rawBytes: Uint8Array,
  options: OggConvertOptions,
  onProgress?: (percent: number, stage: string) => void,
): Promise<OggConvertResult> {
  const lang: AppLanguage = options.lang || 'th';
  const targetChannels: 1 | 2 = options.channels === 1 ? 1 : 2;
  const targetSampleRate = 44100;
  const trimStart = Math.max(0, options.trimStartSec ?? 0);
  const fadeIn = Math.max(0, options.fadeInSec ?? 0);
  const fadeOut = Math.max(0, options.fadeOutSec ?? 0);
  const volume = Math.max(0, Math.min(1.5, options.volume ?? 1));

  onProgress?.(10, tr(lang, 'ถอดรหัสไฟล์เสียง...', 'Decoding audio...'));
  const decoded = await decodeAudioBytes(rawBytes);
  const fullDuration = decoded.duration;
  const trimEnd =
    typeof options.trimEndSec === 'number' && options.trimEndSec > trimStart
      ? Math.min(fullDuration, options.trimEndSec)
      : fullDuration;

  const outDuration = Math.max(0.2, trimEnd - trimStart);
  const targetFrames = Math.max(1, Math.ceil(outDuration * targetSampleRate));

  onProgress?.(
    25,
    tr(lang, 'ตัดช่วงและปรับความถี่เป็น 44.1kHz...', 'Trimming & resampling to 44.1kHz...'),
  );
  const offline = new OfflineAudioContext(targetChannels, targetFrames, targetSampleRate);
  const srcNode = offline.createBufferSource();
  srcNode.buffer = decoded;
  srcNode.connect(offline.destination);
  srcNode.start(0, trimStart, outDuration);

  const rendered = await offline.startRendering();
  const channelArrays: Float32Array[] = [];
  for (let c = 0; c < targetChannels; c++) {
    channelArrays.push(new Float32Array(rendered.getChannelData(c)));
  }

  if (options.normalize) {
    let peak = 0;
    for (const ch of channelArrays) {
      for (let i = 0; i < ch.length; i++) {
        const v = Math.abs(ch[i]);
        if (v > peak) peak = v;
      }
    }
    if (peak > 0.001) {
      const gain = Math.min(3.5, 0.891 / peak);
      for (const ch of channelArrays) {
        for (let i = 0; i < ch.length; i++) {
          const s = ch[i] * gain;
          ch[i] = s > 1 ? 1 : s < -1 ? -1 : s;
        }
      }
    }
  }

  if (Math.abs(volume - 1) > 0.01) {
    for (const ch of channelArrays) {
      for (let i = 0; i < ch.length; i++) {
        const s = ch[i] * volume;
        ch[i] = s > 1 ? 1 : s < -1 ? -1 : s;
      }
    }
  }

  const totalLen = channelArrays[0].length;
  if (fadeIn > 0.01) {
    const fadeInSamples = Math.min(totalLen, Math.floor(fadeIn * targetSampleRate));
    for (const ch of channelArrays) {
      for (let i = 0; i < fadeInSamples; i++) {
        ch[i] *= i / fadeInSamples;
      }
    }
  }
  if (fadeOut > 0.01) {
    const fadeOutSamples = Math.min(totalLen, Math.floor(fadeOut * targetSampleRate));
    const fadeStart = totalLen - fadeOutSamples;
    for (const ch of channelArrays) {
      for (let i = 0; i < fadeOutSamples; i++) {
        ch[fadeStart + i] *= 1 - i / fadeOutSamples;
      }
    }
  }

  onProgress?.(42, tr(lang, 'เข้ารหัส Ogg Vorbis (.ogg)...', 'Encoding Ogg Vorbis (.ogg)...'));
  const encoder = await getOggEncoder();
  encoder.configure({
    channels: targetChannels,
    sampleRate: targetSampleRate,
    vbrQuality: Math.max(-1, Math.min(10, options.quality)),
  });

  const chunks: Uint8Array[] = [];
  let totalEncodedBytes = 0;
  const chunkSize = targetSampleRate * 2;

  for (let pos = 0; pos < totalLen; pos += chunkSize) {
    const end = Math.min(totalLen, pos + chunkSize);
    const slice = channelArrays.map((ch) => ch.subarray(pos, end));
    const encoded = encoder.encode(slice);
    if (encoded.length > 0) {
      const copy = new Uint8Array(encoded.length);
      copy.set(encoded);
      chunks.push(copy);
      totalEncodedBytes += copy.length;
    }
    const pct = 42 + Math.round((end / totalLen) * 53);
    const encodePct = Math.round((end / totalLen) * 100);
    onProgress?.(
      pct,
      tr(lang, `แปลงเป็น .ogg (${encodePct}%)...`, `Encoding .ogg (${encodePct}%)...`),
    );
    await new Promise<void>((r) => setTimeout(r, 0));
  }

  const tail = encoder.finalize();
  if (tail.length > 0) {
    const copy = new Uint8Array(tail.length);
    copy.set(tail);
    chunks.push(copy);
    totalEncodedBytes += copy.length;
  }

  const merged = new Uint8Array(totalEncodedBytes);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }

  onProgress?.(100, tr(lang, 'เสร็จแล้ว', 'Done'));
  return { oggBytes: merged, durationSec: outDuration };
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
