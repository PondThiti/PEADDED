import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  createDefaultScreenLayouts,
  getButtonActionMeta,
  getDefaultGridDims,
  getScreenMeta,
  GUI_SCREEN_CATALOG,
  mergeScreenLayouts,
  resolveBedrockButtonName,
  type GuiButtonIconId,
  type GuiScreenId,
  type GuiScreenLayout,
  type GuiScreenMeta,
  type GuiWidgetLayout,
} from '../shared/guiScreens';
import type {
  AnimePresetId,
  AvatarFrameStyle,
  AvatarNamePosition,
  BgLoopMode,
  CustomFontEntry,
  GuiButtonStyle,
  GuiConfig,
  GuiMediaPayload,
  GuiTextAlign,
  GuiTextDirection,
  LoadedGuiProjectMedia,
  LoadingLogoMode,
  MusicTrackMeta,
  NomeDesuFontType,
} from '../shared/types';
import {
  createBorderFramePng,
  createHotbarSelectorPng,
  createRoundedNineSlicePng,
  createSolidPng,
  createUiIconPng,
  encodePngRgba,
  hexToRgb,
  type RgbaTuple,
} from './pngEncoder';
import { StreamingZipWriter } from './streamingZip';

export const DEFAULT_GUI_CONFIG: GuiConfig = {
  packName: 'My GrangGlamTud Anime UI',
  description: 'Custom GrangGlamTud Studio resource pack built with PEADDED v0.3.9',
  author: 'PEADDED Creator',
  version: [1, 0, 0],
  minEngineVersion: [1, 17, 0],
  animePreset: 'sakura_drift',
  useBackgroundAnimation: true,
  frameDuration: 0.04,
  frameCount: 12,
  accentHex: '#3b82f6',
  buttonStyle: 'glass',
  gradientAlpha: 0.78,
  blackOverlayAlpha: 0.65,
  useGradientRenderer: true,
  fontType: 'smooth',
  hideEnchantedText: true,
  enableChunkPosition: true,
  enableHighlightItems: true,
  showBackButtonLabel: true,
  hasCustomPackIcon: false,
  bgMediaType: 'preset',
  bgLoopMode: 'crossfade',
  uniformGridSlotSize: 18,
  uniformGridSlotGap: 2,
  customAnimEnabled: false,
  customAnimFrameDuration: 0.05,
  customAnimFit: 'contain',
  chromaKeyThreshold: 0.44,
  chromaKeySmoothness: 0.12,
  customFonts: [],
  defaultTextAlign: 'left',
  defaultTextDirection: 'ltr',
  loadingLogoMode: 'default',
  loadingLogoText: 'MINECRAFT',
  loadingLogoColor: '#ffffff',
  loadingLogoAlign: 'center',
  loadingLogoFontScale: 2.2,
  hasCustomLoadingLogo: false,
  customUiOverrides: {},
  screens: createDefaultScreenLayouts(),
};

const CUSTOM_LAYOUT_SCREEN_IDS = new Set<GuiScreenId>([
  'start_screen',
  'pause_screen',
  'death_screen',
  'progress_screen',
]);

const UI_ICON_LIST: string[] = [
  'play',
  'settings',
  'store',
  'skin',
  'achievements',
  'create',
  'friends',
  'servers',
  'resume',
  'quit',
  'exit',
  'respawn',
  'menu',
  'back',
  'invite',
  'help',
  'chevron',
  'compass',
];

const NINESLICE_16_4 = JSON.stringify({ base_size: [16, 16], nineslice_size: 4 }, null, 2);
const NINESLICE_16_2 = JSON.stringify({ base_size: [16, 16], nineslice_size: 2 }, null, 2);

const FADE_SCREEN_ANIMATIONS = [
  '@common.screen_exit_animation_push_fade',
  '@common.screen_exit_animation_pop_fade',
  '@common.screen_entrance_animation_push_fade',
  '@common.screen_entrance_animation_pop_fade',
];

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function pct(n: number): string {
  return `${Number(n.toFixed(1))}%`;
}

function pad3(n: number): string {
  return String(n).padStart(3, '0');
}

function rgbFloat(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex);
  return [
    Number((r / 255).toFixed(3)),
    Number((g / 255).toFixed(3)),
    Number((b / 255).toFixed(3)),
  ];
}

function normalizeHexTag(hex: string): string {
  const clean = hex.replace('#', '').trim().toLowerCase();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  return /^[0-9a-f]{6}$/.test(full) ? full : '3b82f6';
}

function mixRgb(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [
    clampByte(a[0] * (1 - t) + b[0] * t),
    clampByte(a[1] * (1 - t) + b[1] * t),
    clampByte(a[2] * (1 - t) + b[2] * t),
  ];
}

function hasNonAscii(text: string): boolean {
  return /[^\x20-\x7E]/.test(text);
}

/**
 * Resolves a font choice (built-in Bedrock font or imported custom TTF/OTF registered in font_metadata.json).
 */
function resolveBedrockFont(
  fontType: NomeDesuFontType | string | undefined,
  role: 'title' | 'button' | 'body',
  sampleText = '',
  registeredCustomFontNames?: Set<string>,
): string {
  const clean = (fontType || '').trim();
  if (clean && registeredCustomFontNames?.has(clean)) {
    return clean;
  }
  if (clean === 'default' || clean === 'ComicRelief') {
    return 'default';
  }
  if (role === 'title' && (clean === 'MinecraftTen' || clean === 'SamsungOne700')) {
    return hasNonAscii(sampleText) ? 'smooth' : 'MinecraftTen';
  }
  return 'smooth';
}

function buildFontMetadataJson(customFonts: CustomFontEntry[]): Record<string, unknown> {
  const customEntries = customFonts.map((f) => {
    const stem = f.fileName.replace(/\.(ttf|otf)$/i, '');
    return {
      font_format: 'ttf',
      font_name: f.fontName,
      version: 1,
      font_file: `nomedesu_res/nomedesu_font/${stem}`,
      lowPerformanceCompatible: true,
    };
  });

  // Always preserve vanilla MinecraftTen, OldSmoothFont, and vanilla font_aliases so built-in UI never breaks
  return {
    version: 1,
    fonts: [
      {
        font_format: 'ttf',
        font_name: 'MinecraftTen',
        version: 1,
        font_file: 'font/minecraft-ten',
        lowPerformanceCompatible: false,
      },
      ...customEntries,
      {
        font_format: 'msdf',
        font_name: 'OldSmoothFont',
        font_file: 'font/smooth/smooth_',
      },
    ],
    font_aliases: [
      {
        alias: 'SmoothFontLatin',
        fonts: [
          { font_reference: 'OldSmoothFont' },
          {
            font_reference: 'UnicodeFont',
            font_scale: 1.0,
            font_ranges: [
              { first: 0, last: 44397 },
              { first: 54620, last: 54620 },
              { first: 50612, last: 50612 },
              { first: 45824, last: 45824 },
              { first: 48124, last: 48124 },
              { first: 57344, last: 57599 },
              { first: 57856, last: 63743 },
            ],
          },
        ],
      },
      {
        alias: 'SmoothFontWithHangulFallback',
        fonts: [
          { font_reference: 'OldSmoothFont' },
          { font_reference: 'UnicodeFont', font_scale: 1.0, font_ranges: [{ first: 44032, last: 55203 }] },
          { font_reference: 'OldSmoothFont' },
          { font_reference: 'UnicodeFont', font_scale: 1.0, font_ranges: [{ first: 57344, last: 57599 }, { first: 57856, last: 63743 }] },
        ],
      },
      {
        alias: 'SmoothWithEmoticons',
        fonts: [
          { font_reference: 'OldSmoothFont' },
          { font_reference: 'UnicodeFont', font_scale: 1.0, font_ranges: [{ first: 44032, last: 55203 }] },
          { font_reference: 'OldSmoothFont' },
          { font_reference: 'UnicodeFont', font_scale: 0.65, font_ranges: [{ first: 57600, last: 57855 }] },
        ],
      },
      {
        alias: 'MinecraftTenEmoticon',
        fonts: [
          { font_reference: 'MinecraftTen' },
          { font_reference: 'unicode', font_ranges: [{ first: 57344, last: 63743 }] },
        ],
      },
      {
        alias: 'SmoothSmall',
        font_scale_factor_override: 1,
        fonts: [
          { font_reference: 'OldSmoothFont' },
          {
            font_reference: 'UnicodeFont',
            font_ranges: [
              { first: 54620, last: 54620 },
              { first: 44397, last: 44397 },
              { first: 50612, last: 50612 },
              { first: 45824, last: 45824 },
              { first: 48124, last: 48124 },
              { first: 57344, last: 63743 },
            ],
          },
        ],
      },
    ],
  };
}

function resolveAnchorForAlign(align: GuiTextAlign): 'left_middle' | 'center' | 'right_middle' {
  if (align === 'center') return 'center';
  if (align === 'right') return 'right_middle';
  return 'left_middle';
}

function resolveActionIconPath(icon: GuiButtonIconId): string {
  if (icon === 'none') return '';
  return `nomedesu_res/nomedesu_icon/${icon}`;
}

function renderAnimeFramePng(
  preset: AnimePresetId,
  accentHex: string,
  frameIdx: number,
  totalFrames: number,
  width = 320,
  height = 180,
): Buffer {
  const rgba = new Uint8Array(width * height * 4);
  const [ar, ag, ab] = hexToRgb(accentHex);
  const t = (frameIdx / Math.max(1, totalFrames)) * Math.PI * 2;

  const palettes: Record<
    AnimePresetId,
    { top: [number, number, number]; bottom: [number, number, number]; particle: [number, number, number] }
  > = {
    sakura_drift: { top: [26, 20, 34], bottom: [48, 30, 44], particle: [244, 172, 196] },
    night_sky: { top: [12, 18, 34], bottom: [22, 34, 58], particle: [190, 220, 255] },
    amber_dusk: { top: [34, 22, 18], bottom: [68, 40, 26], particle: [252, 204, 136] },
    snow_petals: { top: [18, 25, 34], bottom: [34, 46, 62], particle: [232, 244, 255] },
    static_custom: { top: [18, 22, 29], bottom: [28, 34, 46], particle: [ar, ag, ab] },
  };

  const pal = palettes[preset] || palettes.sakura_drift;

  for (let y = 0; y < height; y++) {
    const ny = y / (height - 1);
    const baseR = pal.top[0] + (pal.bottom[0] - pal.top[0]) * ny;
    const baseG = pal.top[1] + (pal.bottom[1] - pal.top[1]) * ny;
    const baseB = pal.top[2] + (pal.bottom[2] - pal.top[2]) * ny;

    const horizon = height * 0.72 + Math.sin(t + y * 0.01) * 4;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const wave =
        height * 0.76 +
        Math.sin((x / width) * Math.PI * 3 + t) * 7 +
        Math.cos((x / width) * Math.PI * 6 - t * 0.5) * 3;
      const mixAccent = y > wave ? 0.14 : y > horizon ? 0.05 : 0;

      rgba[idx] = Math.min(255, Math.round(baseR * (1 - mixAccent) + ar * mixAccent));
      rgba[idx + 1] = Math.min(255, Math.round(baseG * (1 - mixAccent) + ag * mixAccent));
      rgba[idx + 2] = Math.min(255, Math.round(baseB * (1 - mixAccent) + ab * mixAccent));
      rgba[idx + 3] = 255;
    }
  }

  const particleCount = preset === 'static_custom' ? 8 : 26;
  for (let p = 0; p < particleCount; p++) {
    const seedX = (p * 73) % width;
    const seedY = (p * 41) % height;
    const driftX = (seedX + (frameIdx / totalFrames) * width * 0.65 + Math.sin(t + p) * 10) % width;
    const driftY = (seedY + (frameIdx / totalFrames) * height + Math.cos(t + p * 0.7) * 5) % height;
    const radius = p % 4 === 0 ? 3 : 2;
    const cx = Math.floor(driftX < 0 ? driftX + width : driftX);
    const cy = Math.floor(driftY < 0 ? driftY + height : driftY);

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy > radius * radius) continue;
        const px = cx + dx;
        const py = cy + dy;
        if (px < 0 || px >= width || py < 0 || py >= height) continue;
        const idx = (py * width + px) * 4;
        const alpha = 0.78;
        rgba[idx] = Math.round(rgba[idx] * (1 - alpha) + pal.particle[0] * alpha);
        rgba[idx + 1] = Math.round(rgba[idx + 1] * (1 - alpha) + pal.particle[1] * alpha);
        rgba[idx + 2] = Math.round(rgba[idx + 2] * (1 - alpha) + pal.particle[2] * alpha);
      }
    }
  }

  return encodePngRgba(width, height, rgba);
}

export function renderPackIconPng(accentHex: string): Buffer {
  const size = 128;
  const rgba = new Uint8Array(size * size * 4);
  const [ar, ag, ab] = hexToRgb(accentHex);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const inBorder = x < 8 || x >= size - 8 || y < 8 || y >= size - 8;
      const inInner = x >= 28 && x < size - 28 && y >= 28 && y < size - 28;
      const inBar = x >= 44 && x < size - 44 && y >= 54 && y < 74;

      if (inBorder) {
        rgba[idx] = ar;
        rgba[idx + 1] = ag;
        rgba[idx + 2] = ab;
      } else if (inBar) {
        rgba[idx] = 244;
        rgba[idx + 1] = 247;
        rgba[idx + 2] = 252;
      } else if (inInner) {
        rgba[idx] = Math.round(ar * 0.85);
        rgba[idx + 1] = Math.round(ag * 0.85);
        rgba[idx + 2] = Math.round(ab * 0.85);
      } else {
        rgba[idx] = 20;
        rgba[idx + 1] = 24;
        rgba[idx + 2] = 32;
      }
      rgba[idx + 3] = 255;
    }
  }

  return encodePngRgba(size, size, rgba);
}

export function decodeDataUrlPng(dataUrl?: string | null): Buffer | null {
  if (!dataUrl) return null;
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
  if (!match) return null;
  try {
    return Buffer.from(match[2], 'base64');
  } catch {
    return null;
  }
}

function readNumberedFrameDataUrls(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  try {
    const entries = fs
      .readdirSync(dir)
      .map((name) => {
        const m = name.match(/^(\d+)_frame\.png$/i);
        return m ? { idx: Number(m[1]), name } : null;
      })
      .filter((x): x is { idx: number; name: string } => x !== null)
      .sort((a, b) => a.idx - b.idx);

    const out: string[] = [];
    for (const e of entries) {
      const buf = fs.readFileSync(path.join(dir, e.name));
      out.push(`data:image/png;base64,${buf.toString('base64')}`);
    }
    return out;
  } catch {
    return [];
  }
}

function countNumberedFrames(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  try {
    return fs.readdirSync(dir).filter((name) => /^\d+_frame\.png$/i.test(name)).length;
  } catch {
    return 0;
  }
}

function cleanStaleNumberedFrames(dir: string, keepCount: number): void {
  if (!fs.existsSync(dir)) return;
  try {
    for (const name of fs.readdirSync(dir)) {
      const m = name.match(/^(\d+)_frame\.png$/i);
      if (m && Number(m[1]) >= keepCount) {
        fs.unlinkSync(path.join(dir, name));
      }
    }
  } catch {
    // ignore cleanup error
  }
}

export function loadNomeDesuProjectMedia(
  projectDir: string,
  config: GuiConfig,
): LoadedGuiProjectMedia {
  const result: LoadedGuiProjectMedia = {
    bgFramesDataUrls: [],
    animOverlayFramesDataUrls: [],
  };

  if (config.hasCustomPackIcon) {
    const iconPath = path.join(projectDir, 'pack_icon.png');
    if (fs.existsSync(iconPath)) {
      try {
        result.packIconDataUrl = `data:image/png;base64,${fs.readFileSync(iconPath).toString('base64')}`;
      } catch {
        // ignore
      }
    }
  }

  if (config.bgMediaType === 'video' || config.bgMediaType === 'gif') {
    const framesDir = path.join(projectDir, 'nomedesu_background', 'nomedesu_background_frame');
    result.bgFramesDataUrls = readNumberedFrameDataUrls(framesDir);
    if (result.bgFramesDataUrls[0]) {
      result.bgStaticDataUrl = result.bgFramesDataUrls[0];
    }
  } else if (config.bgMediaType === 'image') {
    const staticPath = path.join(
      projectDir,
      'nomedesu_background',
      'nomedesu_background_static.png',
    );
    if (fs.existsSync(staticPath)) {
      try {
        result.bgStaticDataUrl = `data:image/png;base64,${fs.readFileSync(staticPath).toString('base64')}`;
      } catch {
        // ignore
      }
    }
  }

  if (config.customAnimEnabled) {
    const overlayDir = path.join(projectDir, 'nomedesu_background', 'nomedesu_overlay_frame');
    result.animOverlayFramesDataUrls = readNumberedFrameDataUrls(overlayDir);
  }

  const loadingLogoPath = path.join(projectDir, 'nomedesu_res', 'nomedesu_logo', 'loading_logo.png');
  if (fs.existsSync(loadingLogoPath)) {
    try {
      result.loadingLogoDataUrl = `data:image/png;base64,${fs.readFileSync(loadingLogoPath).toString('base64')}`;
    } catch {
      // ignore
    }
  }

  if (Array.isArray(config.customFonts) && config.customFonts.length > 0) {
    const fontDataUrls: Record<string, string> = {};
    for (const font of config.customFonts) {
      const fPath = path.join(projectDir, 'nomedesu_res', 'nomedesu_font', font.fileName);
      if (fs.existsSync(fPath)) {
        try {
          const ext = path.extname(font.fileName).toLowerCase();
          const mime = ext === '.otf' ? 'font/otf' : 'font/ttf';
          fontDataUrls[font.fontName] = `data:${mime};base64,${fs.readFileSync(fPath).toString('base64')}`;
        } catch {
          // ignore
        }
      }
    }
    if (Object.keys(fontDataUrls).length > 0) {
      result.customFontDataUrls = fontDataUrls;
    }
  }

  return result;
}

const MAX_BG_PACK_FRAMES = 120;
const MAX_OVERLAY_PACK_FRAMES = 60;
const MAX_PRESET_PACK_FRAMES = 24;
const MIN_PACK_FRAME_DURATION = 0.016;
const MAX_PACK_FRAME_DURATION = 2.0;

function normalizePackFrameDuration(raw?: number, fallback = 0.04): number {
  const val = typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? raw : fallback;
  return Number(Math.max(MIN_PACK_FRAME_DURATION, Math.min(MAX_PACK_FRAME_DURATION, val)).toFixed(3));
}

/**
 * Generates rock-solid single-chain stack_panel offset animations modeled after Solo Leveling UI's rg_bg.
 * Eliminates frame timer drift and supports 2..120 background frames and 1..60 green-screen overlay frames.
 */
function buildFrameChainJson(
  bgAnimated: boolean,
  bgFrameCount: number,
  bgFrameDuration: number,
  overlayFrameCount: number,
  overlayFrameDuration: number,
  overlayFill: boolean,
  bgLoopMode: BgLoopMode = 'crossfade',
): Record<string, unknown> {
  const safeBgDur = normalizePackFrameDuration(bgFrameDuration, 0.04);
  const safeOvDur = normalizePackFrameDuration(overlayFrameDuration, 0.05);
  const anims: Record<string, unknown> = {};

  let bgRootControls: Array<Record<string, unknown>> = [];
  if (bgAnimated && bgFrameCount >= 2) {
    const count = Math.max(2, Math.min(MAX_BG_PACK_FRAMES, Math.round(bgFrameCount)));
    const stackControls: Array<Record<string, unknown>> = [];
    for (let i = 0; i < count; i++) {
      stackControls.push({
        [`f_${pad3(i)}@nomedesu_background.nomedesu_animation_bg_path`]: {
          $nomedesu_image_frame: `${i}`,
        },
      });
    }

    // Build playback sequence: normal/crossfade plays 0..count-1; pingpong reverses count-2..1 without duplicate endpoints
    const seqIndices: number[] = [];
    for (let i = 0; i < count; i++) seqIndices.push(i);
    if (bgLoopMode === 'pingpong' && count >= 3) {
      for (let i = count - 2; i >= 1; i--) seqIndices.push(i);
    }

    for (let s = 0; s < seqIndices.length; s++) {
      const frameIdx = seqIndices[s];
      const nextStep = (s + 1) % seqIndices.length;
      anims[`bg_frame_${pad3(s)}@nomedesu_background.nomedesu_animation_bg_anim`] = {
        $nomedesu_animation_bg_offset: [0, frameIdx === 0 ? '0%' : `-${frameIdx * 100}%`],
        next: `@nomedesu_background.bg_frame_${pad3(nextStep)}`,
      };
    }

    bgRootControls = [
      {
        nomedesu_bg_stack: {
          type: 'stack_panel',
          orientation: 'vertical',
          size: ['100%', '100%'],
          anchor_from: 'top_left',
          anchor_to: 'top_left',
          offset: '@nomedesu_background.bg_frame_000',
          controls: stackControls,
        },
      },
    ];
  }

  let overlayRootControls: Array<Record<string, unknown>> = [];
  if (overlayFrameCount === 1) {
    overlayRootControls = [
      {
        'overlay_frame_0@nomedesu_background.nomedesu_overlay_bg_path': {
          $nomedesu_overlay_frame: '0',
        },
      },
    ];
  } else if (overlayFrameCount >= 2) {
    const oCount = Math.min(MAX_OVERLAY_PACK_FRAMES, Math.round(overlayFrameCount));
    const ovStackControls: Array<Record<string, unknown>> = [];
    for (let i = 0; i < oCount; i++) {
      const nextIdx = (i + 1) % oCount;
      ovStackControls.push({
        [`ov_${pad3(i)}@nomedesu_background.nomedesu_overlay_bg_path`]: {
          $nomedesu_overlay_frame: `${i}`,
        },
      });
      anims[`ov_frame_${pad3(i)}@nomedesu_background.nomedesu_overlay_bg_anim`] = {
        $nomedesu_overlay_bg_offset: [0, i === 0 ? '0%' : `-${i * 100}%`],
        next: `@nomedesu_background.ov_frame_${pad3(nextIdx)}`,
      };
    }

    overlayRootControls = [
      {
        nomedesu_overlay_stack: {
          type: 'stack_panel',
          orientation: 'vertical',
          size: ['100%', '100%'],
          anchor_from: 'top_left',
          anchor_to: 'top_left',
          offset: '@nomedesu_background.ov_frame_000',
          controls: ovStackControls,
        },
      },
    ];
  }

  return {
    namespace: 'nomedesu_background',
    nomedesu_animation_background_frame: {
      type: 'panel',
      size: ['100%', '100%'],
      anchor_from: 'top_left',
      anchor_to: 'top_left',
      clips_children: true,
      controls: bgRootControls,
    },
    nomedesu_overlay_animation_frame: {
      type: 'panel',
      size: ['100%', '100%'],
      anchor_from: 'top_left',
      anchor_to: 'top_left',
      clips_children: true,
      controls: overlayRootControls,
    },
    'nomedesu_setting_static_background@nomedesu_common.nomedesu_setting_scr_background': {
      ignored: '(not $is_pregame)',
      '$nomedesu_scr_background_path|default': 'nomedesu_background/nomedesu_background_static',
    },
    'nomedesu_static_background@nomedesu_common.nomedesu_scr_background': {
      '$nomedesu_scr_background_path|default': 'nomedesu_background/nomedesu_background_static',
    },
    'nomedesu_animation_bg_path@nomedesu_common.empty_image': {
      size: ['100%', '100%'],
      texture: "('nomedesu_background/nomedesu_background_frame/' + $nomedesu_image_frame + '_frame')",
      fill: true,
    },
    'nomedesu_overlay_bg_path@nomedesu_common.empty_image': {
      size: ['100%', '100%'],
      texture: "('nomedesu_background/nomedesu_overlay_frame/' + $nomedesu_overlay_frame + '_frame')",
      fill: overlayFill,
      keep_ratio: !overlayFill,
    },
    nomedesu_animation_bg_anim: {
      anim_type: 'offset',
      easing: 'linear',
      duration: safeBgDur,
      from: '$nomedesu_animation_bg_offset',
      to: '$nomedesu_animation_bg_offset',
    },
    nomedesu_overlay_bg_anim: {
      anim_type: 'offset',
      easing: 'linear',
      duration: safeOvDur,
      from: '$nomedesu_overlay_bg_offset',
      to: '$nomedesu_overlay_bg_offset',
    },
    ...anims,
  };
}

interface ButtonTextureSet {
  primaryDefault: Buffer;
  primaryHover: Buffer;
  primaryPressed: Buffer;
  secondaryDefault: Buffer;
  secondaryHover: Buffer;
  secondaryPressed: Buffer;
  locked: Buffer;
}

function renderButtonTextureSet(accentHex: string, style: GuiButtonStyle): ButtonTextureSet {
  const accent = hexToRgb(accentHex);
  const brightAccent = mixRgb(accent, [255, 255, 255], 0.28);
  const deepAccent = mixRgb(accent, [10, 14, 22], 0.35);
  const darkTint = mixRgb([15, 20, 30], accent, 0.22);
  const deepDarkTint = mixRgb([12, 16, 26], accent, 0.36);

  const locked = createRoundedNineSlicePng({
    fill: [20, 24, 32, 145],
    border: [90, 100, 118, 120],
    topSheenAlpha: 0.04,
    bottomShadeAlpha: 0.14,
  });

  if (style === 'solid') {
    // Solo Leveling inspired vivid accent primary + crisp dark-slate beveled secondary
    return {
      primaryDefault: createRoundedNineSlicePng({
        fill: [accent[0], accent[1], accent[2], 242],
        border: [brightAccent[0], brightAccent[1], brightAccent[2], 255],
        topSheenAlpha: 0.22,
        bottomShadeAlpha: 0.32,
      }),
      primaryHover: createRoundedNineSlicePng({
        fill: [brightAccent[0], brightAccent[1], brightAccent[2], 250],
        border: [255, 255, 255, 235],
        topSheenAlpha: 0.28,
        bottomShadeAlpha: 0.24,
      }),
      primaryPressed: createRoundedNineSlicePng({
        fill: [deepAccent[0], deepAccent[1], deepAccent[2], 250],
        border: [accent[0], accent[1], accent[2], 255],
        topSheenAlpha: 0.06,
        bottomShadeAlpha: 0.12,
      }),
      secondaryDefault: createRoundedNineSlicePng({
        fill: [22, 27, 38, 228],
        border: [220, 228, 244, 120],
        topSheenAlpha: 0.12,
        bottomShadeAlpha: 0.28,
      }),
      secondaryHover: createRoundedNineSlicePng({
        fill: [darkTint[0], darkTint[1], darkTint[2], 242],
        border: [accent[0], accent[1], accent[2], 250],
        topSheenAlpha: 0.16,
        bottomShadeAlpha: 0.22,
        leftAccentBar: [accent[0], accent[1], accent[2], 240],
      }),
      secondaryPressed: createRoundedNineSlicePng({
        fill: [deepDarkTint[0], deepDarkTint[1], deepDarkTint[2], 248],
        border: [brightAccent[0], brightAccent[1], brightAccent[2], 255],
        topSheenAlpha: 0.05,
        bottomShadeAlpha: 0.12,
        leftAccentBar: [brightAccent[0], brightAccent[1], brightAccent[2], 255],
      }),
      locked,
    };
  }

  if (style === 'minimal') {
    // Sleek minimal transparent hover bars (BetMC inspired) with accent left stripe
    return {
      primaryDefault: createRoundedNineSlicePng({
        fill: [12, 16, 24, 168],
        border: [accent[0], accent[1], accent[2], 195],
        topSheenAlpha: 0.08,
        bottomShadeAlpha: 0.12,
        leftAccentBar: [accent[0], accent[1], accent[2], 255],
        cornerCut: 0,
      }),
      primaryHover: createRoundedNineSlicePng({
        fill: [darkTint[0], darkTint[1], darkTint[2], 222],
        border: [brightAccent[0], brightAccent[1], brightAccent[2], 245],
        topSheenAlpha: 0.12,
        bottomShadeAlpha: 0.1,
        leftAccentBar: [brightAccent[0], brightAccent[1], brightAccent[2], 255],
        cornerCut: 0,
      }),
      primaryPressed: createRoundedNineSlicePng({
        fill: [deepAccent[0], deepAccent[1], deepAccent[2], 238],
        border: [accent[0], accent[1], accent[2], 255],
        leftAccentBar: [255, 255, 255, 235],
        cornerCut: 0,
      }),
      secondaryDefault: createRoundedNineSlicePng({
        fill: [12, 16, 24, 118],
        border: [255, 255, 255, 36],
        cornerCut: 0,
      }),
      secondaryHover: createRoundedNineSlicePng({
        fill: [darkTint[0], darkTint[1], darkTint[2], 208],
        border: [accent[0], accent[1], accent[2], 220],
        leftAccentBar: [accent[0], accent[1], accent[2], 240],
        cornerCut: 0,
      }),
      secondaryPressed: createRoundedNineSlicePng({
        fill: [deepDarkTint[0], deepDarkTint[1], deepDarkTint[2], 235],
        border: [brightAccent[0], brightAccent[1], brightAccent[2], 245],
        leftAccentBar: [brightAccent[0], brightAccent[1], brightAccent[2], 255],
        cornerCut: 0,
      }),
      locked,
    };
  }

  // Default: 'glass' — exact 1-to-1 match to PEADDED Live Preview (dark glass + crisp accent border)
  return {
    primaryDefault: createRoundedNineSlicePng({
      fill: [15, 20, 30, 228],
      border: [accent[0], accent[1], accent[2], 250],
      topSheenAlpha: 0.12,
      bottomShadeAlpha: 0.2,
      leftAccentBar: [accent[0], accent[1], accent[2], 235],
    }),
    primaryHover: createRoundedNineSlicePng({
      fill: [darkTint[0], darkTint[1], darkTint[2], 240],
      border: [brightAccent[0], brightAccent[1], brightAccent[2], 255],
      topSheenAlpha: 0.18,
      bottomShadeAlpha: 0.16,
      leftAccentBar: [brightAccent[0], brightAccent[1], brightAccent[2], 255],
    }),
    primaryPressed: createRoundedNineSlicePng({
      fill: [deepAccent[0], deepAccent[1], deepAccent[2], 248],
      border: [255, 255, 255, 220],
      topSheenAlpha: 0.05,
      bottomShadeAlpha: 0.1,
      leftAccentBar: [255, 255, 255, 220],
    }),
    secondaryDefault: createRoundedNineSlicePng({
      fill: [18, 22, 30, 198],
      border: [255, 255, 255, 64],
      topSheenAlpha: 0.07,
      bottomShadeAlpha: 0.18,
    }),
    secondaryHover: createRoundedNineSlicePng({
      fill: [darkTint[0], darkTint[1], darkTint[2], 228],
      border: [accent[0], accent[1], accent[2], 245],
      topSheenAlpha: 0.13,
      bottomShadeAlpha: 0.16,
      leftAccentBar: [accent[0], accent[1], accent[2], 220],
    }),
    secondaryPressed: createRoundedNineSlicePng({
      fill: [deepDarkTint[0], deepDarkTint[1], deepDarkTint[2], 244],
      border: [brightAccent[0], brightAccent[1], brightAccent[2], 255],
      topSheenAlpha: 0.04,
      bottomShadeAlpha: 0.1,
      leftAccentBar: [brightAccent[0], brightAccent[1], brightAccent[2], 255],
    }),
    locked,
  };
}

/**
 * Generates nomedesu_ui/nomedesu_common/nomedesu_button.json modeled after Solo Leveling UI's button.json.
 * Extends common.button directly with custom 9-slice textures, action icons, shadowed labels, and hover/press states.
 */
function buildCustomButtonJson(buttonFont: string, style: GuiButtonStyle): Record<string, unknown> {
  const primaryDefaultIconColor = style === 'solid' ? [1.0, 1.0, 1.0] : '$button_icon_color';
  return {
    namespace: 'nomedesu_button',

    nomedesu_button_state_panel: {
      type: 'panel',
      size: ['100%', '100%'],
      controls: [
        {
          bg_image: {
            type: 'image',
            size: ['100%', '100%'],
            texture: '$state_bg_texture',
            layer: 1,
          },
        },
        {
          icon_image: {
            type: 'image',
            ignored: '(not $show_button_icon)',
            anchor_from: '$button_icon_anchor',
            anchor_to: '$button_icon_anchor',
            offset: '$state_icon_offset',
            size: [11, 11],
            texture: '$button_icon_texture',
            color: '$state_icon_color',
            layer: 3,
          },
        },
        {
          button_label: {
            type: 'label',
            anchor_from: '$button_label_anchor',
            anchor_to: '$button_label_anchor',
            offset: '$state_label_offset',
            size: '$button_label_size',
            max_size: '$button_label_max_size',
            text: '$button_text',
            text_alignment: '$button_label_alignment',
            color: '$state_text_color',
            font_type: '$button_font_type',
            backup_font_type: 'smooth',
            shadow: true,
            layer: 3,
          },
        },
        {
          chevron_image: {
            type: 'image',
            ignored: '(not $show_button_chevron)',
            anchor_from: '$button_chevron_anchor',
            anchor_to: '$button_chevron_anchor',
            offset: '$state_chevron_offset',
            size: [8, 8],
            texture: 'nomedesu_res/nomedesu_icon/chevron',
            color: '$state_chevron_color',
            alpha: 0.72,
            layer: 3,
          },
        },
      ],
    },

    'nomedesu_custom_button@common.button': {
      default_control: 'default',
      hover_control: 'hover',
      pressed_control: 'pressed',
      locked_control: 'locked',
      sound_name: 'random.click',
      sound_volume: 1.0,
      sound_pitch: 1.0,
      '$nomedesu_icon_color|default': [0.23, 0.51, 0.96],
      '$pressed_button_name|default': '$play_button_target',
      '$button_text|default': 'Button',
      '$button_font_type|default': buttonFont,
      '$show_button_icon|default': true,
      '$show_button_chevron|default': true,
      '$button_icon_texture|default': 'nomedesu_res/nomedesu_icon/play',
      '$button_icon_color|default': '$nomedesu_icon_color',
      '$button_default_icon_color|default': '$button_icon_color',
      '$button_default_texture|default': 'nomedesu_res/nomedesu_button/secondary_default',
      '$button_hover_texture|default': 'nomedesu_res/nomedesu_button/secondary_hover',
      '$button_pressed_texture|default': 'nomedesu_res/nomedesu_button/secondary_pressed',
      '$button_locked_texture|default': 'nomedesu_res/nomedesu_button/button_locked',
      '$button_default_text_color|default': [0.96, 0.97, 0.99],
      '$button_hover_text_color|default': [1.0, 1.0, 1.0],
      '$button_pressed_text_color|default': [1.0, 1.0, 1.0],
      '$button_locked_text_color|default': [0.62, 0.66, 0.72],
      '$button_icon_anchor|default': 'left_middle',
      '$button_chevron_anchor|default': 'right_middle',
      '$button_icon_default_offset|default': [8, 0],
      '$button_icon_hover_offset|default': [9, 0],
      '$button_icon_pressed_offset|default': [8, 1],
      '$button_chevron_default_offset|default': [-8, 0],
      '$button_chevron_hover_offset|default': [-6, 0],
      '$button_chevron_pressed_offset|default': [-8, 1],
      '$button_label_anchor|default': 'left_middle',
      '$button_label_alignment|default': 'left',
      '$button_label_size|default': ['100% - 36px', 'default'],
      '$button_label_max_size|default': ['100% - 32px', '100% - 4px'],
      '$button_label_offset|default': [24, 0],
      '$button_label_pressed_offset|default': [24, 1],
      button_mappings: [
        {
          from_button_id: 'button.menu_select',
          to_button_id: '$pressed_button_name',
          mapping_type: 'pressed',
        },
        {
          from_button_id: 'button.menu_ok',
          to_button_id: '$pressed_button_name',
          mapping_type: 'focused',
        },
      ],
      controls: [
        {
          'default@nomedesu_button.nomedesu_button_state_panel': {
            layer: 1,
            $state_bg_texture: '$button_default_texture',
            $state_text_color: '$button_default_text_color',
            $state_icon_color: '$button_default_icon_color',
            $state_chevron_color: [0.82, 0.86, 0.94],
            $state_icon_offset: '$button_icon_default_offset',
            $state_label_offset: '$button_label_offset',
            $state_chevron_offset: '$button_chevron_default_offset',
          },
        },
        {
          'hover@nomedesu_button.nomedesu_button_state_panel': {
            layer: 4,
            $state_bg_texture: '$button_hover_texture',
            $state_text_color: '$button_hover_text_color',
            $state_icon_color: [1.0, 1.0, 1.0],
            $state_chevron_color: [1.0, 1.0, 1.0],
            $state_icon_offset: '$button_icon_hover_offset',
            $state_label_offset: '$button_label_offset',
            $state_chevron_offset: '$button_chevron_hover_offset',
          },
        },
        {
          'pressed@nomedesu_button.nomedesu_button_state_panel': {
            layer: 5,
            $state_bg_texture: '$button_pressed_texture',
            $state_text_color: '$button_pressed_text_color',
            $state_icon_color: [1.0, 1.0, 1.0],
            $state_chevron_color: [1.0, 1.0, 1.0],
            $state_icon_offset: '$button_icon_pressed_offset',
            $state_label_offset: '$button_label_pressed_offset',
            $state_chevron_offset: '$button_chevron_pressed_offset',
          },
        },
        {
          'locked@nomedesu_button.nomedesu_button_state_panel': {
            layer: 1,
            $state_bg_texture: '$button_locked_texture',
            $state_text_color: '$button_locked_text_color',
            $state_icon_color: [0.55, 0.58, 0.64],
            $state_chevron_color: [0.45, 0.48, 0.54],
            $state_icon_offset: '$button_icon_default_offset',
            $state_label_offset: '$button_label_offset',
            $state_chevron_offset: '$button_chevron_default_offset',
          },
        },
      ],
    },

    'nomedesu_primary_button@nomedesu_button.nomedesu_custom_button': {
      $button_default_texture: 'nomedesu_res/nomedesu_button/primary_default',
      $button_hover_texture: 'nomedesu_res/nomedesu_button/primary_hover',
      $button_pressed_texture: 'nomedesu_res/nomedesu_button/primary_pressed',
      $button_default_icon_color: primaryDefaultIconColor,
      $button_default_text_color: [1.0, 1.0, 1.0],
    },

    'nomedesu_secondary_button@nomedesu_button.nomedesu_custom_button': {
      $button_default_texture: 'nomedesu_res/nomedesu_button/secondary_default',
      $button_hover_texture: 'nomedesu_res/nomedesu_button/secondary_hover',
      $button_pressed_texture: 'nomedesu_res/nomedesu_button/secondary_pressed',
    },
  };
}

/**
 * Generates ui/_global_variables.json (like Solo Leveling UI) so all vanilla screens
 * (Play, Settings, Inventory, Chest, Chat, Dialogs) share crisp white text and accent highlights.
 */
function buildGlobalVariablesJson(accentHex: string): Record<string, unknown> {
  const [r, g, b] = rgbFloat(accentHex);
  const accent = [r, g, b];
  const white = [1.0, 1.0, 1.0];
  const softLight = [0.88, 0.91, 0.96];
  const mutedLight = [0.68, 0.72, 0.78];

  return {
    $generic_button_text_color: white,

    $light_button_default_text_color: white,
    $light_button_hover_text_color: white,
    $light_button_pressed_text_color: white,
    $light_button_locked_text_color: mutedLight,

    $light_toggle_default_text_color: white,
    $light_toggle_hover_text_color: white,
    $light_toggle_checked_default_text_color: white,
    $light_toggle_checked_hover_text_color: white,

    $dark_button_default_text_color: white,
    $dark_button_hover_text_color: white,
    $dark_button_pressed_text_color: white,
    $dark_button_locked_text_color: mutedLight,

    $dark_toggle_default_text_color: white,
    $dark_toggle_hover_text_color: white,
    $dark_toggle_checked_default_text_color: white,
    $dark_toggle_checked_hover_text_color: white,

    $light_button_secondary_default_text_color: softLight,
    $light_button_secondary_hover_text_color: white,
    $light_button_secondary_pressed_text_color: white,
    $light_button_secondary_locked_text_color: mutedLight,

    $dark_button_secondary_default_text_color: [0.9, 0.92, 0.96, 1.0],
    $dark_button_secondary_hover_text_color: white,
    $dark_button_secondary_pressed_text_color: white,
    $dark_button_secondary_locked_text_color: mutedLight,

    $title_text_color: white,
    $pocket_title_text_color: white,
    $main_header_text_color: white,
    $sub_header_text_color: softLight,
    $body_text_color: white,
    $dark_body_text_color: softLight,
    $option_description_text_color: mutedLight,

    $tab_unchecked_text_color: softLight,
    $tab_unchecked_hover_text_color: white,
    $tab_unchecked_locked_text_color: mutedLight,
    $tab_unchecked_locked_hover_text_color: mutedLight,
    $tab_checked_text_color: white,
    $tab_checked_hover_text_color: white,
    $tab_checked_locked_text_color: softLight,
    $tab_checked_locked_hover_text_color: softLight,

    $tab_secondary_unchecked_text_color: softLight,
    $tab_secondary_unchecked_hover_text_color: white,
    $tab_secondary_checked_text_color: white,
    $tab_secondary_checked_hover_text_color: white,

    $light_glyph_default_color: softLight,
    $light_glyph_hover_color: white,
    $light_glyph_pressed_color: white,
    $light_glyph_locked_color: mutedLight,
    $dark_glyph_default_color: white,
    $dark_glyph_hover_color: white,
    $dark_glyph_pressed_color: white,
    $dark_glyph_locked_color: mutedLight,

    $light_border_default_color: [0.22, 0.26, 0.34],
    $light_border_hover_color: accent,
    $light_border_pressed_color: accent,
    $light_border_locked_color: [0.16, 0.19, 0.25],

    $light_border_toggle_default_color: [0.22, 0.26, 0.34],
    $light_border_toggle_hover_color: accent,

    $dark_border_default_color: [0.18, 0.22, 0.3],
    $dark_border_hover_color: accent,
    $dark_border_pressed_color: accent,
    $dark_border_locked_color: [0.14, 0.17, 0.22],

    $dark_border_toggle_default_color: [0.18, 0.22, 0.3],
    $dark_border_toggle_hover_color: accent,

    $slider_default_border_color: [0.16, 0.2, 0.28],
    $slider_hover_border_color: accent,
    $boss_health_bar_color: accent,
    $sidebar_selected_bar_color: accent,

    $chat_text_color: white,
    $death_text_color: white,
    $loading_text_color: white,
    $text_box_text_color: white,
    $text_box_locked_text_color: mutedLight,
    $place_holder_text_color: mutedLight,
    $tool_tip_text: white,
    $item_stack_count_color: white,
    $selected_item_stack_count_color: white,
    $achievement_text_color: white,
    $xbl_signin_text_color: white,
    $toast_text_color: white,
    $hud_gamertag_color: white,
  };
}

function buildPaperDollCardControls(
  labelText: string,
  useLivePlayerName: boolean,
  bodyFont: string,
  accentColorVal: unknown,
  options?: {
    showFrame?: boolean;
    frameStyle?: AvatarFrameStyle;
    namePosition?: AvatarNamePosition;
    textAlign?: GuiTextAlign;
  },
): Array<Record<string, unknown>> {
  const showFrame = options?.showFrame !== false;
  const frameTexture =
    options?.frameStyle === 'subtle'
      ? 'nomedesu_res/nomedesu_button/panel_card'
      : 'nomedesu_res/nomedesu_button/panel_accent_card';
  const namePos: AvatarNamePosition = options?.namePosition || 'bottom';
  const nameAlign: GuiTextAlign = options?.textAlign || 'center';
  const nameAnchor = resolveAnchorForAlign(nameAlign);

  const controls: Array<Record<string, unknown>> = [];

  if (showFrame) {
    controls.push({
      'card_bg@nomedesu_common.empty_image': {
        size: ['100%', '100%'],
        texture: frameTexture,
        layer: 1,
      },
    });
  }

  let viewerAnchor: string = 'top_middle';
  let viewerOffset: [number | string, number | string] = [0, 4];
  let viewerSize: [number | string, number | string] = ['100% - 8px', '100% - 24px'];

  if (namePos === 'top') {
    viewerAnchor = 'bottom_middle';
    viewerOffset = [0, -4];
    viewerSize = ['100% - 8px', '100% - 24px'];
  } else if (namePos === 'left') {
    viewerAnchor = 'right_middle';
    viewerOffset = [-4, 0];
    viewerSize = ['58% - 6px', '100% - 8px'];
  } else if (namePos === 'right') {
    viewerAnchor = 'left_middle';
    viewerOffset = [4, 0];
    viewerSize = ['58% - 6px', '100% - 8px'];
  } else if (namePos === 'hidden') {
    viewerAnchor = 'center';
    viewerOffset = [0, 0];
    viewerSize = ['100% - 8px', '100% - 8px'];
  }

  controls.push({
    viewer_panel: {
      type: 'input_panel',
      anchor_from: viewerAnchor,
      anchor_to: viewerAnchor,
      offset: viewerOffset,
      size: viewerSize,
      gesture_tracking_button: 'button.turn_doll',
      tts_ignore_count: true,
      layer: 2,
      button_mappings: [
        {
          from_button_id: 'button.menu_select',
          to_button_id: 'button.turn_doll',
          mapping_type: 'pressed',
          button_up_right_of_first_refusal: true,
        },
      ],
      controls: [
        {
          paper_doll_renderer: {
            type: 'custom',
            renderer: 'paper_doll_renderer',
            camera_tilt_degrees: -8,
            starting_rotation: 24,
            rotation: 'gesture_x',
            anchor_from: 'center',
            anchor_to: 'center',
            size: ['100%', '100%'],
            layer: 3,
            bindings: [
              {
                binding_type: 'view',
                source_control_name: 'viewer_panel',
                source_property_name: '#gesture_delta_source',
                target_property_name: '#gesture_delta_source',
              },
              {
                binding_type: 'view',
                source_control_name: 'viewer_panel',
                source_property_name: '#gesture_mouse_delta_x',
                target_property_name: '#gesture_mouse_delta_x',
              },
            ],
          },
        },
      ],
    },
  });

  if (namePos !== 'hidden') {
    let stripAnchor: string = 'bottom_middle';
    let stripOffset: [number | string, number | string] = [0, -4];
    let stripSize: [number | string, number | string] = ['100% - 8px', 16];

    if (namePos === 'top') {
      stripAnchor = 'top_middle';
      stripOffset = [0, 4];
      stripSize = ['100% - 8px', 16];
    } else if (namePos === 'left') {
      stripAnchor = 'left_middle';
      stripOffset = [4, 0];
      stripSize = ['42% - 4px', '100% - 8px'];
    } else if (namePos === 'right') {
      stripAnchor = 'right_middle';
      stripOffset = [-4, 0];
      stripSize = ['42% - 4px', '100% - 8px'];
    }

    controls.push({
      name_strip: {
        type: 'panel',
        anchor_from: stripAnchor,
        anchor_to: stripAnchor,
        offset: stripOffset,
        size: stripSize,
        layer: 4,
        controls: [
          {
            player_name_label: {
              type: 'label',
              anchor_from: nameAnchor,
              anchor_to: nameAnchor,
              size: ['100% - 4px', 'default'],
              max_size: ['100% - 4px', 14],
              text_alignment: nameAlign,
              text: useLivePlayerName ? '#playername' : labelText,
              font_type: bodyFont,
              backup_font_type: 'default',
              color: accentColorVal,
              shadow: true,
              ...(useLivePlayerName
                ? {
                    localize: false,
                    bindings: [
                      {
                        binding_name: '#playername',
                      },
                    ],
                  }
                : {}),
            },
          },
        ],
      },
    });
  }

  return controls;
}

function buildPausePlayersPanelControls(
  headerText: string,
  useLiveHeader: boolean,
  bodyFont: string,
  accentColorVal: unknown,
): Array<Record<string, unknown>> {
  return [
    {
      'card_bg@nomedesu_common.empty_image': {
        size: ['100%', '100%'],
        texture: 'nomedesu_res/nomedesu_button/panel_card',
        layer: 1,
      },
    },
    {
      players_header: {
        type: 'label',
        anchor_from: 'top_left',
        anchor_to: 'top_left',
        offset: [8, 6],
        size: ['100% - 16px', 14],
        text: useLiveHeader ? '#players_list_title' : headerText,
        font_type: bodyFont,
        backup_font_type: 'default',
        color: accentColorVal,
        shadow: true,
        layer: 3,
        ...(useLiveHeader
          ? {
              bindings: [
                {
                  binding_name: '#players_list_title',
                  binding_type: 'global',
                },
              ],
            }
          : {}),
      },
    },
    {
      players_grid_wrapper: {
        type: 'panel',
        anchor_from: 'top_left',
        anchor_to: 'top_left',
        offset: [6, 22],
        size: ['100% - 12px', '100% - 50px'],
        clips_children: true,
        layer: 3,
        controls: [
          {
            players_grid: {
              type: 'grid',
              size: ['100%', 'default'],
              anchor_from: 'top_left',
              anchor_to: 'top_left',
              grid_item_template: 'nomedesu_pause.nomedesu_player_row',
              grid_dimension_binding: '#players_grid_dimension',
              collection_name: 'players_collection',
              bindings: [
                {
                  binding_name: '#players_grid_dimension',
                  binding_condition: 'always',
                },
              ],
            },
          },
        ],
      },
    },
    {
      'invite_btn@nomedesu_button.nomedesu_secondary_button': {
        anchor_from: 'bottom_middle',
        anchor_to: 'bottom_middle',
        offset: [0, -6],
        size: ['100% - 12px', 20],
        layer: 4,
        $button_text: 'pauseScreen.invite',
        $pressed_button_name: 'button.menu_invite_players',
        $button_icon_texture: 'nomedesu_res/nomedesu_icon/invite',
        $show_button_chevron: false,
        bindings: [
          {
            binding_name: '#invite_button_visible',
            binding_name_override: '#visible',
            binding_type: 'global',
          },
          {
            binding_name: '#invite_button_enabled',
            binding_name_override: '#enabled',
          },
        ],
      },
    },
  ];
}

function buildWidgetControlJson(
  screenMeta: GuiScreenMeta,
  widget: GuiWidgetLayout,
  config: GuiConfig,
  customButtonColorPrefixes: Map<string, string>,
  registeredCustomFontNames: Set<string>,
  hasLoadingLogoFile: boolean,
): Record<string, unknown> {
  const widgetAccentHex = widget.color || config.accentHex;
  const colorVal = widget.color ? rgbFloat(widget.color) : '$nomedesu_icon_color';
  const effectiveFontSetting = widget.fontType || config.fontType;
  const bodyFont = resolveBedrockFont(effectiveFontSetting, 'body', '', registeredCustomFontNames);
  const buttonFont = resolveBedrockFont(effectiveFontSetting, 'button', '', registeredCustomFontNames);
  const style: GuiButtonStyle = config.buttonStyle || 'glass';
  const effectiveDirection: GuiTextDirection =
    widget.textDirection || config.defaultTextDirection || 'ltr';
  const defaultAlignForWidget: GuiTextAlign =
    effectiveDirection === 'rtl'
      ? 'right'
      : screenMeta.id === 'death_screen' || screenMeta.id === 'progress_screen'
        ? 'center'
        : config.defaultTextAlign || 'left';
  const effectiveAlign: GuiTextAlign = widget.textAlign || defaultAlignForWidget;
  const effectiveAnchor = resolveAnchorForAlign(effectiveAlign);

  const baseFrame: Record<string, unknown> = {
    anchor_from: 'top_left',
    anchor_to: 'top_left',
    offset: [pct(widget.x), pct(widget.y)],
    size: [pct(widget.w), pct(widget.h)],
    layer: 10,
    ...(widget.visible ? {} : { ignored: true }),
  };

  if (widget.kind === 'logo') {
    const logoMode: LoadingLogoMode = config.loadingLogoMode || 'default';
    if (logoMode === 'hidden') {
      return {
        [`${widget.id}@nomedesu_common.empty_panel`]: {
          ...baseFrame,
          ignored: true,
        },
      };
    }

    if (logoMode === 'text') {
      const logoText = (config.loadingLogoText ?? widget.text ?? 'MINECRAFT').trim() || 'MINECRAFT';
      const logoAlign: GuiTextAlign = config.loadingLogoAlign || widget.textAlign || 'center';
      const logoAnchor = resolveAnchorForAlign(logoAlign);
      const logoFont = resolveBedrockFont(effectiveFontSetting, 'title', logoText, registeredCustomFontNames);
      const logoScale = Math.max(0.8, Math.min(3.5, Number(config.loadingLogoFontScale) || 2.2));
      const logoColor = rgbFloat(config.loadingLogoColor || widget.color || '#ffffff');
      return {
        [`${widget.id}@nomedesu_common.empty_panel`]: {
          ...baseFrame,
          controls: [
            {
              'loading_logo_text@nomedesu_common.empty_label': {
                text: logoText,
                font_type: logoFont,
                backup_font_type: 'smooth',
                font_scale_factor: Number(logoScale.toFixed(2)),
                color: logoColor,
                shadow: true,
                text_alignment: logoAlign,
                anchor_from: logoAnchor,
                anchor_to: logoAnchor,
                size: ['100%', 'default'],
                max_size: ['100%', '100%'],
                layer: 4,
              },
            },
          ],
        },
      };
    }

    const useCustomImg = logoMode === 'image' && hasLoadingLogoFile;
    return {
      [`${widget.id}@nomedesu_common.empty_panel`]: {
        ...baseFrame,
        controls: [
          {
            'loading_logo_img@nomedesu_common.empty_image': {
              anchor_from: 'center',
              anchor_to: 'center',
              size: ['100%', '100%'],
              texture: useCustomImg ? 'nomedesu_res/nomedesu_logo/loading_logo' : 'textures/ui/title',
              keep_ratio: true,
              fill: false,
              alpha: Number(clamp01(widget.opacity).toFixed(2)),
              layer: 4,
            },
          },
        ],
      },
    };
  }

  if (widget.kind === 'button_group' && widget.buttons && widget.buttons.length > 0) {
    const count = widget.buttons.length;
    const gapPct = count <= 1 ? 0 : Math.min(8, Number((22 / count).toFixed(1)));
    const btnHeightPct = Number(((100 - gapPct * (count - 1)) / count).toFixed(2));
    const showChevron = widget.w >= 20;
    const customPrefix = widget.color ? customButtonColorPrefixes.get(normalizeHexTag(widget.color)) : undefined;
    const isRtl = effectiveDirection === 'rtl';
    const btnAlign: GuiTextAlign = widget.textAlign || (isRtl ? 'right' : config.defaultTextAlign || 'left');

    const buttonControls: Array<Record<string, unknown>> = widget.buttons.map((btn, idx) => {
      const yOffPct = Number((idx * (btnHeightPct + gapPct)).toFixed(2));
      const actionMeta = getButtonActionMeta(btn.action);
      const bedrockBtnName = resolveBedrockButtonName(btn.action, screenMeta.id);
      const iconPath = resolveActionIconPath(actionMeta.icon);
      const hasIcon = Boolean(iconPath);
      const isPrimary = idx === 0;
      const btnText = btn.label?.trim() || `Button ${idx + 1}`;
      const resolvedBtnFont = resolveBedrockFont(
        effectiveFontSetting,
        'button',
        btnText,
        registeredCustomFontNames,
      );

      const layoutProps: Record<string, unknown> = {
        anchor_from: 'top_left',
        anchor_to: 'top_left',
        offset: [0, pct(yOffPct)],
        size: ['100%', pct(btnHeightPct)],
      };

      const labelAnchor = resolveAnchorForAlign(btnAlign);
      const labelOffsetX =
        btnAlign === 'center'
          ? 0
          : btnAlign === 'right'
            ? isRtl && hasIcon
              ? -24
              : showChevron
                ? -20
                : -10
            : !isRtl && hasIcon
              ? 24
              : 10;

      const alignmentOverrides: Record<string, unknown> = {
        $button_label_anchor: labelAnchor,
        $button_label_alignment: btnAlign,
        $button_label_offset: [labelOffsetX, 0],
        $button_label_pressed_offset: [labelOffsetX, 1],
        $button_label_size: hasIcon
          ? showChevron
            ? ['100% - 40px', 'default']
            : ['100% - 30px', 'default']
          : ['100% - 18px', 'default'],
        ...(isRtl
          ? {
              $button_icon_anchor: 'right_middle',
              $button_chevron_anchor: 'left_middle',
              $button_icon_default_offset: [-8, 0],
              $button_icon_hover_offset: [-9, 0],
              $button_icon_pressed_offset: [-8, 1],
              $button_chevron_default_offset: [8, 0],
              $button_chevron_hover_offset: [6, 0],
              $button_chevron_pressed_offset: [8, 1],
            }
          : {}),
      };

      if (bedrockBtnName) {
        const template = isPrimary
          ? 'nomedesu_button.nomedesu_primary_button'
          : 'nomedesu_button.nomedesu_secondary_button';
        const customTexOverrides: Record<string, unknown> = customPrefix
          ? isPrimary
            ? {
                $button_default_texture: `${customPrefix}_primary_default`,
                $button_hover_texture: `${customPrefix}_primary_hover`,
                $button_pressed_texture: `${customPrefix}_primary_pressed`,
                ...(style === 'solid' ? { $button_default_icon_color: [1.0, 1.0, 1.0] } : { $button_default_icon_color: colorVal }),
              }
            : {
                $button_default_texture: `${customPrefix}_secondary_default`,
                $button_hover_texture: `${customPrefix}_secondary_hover`,
                $button_pressed_texture: `${customPrefix}_secondary_pressed`,
              }
          : {};

        return {
          [`btn_${idx}@${template}`]: {
            ...layoutProps,
            $button_text: btnText,
            $pressed_button_name: bedrockBtnName,
            $button_font_type: resolvedBtnFont,
            $show_button_icon: hasIcon,
            ...(hasIcon ? { $button_icon_texture: iconPath } : {}),
            $button_icon_color: colorVal,
            $show_button_chevron: showChevron,
            ...alignmentOverrides,
            ...customTexOverrides,
          },
        };
      }

      // Display-only styled button item (action === 'none')
      return {
        [`btn_${idx}@nomedesu_common.empty_panel`]: {
          ...layoutProps,
          controls: [
            {
              'btn_bg@nomedesu_common.empty_image': {
                size: ['100%', '100%'],
                texture: isPrimary
                  ? customPrefix
                    ? `${customPrefix}_primary_default`
                    : 'nomedesu_res/nomedesu_button/primary_default'
                  : customPrefix
                    ? `${customPrefix}_secondary_default`
                    : 'nomedesu_res/nomedesu_button/secondary_default',
                layer: 1,
              },
            },
            {
              'btn_label@nomedesu_common.empty_label': {
                text: btnText,
                font_type: buttonFont,
                backup_font_type: 'smooth',
                color: [1.0, 1.0, 1.0],
                shadow: true,
                text_alignment: btnAlign,
                anchor_from: labelAnchor,
                anchor_to: labelAnchor,
                offset: [btnAlign === 'left' ? 10 : btnAlign === 'right' ? -10 : 0, 0],
                size: ['100% - 20px', 'default'],
                layer: 3,
              },
            },
          ],
        },
      };
    });

    return {
      [`${widget.id}@nomedesu_common.empty_panel`]: {
        ...baseFrame,
        controls: buttonControls,
      },
    };
  }

  if (widget.kind === 'title') {
    const rawText = widget.text || widget.label;
    const isStartDefaultTitle =
      screenMeta.id === 'start_screen' &&
      (!widget.text || widget.text === 'NomeDesu UI' || widget.text === 'GrangGlamTud UI');
    const titleText = isStartDefaultTitle
      ? config.packName.trim() || 'GrangGlamTud UI'
      : rawText;
    const titleFont = resolveBedrockFont(
      effectiveFontSetting,
      'title',
      titleText,
      registeredCustomFontNames,
    );
    const isDefaultLoadingTitle =
      screenMeta.id === 'progress_screen' &&
      (rawText === 'กำลังโหลดโลก...' || rawText === 'Loading World...');

    // Resolve editable subtitle for EVERY screen with a title widget
    const rawSub = widget.subtitle;
    const isStartDefaultSub =
      screenMeta.id === 'start_screen' &&
      (rawSub === undefined || rawSub === 'v1.0.0 · PEADDED Creator');
    const isDeathDefaultSub =
      screenMeta.id === 'death_screen' &&
      (rawSub === undefined ||
        rawSub === 'ถูกซอมบี้สังหาร' ||
        rawSub === 'Slain by Zombie' ||
        rawSub === 'ถูกซอมบี้สังหาร (แก้ไขข้อความนี้ได้)');
    const isProgressDefaultSub =
      screenMeta.id === 'progress_screen' &&
      (rawSub === undefined ||
        rawSub === 'กำลังสร้างภูมิประเทศ...' ||
        rawSub === 'Generating terrain...');

    const subtitleControls: Array<Record<string, unknown>> = [];
    if (isDeathDefaultSub) {
      subtitleControls.push({
        'death_reason_label@nomedesu_common.empty_label': {
          text: '#death_reason_text',
          font_type: bodyFont,
          backup_font_type: 'smooth',
          font_scale_factor: 1.0,
          color: [0.95, 0.96, 0.98],
          shadow: true,
          text_alignment: effectiveAlign,
          anchor_from: effectiveAnchor,
          anchor_to: effectiveAnchor,
          offset: [0, 15],
          size: ['100%', 'default'],
          layer: 3,
          bindings: [{ binding_name: '#death_reason_text' }],
        },
      });
    } else if (isProgressDefaultSub) {
      subtitleControls.push({
        'progress_sub_label@nomedesu_common.empty_label': {
          text: '#progress_text',
          font_type: bodyFont,
          backup_font_type: 'smooth',
          font_scale_factor: 0.9,
          color: [0.85, 0.89, 0.95],
          shadow: true,
          text_alignment: effectiveAlign,
          anchor_from: effectiveAnchor,
          anchor_to: effectiveAnchor,
          offset: [0, 14],
          size: ['100%', 'default'],
          layer: 3,
          bindings: [{ binding_name: '#progress_text' }],
        },
      });
    } else {
      const resolvedSubText = isStartDefaultSub
        ? `v${config.version.join('.')} · ${config.author.trim() || 'GrangGlamTud Studio'}`
        : (rawSub || '').trim();
      if (resolvedSubText.length > 0) {
        subtitleControls.push({
          'subtitle_label@nomedesu_common.empty_label': {
            text: resolvedSubText,
            font_type: bodyFont,
            backup_font_type: 'smooth',
            font_scale_factor: 0.88,
            color: [0.84, 0.88, 0.94],
            shadow: true,
            text_alignment: effectiveAlign,
            anchor_from: effectiveAnchor,
            anchor_to: effectiveAnchor,
            offset: [0, screenMeta.id === 'death_screen' ? 15 : 12],
            size: ['100%', 'default'],
            layer: 3,
          },
        });
      }
    }

    return {
      [`${widget.id}@nomedesu_common.empty_panel`]: {
        ...baseFrame,
        controls: [
          {
            'title_label@nomedesu_common.empty_label': {
              text: isDefaultLoadingTitle ? '#title_text' : titleText,
              font_type: titleFont,
              backup_font_type: 'smooth',
              font_scale_factor: screenMeta.id === 'death_screen' ? 2.0 : 1.55,
              color: colorVal,
              shadow: true,
              text_alignment: effectiveAlign,
              anchor_from: effectiveAnchor,
              anchor_to: effectiveAnchor,
              offset: [0, subtitleControls.length > 0 ? -5 : 0],
              size: ['100%', 'default'],
              layer: 3,
              ...(isDefaultLoadingTitle
                ? {
                    bindings: [{ binding_name: '#title_text' }],
                  }
                : {}),
            },
          },
          ...subtitleControls,
        ],
      },
    };
  }

  if (widget.kind === 'avatar') {
    const rawText = (widget.text || '').trim();
    const isDefaultSampleName =
      !rawText || rawText === 'Steve' || rawText === 'สตีฟ (ผู้เล่น)' || rawText === 'Skin' || rawText === 'สกิน';
    const useLiveName =
      widget.avatarUseLiveName === false
        ? false
        : widget.avatarUseLiveName === true
          ? true
          : isDefaultSampleName;
    return {
      [`${widget.id}@nomedesu_common.empty_panel`]: {
        ...baseFrame,
        controls: buildPaperDollCardControls(rawText || 'Player', useLiveName, bodyFont, colorVal, {
          showFrame: widget.avatarShowFrame !== false,
          frameStyle: widget.avatarFrameStyle || 'accent',
          namePosition: widget.avatarNamePosition || 'bottom',
          textAlign: widget.textAlign || 'center',
        }),
      },
    };
  }

  if (widget.kind === 'progress_bar') {
    return {
      [`${widget.id}@nomedesu_common.empty_panel`]: {
        ...baseFrame,
        controls: [
          {
            bar_container: {
              type: 'panel',
              anchor_from: 'center',
              anchor_to: 'center',
              size: ['100%', 12],
              clips_children: true,
              controls: [
                {
                  'bar_bg@nomedesu_common.empty_image': {
                    size: ['100%', '100%'],
                    texture: 'nomedesu_res/nomedesu_button/progress_track',
                    layer: 1,
                  },
                },
                {
                  'bar_fill@nomedesu_common.empty_image': {
                    size: ['35%', '100%'],
                    anchor_from: 'left_middle',
                    anchor_to: 'left_middle',
                    texture: 'nomedesu_res/nomedesu_button/progress_fill',
                    layer: 2,
                    anims: [
                      '@nomedesu_anim.nomedesu_loading_bar_anim_size_0',
                      '@nomedesu_anim.nomedesu_loading_bar_anim_offset_0',
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    };
  }

  // Pause screen real players list panel
  if (screenMeta.id === 'pause_screen' && widget.id === 'players_list') {
    const rawText = (widget.text || '').trim();
    const useLiveTitle =
      !rawText || rawText.startsWith('ผู้เล่นออนไลน์') || rawText.startsWith('Online Players');
    return {
      [`${widget.id}@nomedesu_common.empty_panel`]: {
        ...baseFrame,
        controls: buildPausePlayersPanelControls(rawText || 'Players', useLiveTitle, bodyFont, colorVal),
      },
    };
  }

  // Styled badge / coords / panel card
  const rawLabel = (widget.text || widget.label || '').split('|')[0].trim();
  const isVersionDefault =
    screenMeta.id === 'start_screen' &&
    widget.id === 'version_badge' &&
    (!rawLabel || rawLabel === 'v1.21 Bedrock');
  const isPauseWorldDefault =
    screenMeta.id === 'pause_screen' &&
    widget.id === 'world_badge' &&
    (!rawLabel || rawLabel.startsWith('หยุดเกมชั่วคราว') || rawLabel.startsWith('Game Paused'));

  const isCoordsKind = widget.kind === 'coords';
  const cardAlpha = Number(clamp01(widget.opacity).toFixed(2));
  const useAccentCard = Boolean(widget.color) || widget.kind === 'badge';
  const cardAlign: GuiTextAlign = widget.textAlign || (isCoordsKind ? 'left' : 'center');
  const cardAnchor = resolveAnchorForAlign(cardAlign);

  const liveBindingSpec = isVersionDefault
    ? { text: '#version', bindings: [{ binding_name: '#version' }] }
    : isPauseWorldDefault
      ? {
          text: '#players_list_title',
          bindings: [{ binding_name: '#players_list_title', binding_type: 'global' }],
        }
      : null;

  return {
    [`${widget.id}@nomedesu_common.empty_panel`]: {
      ...baseFrame,
      controls: [
        {
          'panel_bg@nomedesu_common.empty_image': {
            size: ['100%', '100%'],
            texture: useAccentCard
              ? 'nomedesu_res/nomedesu_button/panel_accent_card'
              : 'nomedesu_res/nomedesu_button/panel_card',
            alpha: cardAlpha,
            layer: 1,
          },
        },
        ...(isCoordsKind
          ? [
              {
                'coords_icon@nomedesu_common.empty_image': {
                  anchor_from: 'left_middle',
                  anchor_to: 'left_middle',
                  offset: [7, 0],
                  size: [10, 10],
                  texture: 'nomedesu_res/nomedesu_icon/compass',
                  color: rgbFloat(widgetAccentHex),
                  layer: 3,
                },
              },
            ]
          : []),
        {
          'panel_label@nomedesu_common.empty_label': {
            text: liveBindingSpec ? liveBindingSpec.text : rawLabel,
            font_type: bodyFont,
            backup_font_type: 'smooth',
            font_scale_factor: 0.9,
            color: [0.94, 0.96, 0.99],
            shadow: true,
            anchor_from: cardAnchor,
            anchor_to: cardAnchor,
            text_alignment: cardAlign,
            offset: isCoordsKind
              ? [21, 0]
              : cardAlign === 'left'
                ? [8, 0]
                : cardAlign === 'right'
                  ? [-8, 0]
                  : [0, 0],
            size: isCoordsKind ? ['100% - 26px', 'default'] : ['100% - 16px', 'default'],
            max_size: isCoordsKind ? ['100% - 26px', '100% - 4px'] : ['100% - 16px', '100% - 4px'],
            layer: 3,
            ...(liveBindingSpec
              ? {
                  localize: false,
                  bindings: liveBindingSpec.bindings,
                }
              : {}),
          },
        },
      ],
    },
  };
}

function buildCustomScreenFiles(
  meta: GuiScreenMeta,
  layout: GuiScreenLayout,
  config: GuiConfig,
  customButtonColorPrefixes: Map<string, string>,
  registeredCustomFontNames: Set<string>,
  hasLoadingLogoFile: boolean,
): { nomedesuJson: Record<string, unknown>; bedrockJson: Record<string, unknown> } {
  const widgetControls = Object.values(layout.widgets).map((w) =>
    buildWidgetControlJson(
      meta,
      w,
      config,
      customButtonColorPrefixes,
      registeredCustomFontNames,
      hasLoadingLogoFile,
    ),
  );
  const bodyFont = resolveBedrockFont(config.fontType, 'body', '', registeredCustomFontNames);
  const rootControlName = `nomedesu_${meta.id}_root`;

  // Extra functional cancel button on progress screen (mirrors Solo Leveling UI)
  const extraControls: Array<Record<string, unknown>> =
    meta.id === 'progress_screen'
      ? [
          {
            'nomedesu_cancel_btn@nomedesu_button.nomedesu_secondary_button': {
              anchor_from: 'bottom_middle',
              anchor_to: 'bottom_middle',
              offset: [0, -18],
              size: [140, 24],
              layer: 12,
              $button_text: 'gui.cancel',
              $pressed_button_name: 'button.menu_exit',
              $button_icon_texture: 'nomedesu_res/nomedesu_icon/back',
              $show_button_chevron: false,
              bindings: [
                {
                  binding_name: '#cancel_visible',
                  binding_name_override: '#visible',
                },
              ],
            },
          },
        ]
      : [];

  const nomedesuJson: Record<string, unknown> = {
    namespace: meta.nomedesuNamespace,
    ...(meta.id === 'pause_screen'
      ? {
          nomedesu_player_row: {
            type: 'panel',
            size: ['100%', 18],
            controls: [
              {
                'row_bg@nomedesu_common.empty_image': {
                  size: ['100%', '100% - 2px'],
                  texture: 'nomedesu_res/nomedesu_button/secondary_default',
                  alpha: 0.72,
                  layer: 1,
                },
              },
              {
                'row_gamertag@nomedesu_common.empty_label': {
                  anchor_from: 'left_middle',
                  anchor_to: 'left_middle',
                  offset: [6, 0],
                  size: ['100% - 12px', 12],
                  text: '#gamertag',
                  font_type: bodyFont,
                  backup_font_type: 'smooth',
                  font_scale_factor: 0.85,
                  color: [0.95, 0.97, 1.0],
                  shadow: true,
                  localize: false,
                  layer: 2,
                  bindings: [
                    {
                      binding_name: '#gamertag',
                      binding_type: 'collection',
                      binding_collection_name: 'players_collection',
                    },
                  ],
                },
              },
            ],
          },
        }
      : {}),
    [`${rootControlName}@nomedesu_common.custom_empty_panel`]: {
      size: ['100%', '100%'],
      layer: 10,
      ...(meta.id === 'start_screen' ? { '$play_button_target|default': 'button.menu_play' } : {}),
      controls: [
        ...(layout.bgAlpha > 0.01
          ? [
              {
                'screen_dim_overlay@nomedesu_common.empty_image': {
                  size: ['100%', '100%'],
                  texture: 'textures/ui/Black',
                  alpha: Number(clamp01(layout.bgAlpha).toFixed(2)),
                  layer: 0,
                },
              },
            ]
          : []),
        ...widgetControls,
        ...extraControls,
      ],
    },
  };

  const bgContent = 'nomedesu_background.nomedesu_static_background';
  const rootRef = `${meta.nomedesuNamespace}.${rootControlName}`;

  let bedrockJson: Record<string, unknown>;
  switch (meta.id) {
    case 'start_screen':
      bedrockJson = {
        namespace: 'start',
        start_screen: {
          $screen_content: rootRef,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
          $screen_animations: FADE_SCREEN_ANIMATIONS,
        },
      };
      break;

    case 'pause_screen':
      bedrockJson = {
        namespace: 'pause',
        pause_screen: {
          variables: [
            {
              requires: '$ignore_edu_pause',
              $screen_content: rootRef,
            },
            {
              requires: '(not $ignore_edu_pause)',
              $screen_content: 'edu_pause.pause_screen_content',
            },
          ],
          cache_screen: true,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
          $screen_animations: FADE_SCREEN_ANIMATIONS,
        },
      };
      break;

    case 'death_screen':
      bedrockJson = {
        namespace: 'death',
        death_screen: {
          $screen_content: rootRef,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
          $screen_animations: FADE_SCREEN_ANIMATIONS,
        },
      };
      break;

    case 'progress_screen':
      bedrockJson = {
        namespace: 'progress',
        progress_screen: {
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
        world_loading_progress_screen: {
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
        overworld_loading_progress_screen: {
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
        nether_loading_progress_screen: {
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
        theend_loading_progress_screen: {
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
        world_saving_progress_screen: {
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
        world_convert_modal_progress_screen: {
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
        // Remove vanilla title_panel_content (Minecraft logo) so our customizable loading_logo controls it cleanly
        world_convert_modal_progress_screen_content: {
          modifications: [
            { control_name: 'title_panel_content', operation: 'remove' },
            { control_name: 'world_modal_progress_panel', operation: 'remove' },
            {
              array_name: 'controls',
              operation: 'insert_front',
              value: [{ [`nomedesu_progress_view@${rootRef}`]: {} }],
            },
          ],
        },
        world_save_modal_progress_screen_content: {
          modifications: [
            { control_name: 'title_panel_content', operation: 'remove' },
            { control_name: 'world_modal_progress_panel', operation: 'remove' },
            {
              array_name: 'controls',
              operation: 'insert_front',
              value: [{ [`nomedesu_progress_view@${rootRef}`]: {} }],
            },
          ],
        },
        realms_loading_world_modal_progress_screen_content: {
          modifications: [
            { control_name: 'realms_title_image', operation: 'remove' },
            { control_name: 'world_modal_progress_panel', operation: 'remove' },
            {
              array_name: 'controls',
              operation: 'insert_front',
              value: [{ [`nomedesu_progress_view@${rootRef}`]: {} }],
            },
          ],
        },
      };
      break;

    default:
      bedrockJson = { namespace: meta.bedrockNamespace };
      break;
  }

  return { nomedesuJson, bedrockJson };
}

function computeWidgetDeltaOffset(
  screenId: GuiScreenId,
  layout: GuiScreenLayout,
  widgetId: string,
): [string, string] | null {
  const widget = layout.widgets[widgetId];
  if (!widget) return null;
  const def = getScreenMeta(screenId).defaultWidgets.find((w) => w.id === widgetId);
  if (!def) return null;
  const dx = Number((widget.x - def.x).toFixed(1));
  const dy = Number((widget.y - def.y).toFixed(1));
  if (Math.abs(dx) < 0.2 && Math.abs(dy) < 0.2) return null;
  return [pct(dx), pct(dy)];
}

/**
 * Builds clean, native-compatible overrides for vanilla interactive screens
 * (Play, Settings, HUD, Classic & Pocket Inventory/Chest, Workstations, Dialogs)
 * using verified vanilla control names so gameplay & controls keep working 100%.
 */
function buildNativeThemedScreenJson(
  meta: GuiScreenMeta,
  layout: GuiScreenLayout,
  config?: GuiConfig,
): Record<string, unknown> {
  const bgContent = 'nomedesu_background.nomedesu_static_background';
  const settingBgContent = 'nomedesu_background.nomedesu_setting_static_background';
  const dimAlpha = Number(clamp01(layout.bgAlpha).toFixed(2));

  switch (meta.id) {
    case 'play_screen':
      return {
        namespace: 'play',
        play_screen: {
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
          $screen_animations: FADE_SCREEN_ANIMATIONS,
        },
      };

    case 'settings_screen':
      return {
        namespace: 'settings',
        settings_screen_base: {
          ...(layout.useAnimeBg ? { $screen_bg_content: settingBgContent } : {}),
          $screen_animations: FADE_SCREEN_ANIMATIONS,
        },
        settings_screen_base_fullscreen: {
          ...(layout.useAnimeBg ? { $screen_bg_content: settingBgContent } : {}),
          $screen_animations: FADE_SCREEN_ANIMATIONS,
        },
      };

    case 'hud_screen': {
      const hotbar = layout.widgets.hotbar;
      const coords = layout.widgets.coords_box;
      const paperDoll = layout.widgets.paper_doll;
      const actionBar = layout.widgets.action_bar;
      const chatFeed = layout.widgets.chat_feed;

      const hotbarDelta = computeWidgetDeltaOffset('hud_screen', layout, 'hotbar');
      const coordsDelta = computeWidgetDeltaOffset('hud_screen', layout, 'coords_box');
      const dollDelta = computeWidgetDeltaOffset('hud_screen', layout, 'paper_doll');
      const actionDelta = computeWidgetDeltaOffset('hud_screen', layout, 'action_bar');
      const chatDelta = computeWidgetDeltaOffset('hud_screen', layout, 'chat_feed');

      return {
        namespace: 'hud',
        ...(hotbar && (!hotbar.visible || hotbarDelta)
          ? {
              centered_gui_elements_at_bottom_middle: {
                ...(hotbarDelta ? { offset: hotbarDelta } : {}),
                ...(hotbar.visible ? {} : { ignored: true }),
              },
            }
          : {}),
        ...(coords && (!coords.visible || coordsDelta)
          ? {
              player_position: {
                ...(coordsDelta ? { offset: coordsDelta } : {}),
                ...(coords.visible ? {} : { ignored: true }),
              },
            }
          : {}),
        ...(paperDoll && (!paperDoll.visible || dollDelta)
          ? {
              hud_player_renderer: {
                ...(dollDelta ? { offset: dollDelta } : {}),
                ...(paperDoll.visible ? {} : { ignored: true }),
              },
            }
          : {}),
        ...(actionBar && (!actionBar.visible || actionDelta)
          ? {
              item_name_text_root: {
                ...(actionDelta ? { offset: actionDelta } : {}),
                ...(actionBar.visible ? {} : { ignored: true }),
              },
            }
          : {}),
        ...(chatFeed && (!chatFeed.visible || chatDelta)
          ? {
              chat_panel: {
                ...(chatDelta ? { offset: chatDelta } : {}),
                ...(chatFeed.visible ? {} : { ignored: true }),
              },
            }
          : {}),
      };
    }

    case 'inventory_screen': {
      const recipeBook = layout.widgets.recipe_book;
      const playerInv = layout.widgets.player_inventory;
      const quickTabs = layout.widgets.quick_tabs;
      const recipeDelta = computeWidgetDeltaOffset('inventory_screen', layout, 'recipe_book');
      const invDelta = computeWidgetDeltaOffset('inventory_screen', layout, 'player_inventory');
      return {
        namespace: 'crafting',
        inventory_screen_base: {
          $screen_background_alpha: dimAlpha,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
        ...(recipeBook && (!recipeBook.visible || recipeDelta)
          ? {
              recipe_book: {
                ...(recipeDelta ? { offset: recipeDelta } : {}),
                ...(recipeBook.visible ? {} : { ignored: true }),
              },
            }
          : {}),
        ...(playerInv && (!playerInv.visible || invDelta)
          ? {
              player_inventory: {
                ...(invDelta ? { offset: invDelta } : {}),
                ...(playerInv.visible ? {} : { ignored: true }),
              },
            }
          : {}),
        ...(quickTabs && !quickTabs.visible
          ? {
              toolbar_panel: { ignored: true },
            }
          : {}),
      };
    }

    case 'inventory_screen_pocket': {
      const leftPanel = layout.widgets.left_panel;
      const rightPanel = layout.widgets.right_panel;
      const hotbarPanel = layout.widgets.hotbar_panel;
      const leftDelta = computeWidgetDeltaOffset('inventory_screen_pocket', layout, 'left_panel');
      const rightDelta = computeWidgetDeltaOffset('inventory_screen_pocket', layout, 'right_panel');
      const hotbarDelta = computeWidgetDeltaOffset('inventory_screen_pocket', layout, 'hotbar_panel');
      return {
        namespace: 'crafting_pocket',
        inventory_screen_pocket_base: {
          $screen_background_alpha: dimAlpha,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
        ...(leftPanel && (!leftPanel.visible || leftDelta)
          ? {
              left_panel: {
                ...(leftDelta ? { offset: leftDelta } : {}),
                ...(leftPanel.visible ? {} : { ignored: true }),
              },
            }
          : {}),
        ...(rightPanel && (!rightPanel.visible || rightDelta)
          ? {
              right_panel: {
                ...(rightDelta ? { offset: rightDelta } : {}),
                ...(rightPanel.visible ? {} : { ignored: true }),
              },
            }
          : {}),
        ...(hotbarPanel && (!hotbarPanel.visible || hotbarDelta)
          ? {
              hotbar_panel: {
                ...(hotbarDelta ? { offset: hotbarDelta } : {}),
                ...(hotbarPanel.visible ? {} : { ignored: true }),
              },
            }
          : {}),
      };
    }

    case 'chest_screen': {
      const chestTitle = layout.widgets.chest_title;
      const chestGrid = layout.widgets.chest_grid;
      const gridDelta = computeWidgetDeltaOffset('chest_screen', layout, 'chest_grid');
      return {
        namespace: 'chest',
        small_chest_screen: {
          $screen_background_alpha: dimAlpha,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
        large_chest_screen: {
          $screen_background_alpha: dimAlpha,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
        ...(chestTitle && !chestTitle.visible
          ? {
              chest_label: { ignored: true },
            }
          : {}),
        ...(chestGrid && gridDelta
          ? {
              small_chest_panel: { offset: gridDelta },
              large_chest_panel: { offset: gridDelta },
            }
          : {}),
      };
    }

    case 'chest_screen_pocket': {
      const header = layout.widgets.header_panel;
      const invPanel = layout.widgets.pocket_inventory_panel;
      const chestPanel = layout.widgets.chest_panel_pocket;
      const headerDelta = computeWidgetDeltaOffset('chest_screen_pocket', layout, 'header_panel');
      const invDelta = computeWidgetDeltaOffset('chest_screen_pocket', layout, 'pocket_inventory_panel');
      const chestDelta = computeWidgetDeltaOffset('chest_screen_pocket', layout, 'chest_panel_pocket');
      return {
        namespace: 'pocket_containers',
        dark_bg: {
          alpha: dimAlpha,
        },
        ...(header && (!header.visible || headerDelta)
          ? {
              header_panel: {
                ...(headerDelta ? { offset: headerDelta } : {}),
                ...(header.visible ? {} : { ignored: true }),
              },
            }
          : {}),
        ...(invPanel && (!invPanel.visible || invDelta)
          ? {
              pocket_inventory_panel: {
                ...(invDelta ? { offset: invDelta } : {}),
                ...(invPanel.visible ? {} : { ignored: true }),
              },
            }
          : {}),
        ...(chestPanel && (!chestPanel.visible || chestDelta)
          ? {
              inventory_panel: {
                ...(chestDelta ? { offset: chestDelta } : {}),
                ...(chestPanel.visible ? {} : { ignored: true }),
              },
            }
          : {}),
      };
    }

    case 'chat_screen':
      return {
        namespace: 'chat',
        chat_background: {
          type: 'image',
          size: ['100%', '100%'],
          texture: 'textures/ui/Black',
          alpha: dimAlpha,
        },
      };

    case 'scoreboard_screen': {
      const sb = layout.widgets.scoreboard_sidebar;
      const sbDelta = computeWidgetDeltaOffset('scoreboard_screen', layout, 'scoreboard_sidebar');
      return {
        namespace: 'scoreboard',
        scoreboard_sidebar: {
          ...(sbDelta ? { offset: sbDelta } : {}),
          ...(sb && !sb.visible ? { ignored: true } : {}),
        },
      };
    }

    case 'furnace_screen':
      return {
        namespace: 'furnace',
        furnace_screen: {
          $screen_background_alpha: dimAlpha,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
      };

    case 'anvil_screen':
      return {
        namespace: 'anvil',
        anvil_screen: {
          $screen_background_alpha: dimAlpha,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
      };

    case 'enchanting_screen':
      return {
        namespace: 'enchanting',
        enchanting_screen: {
          $screen_background_alpha: dimAlpha,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
      };

    case 'brewing_stand_screen':
      return {
        namespace: 'brewing_stand',
        brewing_stand_screen: {
          $screen_background_alpha: dimAlpha,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
      };

    case 'beacon_screen':
      return {
        namespace: 'beacon',
        beacon_screen: {
          $screen_background_alpha: dimAlpha,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
      };

    case 'trade_screen':
      return {
        namespace: 'trade2',
        trade_screen: {
          $screen_background_alpha: dimAlpha,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
      };

    case 'smithing_screen':
      return {
        namespace: 'smithing_table_2',
        smithing_table_2_screen: {
          $screen_background_alpha: dimAlpha,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
      };

    case 'loom_screen':
      return {
        namespace: 'loom',
        loom_screen: {
          $screen_background_alpha: dimAlpha,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
      };

    case 'stonecutter_screen':
      return {
        namespace: 'stonecutter',
        stonecutter_screen: {
          $screen_background_alpha: dimAlpha,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
      };

    case 'cartography_screen':
      return {
        namespace: 'cartography',
        cartography_screen: {
          $screen_background_alpha: dimAlpha,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
      };

    case 'grindstone_screen':
      return {
        namespace: 'grindstone',
        grindstone_screen: {
          $screen_background_alpha: dimAlpha,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
      };

    case 'horse_screen': {
      const horsePreview = layout.widgets.horse_preview;
      const horseChest = layout.widgets.horse_chest;
      const previewDelta = computeWidgetDeltaOffset('horse_screen', layout, 'horse_preview');
      const chestDelta = computeWidgetDeltaOffset('horse_screen', layout, 'horse_chest');
      const defDims = getDefaultGridDims('horse_screen', 'horse_chest');
      const cols = Math.max(1, Math.min(12, Math.round(horseChest?.gridCols || defDims.cols)));
      const rows = Math.max(1, Math.min(8, Math.round(horseChest?.gridRows || defDims.rows)));
      const slotPx = Math.max(
        12,
        Math.min(
          32,
          Math.round(
            horseChest?.gridCustomStyle && horseChest?.gridSlotSize
              ? horseChest.gridSlotSize
              : config?.uniformGridSlotSize || 18,
          ),
        ),
      );
      const customDimsChanged = cols !== 5 || rows !== 3 || slotPx !== 18;
      const customLabel = (horseChest?.text || '').trim();
      const isDefaultChestLabel =
        !customLabel || customLabel === 'ช่องเก็บของ (15 ช่อง)' || customLabel === 'Chest Slots (15)';

      return {
        namespace: 'horse',
        horse_screen: {
          $screen_background_alpha: dimAlpha,
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
        },
        ...(!isDefaultChestLabel
          ? {
              horse_label: {
                text: customLabel,
                localize: false,
              },
            }
          : {}),
        ...(horsePreview && (!horsePreview.visible || previewDelta)
          ? {
              horse_renderer: {
                ...(previewDelta ? { offset: previewDelta } : {}),
                ...(horsePreview.visible ? {} : { ignored: true }),
              },
            }
          : {}),
        ...(horseChest && (!horseChest.visible || chestDelta)
          ? {
              inv_panel: {
                ...(chestDelta ? { offset: chestDelta } : {}),
                ...(horseChest.visible ? {} : { ignored: true }),
              },
            }
          : {}),
        ...(horseChest && horseChest.visible && customDimsChanged
          ? {
              inv_bg_panel: {
                size: [cols * slotPx, rows * slotPx],
              },
            }
          : {}),
      };
    }

    case 'achievement_screen':
      return {
        namespace: 'achievements',
        achievements_screen: {
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
          $screen_animations: FADE_SCREEN_ANIMATIONS,
        },
      };

    case 'disconnect_screen':
      return {
        namespace: 'disconnect',
        disconnect_screen: {
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
          $screen_animations: FADE_SCREEN_ANIMATIONS,
        },
      };

    default:
      return { namespace: meta.bedrockNamespace };
  }
}

export function buildSoundDefinitionsObject(tracks: MusicTrackMeta[]): Record<string, unknown> {
  const defs: Record<string, unknown> = {};
  for (const track of tracks) {
    const cleanRel = track.relativePath.replace(/\\/g, '/').replace(/\.ogg$/i, '');
    const isMenuOrGame = track.slot === 'music.menu' || track.slot === 'music.game';
    defs[track.slot] = {
      category: isMenuOrGame ? 'music' : 'ui',
      sounds: [
        {
          name: cleanRel,
          stream: true,
          load_on_low_memory: true,
          volume: Number(clamp01(track.volume).toFixed(2)),
          ...(track.loop ? { pitch: 1.0 } : {}),
        },
      ],
    };
  }
  return {
    format_version: '1.14.0',
    sound_definitions: defs,
  };
}

export function writeNomeDesuProjectFiles(
  projectDir: string,
  config: GuiConfig,
  tracks: MusicTrackMeta[],
  existingUuids?: { headerUuid: string; moduleUuid: string },
  media?: GuiMediaPayload,
): { fileCount: number } {
  fs.mkdirSync(projectDir, { recursive: true });

  // Preserve manifest UUIDs on re-save if manifest.json already exists
  let headerUuid = existingUuids?.headerUuid || crypto.randomUUID();
  let moduleUuid = existingUuids?.moduleUuid || crypto.randomUUID();
  const manifestPath = path.join(projectDir, 'manifest.json');
  if (fs.existsSync(manifestPath)) {
    try {
      const existing = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
        header?: { uuid?: string };
        modules?: Array<{ uuid?: string }>;
      };
      if (existing.header?.uuid) headerUuid = existing.header.uuid;
      if (existing.modules?.[0]?.uuid && existing.modules[0].uuid !== headerUuid) {
        moduleUuid = existing.modules[0].uuid;
      }
    } catch {
      // keep generated UUIDs
    }
  }

  const [r, g, b] = rgbFloat(config.accentHex);
  const [ar, ag, ab] = hexToRgb(config.accentHex);
  const buttonStyle: GuiButtonStyle = config.buttonStyle || 'glass';
  let fileCount = 0;

  const writeFile = (rel: string, data: string | Buffer) => {
    const full = path.join(projectDir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, data);
    fileCount++;
  };

  const writeNineSlice = (relNoExt: string, pngBuf: Buffer, metaJson = NINESLICE_16_4) => {
    writeFile(`${relNoExt}.png`, pngBuf);
    writeFile(`${relNoExt}.json`, metaJson);
  };

  const removeIfExists = (rel: string) => {
    const full = path.join(projectDir, rel);
    if (fs.existsSync(full)) fs.unlinkSync(full);
  };

  // Custom Fonts (.ttf / .otf) & font/font_metadata.json
  if (media?.removedFontFiles) {
    for (const fName of media.removedFontFiles) {
      removeIfExists(`nomedesu_res/nomedesu_font/${path.basename(fName)}`);
    }
  }
  if (media?.customFontFiles) {
    for (const ff of media.customFontFiles) {
      try {
        const cleanName = path.basename(ff.fileName);
        const buf = Buffer.from(ff.base64, 'base64');
        if (buf.length > 0) {
          writeFile(`nomedesu_res/nomedesu_font/${cleanName}`, buf);
        }
      } catch {
        // ignore bad base64
      }
    }
  }

  const activeCustomFonts = (config.customFonts || []).filter((f) =>
    fs.existsSync(path.join(projectDir, 'nomedesu_res', 'nomedesu_font', path.basename(f.fileName))),
  );
  const registeredCustomFontNames = new Set(activeCustomFonts.map((f) => f.fontName));
  if (activeCustomFonts.length > 0) {
    writeFile(
      'font/font_metadata.json',
      JSON.stringify(buildFontMetadataJson(activeCustomFonts), null, 2),
    );
  } else {
    removeIfExists('font/font_metadata.json');
  }

  const titleFont = resolveBedrockFont(
    config.fontType,
    'title',
    config.packName,
    registeredCustomFontNames,
  );
  const buttonFont = resolveBedrockFont(config.fontType, 'button', '', registeredCustomFontNames);
  const bodyFont = resolveBedrockFont(config.fontType, 'body', '', registeredCustomFontNames);

  // Custom Loading Screen Logo image
  const loadingLogoRel = 'nomedesu_res/nomedesu_logo/loading_logo.png';
  const loadingLogoFull = path.join(projectDir, loadingLogoRel);
  const uploadedLoadingLogo = decodeDataUrlPng(media?.loadingLogoDataUrl);
  if (uploadedLoadingLogo) {
    writeFile(loadingLogoRel, uploadedLoadingLogo);
  } else if (media?.loadingLogoDataUrl === null) {
    removeIfExists(loadingLogoRel);
  }
  const hasLoadingLogoFile = fs.existsSync(loadingLogoFull);

  const manifest = {
    format_version: 2,
    header: {
      name: config.packName.trim() || 'GrangGlamTud Custom UI',
      description: config.description.trim() || 'Built with PEADDED v0.3.9',
      uuid: headerUuid,
      version: config.version,
      min_engine_version: config.minEngineVersion,
    },
    modules: [
      {
        description: 'GrangGlamTud Studio JSON UI and audio resources',
        type: 'resources',
        uuid: moduleUuid,
        version: config.version,
      },
    ],
    metadata: {
      authors: [config.author.trim() || 'PEADDED'],
      generated_with: {
        peadded: ['0.3.9'],
      },
    },
  };
  writeFile('manifest.json', JSON.stringify(manifest, null, 2));

  // Pack Icon (preserve custom pack_icon.png unless replaced or reset)
  const iconFullPath = path.join(projectDir, 'pack_icon.png');
  const uploadedIcon = decodeDataUrlPng(media?.packIconDataUrl);
  if (uploadedIcon) {
    writeFile('pack_icon.png', uploadedIcon);
  } else if (media?.packIconDataUrl === null || !config.hasCustomPackIcon || !fs.existsSync(iconFullPath)) {
    writeFile('pack_icon.png', renderPackIconPng(config.accentHex));
  } else {
    fileCount++;
  }

  // Background media: Video / GIF frames, custom static image, or built-in anime preset
  const bgFramesDir = path.join(projectDir, 'nomedesu_background', 'nomedesu_background_frame');
  const bgStaticFullPath = path.join(
    projectDir,
    'nomedesu_background',
    'nomedesu_background_static.png',
  );
  const bgType = config.bgMediaType || (config.customBgDataUrl ? 'image' : 'preset');
  let activeBgAnimated = false;
  let activeBgFrameCount = Math.max(2, Math.min(MAX_PRESET_PACK_FRAMES, Math.round(config.frameCount || 12)));

  if ((bgType === 'video' || bgType === 'gif') && !media?.clearBgMedia) {
    if (media?.bgFramesDataUrls && media.bgFramesDataUrls.length > 0) {
      const decodedFrames = media.bgFramesDataUrls
        .map((u) => decodeDataUrlPng(u))
        .filter((buf): buf is Buffer => buf !== null)
        .slice(0, MAX_BG_PACK_FRAMES);
      if (decodedFrames.length > 0) {
        writeFile('nomedesu_background/nomedesu_background_static.png', decodedFrames[0]);
        for (let i = 0; i < decodedFrames.length; i++) {
          writeFile(`nomedesu_background/nomedesu_background_frame/${i}_frame.png`, decodedFrames[i]);
        }
        cleanStaleNumberedFrames(bgFramesDir, decodedFrames.length);
        activeBgFrameCount = decodedFrames.length;
        activeBgAnimated = decodedFrames.length >= 2;
      }
    } else {
      const existingCount = Math.min(MAX_BG_PACK_FRAMES, countNumberedFrames(bgFramesDir));
      if (existingCount >= 2) {
        activeBgFrameCount = existingCount;
        activeBgAnimated = true;
        fileCount += existingCount;
      }
      if (!fs.existsSync(bgStaticFullPath)) {
        writeFile(
          'nomedesu_background/nomedesu_background_static.png',
          renderAnimeFramePng(config.animePreset, config.accentHex, 0, Math.min(MAX_PRESET_PACK_FRAMES, activeBgFrameCount)),
        );
      } else {
        fileCount++;
      }
    }
  } else if (bgType === 'image' && !media?.clearBgMedia) {
    const uploadedStatic = decodeDataUrlPng(media?.bgStaticDataUrl || config.customBgDataUrl);
    if (uploadedStatic) {
      writeFile('nomedesu_background/nomedesu_background_static.png', uploadedStatic);
    } else if (!fs.existsSync(bgStaticFullPath)) {
      writeFile(
        'nomedesu_background/nomedesu_background_static.png',
        renderAnimeFramePng(config.animePreset, config.accentHex, 0, activeBgFrameCount),
      );
    } else {
      fileCount++;
    }
    activeBgAnimated = false;
  } else {
    writeFile(
      'nomedesu_background/nomedesu_background_static.png',
      renderAnimeFramePng(config.animePreset, config.accentHex, 0, activeBgFrameCount),
    );
    if (config.useBackgroundAnimation && config.animePreset !== 'static_custom') {
      for (let i = 0; i < activeBgFrameCount; i++) {
        writeFile(
          `nomedesu_background/nomedesu_background_frame/${i}_frame.png`,
          renderAnimeFramePng(config.animePreset, config.accentHex, i, activeBgFrameCount),
        );
      }
      cleanStaleNumberedFrames(bgFramesDir, activeBgFrameCount);
      activeBgAnimated = true;
    } else {
      activeBgAnimated = false;
    }
  }

  // Custom Green Screen transparent animation overlay frames
  const overlayDir = path.join(projectDir, 'nomedesu_background', 'nomedesu_overlay_frame');
  let activeOverlayCount = 0;
  if (config.customAnimEnabled && !media?.clearAnimOverlay) {
    if (media?.animOverlayFramesDataUrls && media.animOverlayFramesDataUrls.length > 0) {
      const decodedOverlay = media.animOverlayFramesDataUrls
        .map((u) => decodeDataUrlPng(u))
        .filter((buf): buf is Buffer => buf !== null)
        .slice(0, MAX_OVERLAY_PACK_FRAMES);
      for (let i = 0; i < decodedOverlay.length; i++) {
        writeFile(`nomedesu_background/nomedesu_overlay_frame/${i}_frame.png`, decodedOverlay[i]);
      }
      cleanStaleNumberedFrames(overlayDir, decodedOverlay.length);
      activeOverlayCount = decodedOverlay.length;
    } else {
      activeOverlayCount = Math.min(MAX_OVERLAY_PACK_FRAMES, countNumberedFrames(overlayDir));
      fileCount += activeOverlayCount;
    }
  } else if (fs.existsSync(overlayDir)) {
    fs.rmSync(overlayDir, { recursive: true, force: true });
  }

  const screenLayouts = mergeScreenLayouts(config.screens);

  // Collect custom per-widget button colors so buttons with custom colors get dedicated 9-slice textures
  const customButtonColorPrefixes = new Map<string, string>();
  const globalHexTag = normalizeHexTag(config.accentHex);
  for (const meta of GUI_SCREEN_CATALOG) {
    if (!CUSTOM_LAYOUT_SCREEN_IDS.has(meta.id)) continue;
    const layout = screenLayouts[meta.id];
    if (!layout.enabled) continue;
    for (const w of Object.values(layout.widgets)) {
      if (w.kind === 'button_group' && w.color) {
        const tag = normalizeHexTag(w.color);
        if (tag !== globalHexTag && !customButtonColorPrefixes.has(tag)) {
          customButtonColorPrefixes.set(tag, `nomedesu_res/nomedesu_button/custom_${tag}`);
        }
      }
    }
  }

  // Clean stale custom_*.png/.json files from previous saves
  const btnResDir = path.join(projectDir, 'nomedesu_res', 'nomedesu_button');
  if (fs.existsSync(btnResDir)) {
    try {
      for (const name of fs.readdirSync(btnResDir)) {
        if (/^custom_[0-9a-f]{6}_/i.test(name)) {
          fs.unlinkSync(path.join(btnResDir, name));
        }
      }
    } catch {
      // ignore
    }
  }

  // Write enabled screens (handle shared bedrockFile safely, e.g. inventory_screen + crafting_table_screen)
  const enabledCustomScreenFiles: string[] = [];
  const writtenBedrockFiles = new Set<string>();
  for (const meta of GUI_SCREEN_CATALOG) {
    const layout = screenLayouts[meta.id];
    if (!layout.enabled) {
      removeIfExists(meta.nomedesuFile);
      if (!writtenBedrockFiles.has(meta.bedrockFile)) {
        const anyOtherEnabledUsesSameFile = GUI_SCREEN_CATALOG.some(
          (other) =>
            other.id !== meta.id &&
            other.bedrockFile === meta.bedrockFile &&
            screenLayouts[other.id].enabled,
        );
        if (!anyOtherEnabledUsesSameFile) {
          removeIfExists(meta.bedrockFile);
        }
      }
      continue;
    }

    if (CUSTOM_LAYOUT_SCREEN_IDS.has(meta.id)) {
      const { nomedesuJson, bedrockJson } = buildCustomScreenFiles(
        meta,
        layout,
        config,
        customButtonColorPrefixes,
        registeredCustomFontNames,
        hasLoadingLogoFile,
      );
      writeFile(meta.nomedesuFile, JSON.stringify(nomedesuJson, null, 2));
      writeFile(meta.bedrockFile, JSON.stringify(bedrockJson, null, 2));
      writtenBedrockFiles.add(meta.bedrockFile);
      enabledCustomScreenFiles.push(meta.nomedesuFile);
    } else {
      removeIfExists(meta.nomedesuFile);
      if (meta.id === 'crafting_table_screen' && writtenBedrockFiles.has(meta.bedrockFile)) {
        // Already emitted via inventory_screen (both share ui/inventory_screen.json)
        continue;
      }
      const bedrockJson = buildNativeThemedScreenJson(meta, layout, config);
      // Only write files that have actual control overrides (avoid empty namespace-only files)
      if (Object.keys(bedrockJson).length > 1) {
        writeFile(meta.bedrockFile, JSON.stringify(bedrockJson, null, 2));
        writtenBedrockFiles.add(meta.bedrockFile);
      } else if (!writtenBedrockFiles.has(meta.bedrockFile)) {
        removeIfExists(meta.bedrockFile);
      }
    }
  }

  // Write user-customized raw Vanilla UI overrides from Game UI Library
  if (config.customUiOverrides) {
    for (const override of Object.values(config.customUiOverrides)) {
      if (!override || !override.enabled || !override.relPath || !override.jsonText.trim()) continue;
      const safeRel = override.relPath.replace(/\\/g, '/').replace(/^\/+/, '');
      if (!safeRel.startsWith('ui/') || safeRel.includes('..') || !safeRel.endsWith('.json')) continue;
      try {
        // Validate JSON syntax before writing into the pack
        JSON.parse(override.jsonText);
        writeFile(safeRel, override.jsonText);
      } catch {
        // Skip invalid draft override so pack stays loadable
      }
    }
  }

  const uiDefs = {
    ui_defs: [
      'nomedesu_config/config.json',
      'nomedesu_ui/nomedesu_common/nomedesu_ui_common.json',
      'nomedesu_ui/nomedesu_common/nomedesu_button.json',
      'nomedesu_ui/nomedesu_common/nomedesu_bg_common.json',
      'nomedesu_ui/nomedesu_common/nomedesu_anim.json',
      ...enabledCustomScreenFiles,
    ],
  };
  writeFile('ui/_ui_defs.json', JSON.stringify(uiDefs, null, 2));
  writeFile('ui/_global_variables.json', JSON.stringify(buildGlobalVariablesJson(config.accentHex), null, 2));

  const bgFrameDuration = normalizePackFrameDuration(config.frameDuration, 0.04);
  const overlayFrameDuration = normalizePackFrameDuration(config.customAnimFrameDuration, 0.05);
  const uiConfig = {
    namespace: 'nomedesu_config',
    nomedesu_main_config: {
      '$nomedesu_hide_enchanted_text|default': config.hideEnchantedText,
      '$nomedesu_enable_chunk_position|default': config.enableChunkPosition,
      '$nomedesu_enable_highlight_items|default': config.enableHighlightItems,
      '$nomedesu_start_label_font_type|default': titleFont,
      '$nomedesu_button_text_font_type|default': buttonFont,
      '$nomedesu_label_font_type|default': bodyFont,
      '$nomedesu_dialog_font_type|default': bodyFont,
      '$nomedesu_settings_button_icon_textures|default': 'nomedesu_res/nomedesu_button/nomedesu_transparent',
      '$nomedesu_button_icon_textures|default': 'nomedesu_res/nomedesu_button/nomedesu_transparent',
      '$nomedesu_icon_color|default': [r, g, b],
      '$nomedesu_progress_bg_color|default': [0.08, 0.1, 0.14],
      '$use_gradient_renderer|default': config.useGradientRenderer,
      '$use_setting_black_background_layer|default': true,
      '$use_background_static_customs|default': true,
      '$use_setting_background_static_customs|default': true,
      '$use_background_animation|default': activeBgAnimated,
      '$use_custom_overlay_animation|default': activeOverlayCount > 0,
      '$nomedesu_frame_duration|default': bgFrameDuration,
      '$nomedesu_overlay_frame_duration|default': overlayFrameDuration,
      '$nomedesu_back_button_with_label|default': config.showBackButtonLabel,
      '$black_background_layer_alpha|default': Number(clamp01(config.blackOverlayAlpha).toFixed(2)),
      '$nomedesu_color_gradient_renderer|default': [
        Number((r * 0.25).toFixed(3)),
        Number((g * 0.25).toFixed(3)),
        Number((b * 0.25).toFixed(3)),
        Number(clamp01(config.gradientAlpha).toFixed(2)),
      ],
      '$nomedesu_scr_background_path|default': 'nomedesu_background/nomedesu_background_static',
    },
  };
  writeFile('nomedesu_config/config.json', JSON.stringify(uiConfig, null, 2));

  const uiCommon = {
    namespace: 'nomedesu_common',
    empty_panel: { type: 'panel' },
    'custom_empty_panel@nomedesu_config.nomedesu_main_config': { type: 'panel' },
    empty_image: { type: 'image' },
    'custom_empty_image@nomedesu_config.nomedesu_main_config': { type: 'image' },
    empty_label: { type: 'label' },
    empty_custom: { type: 'custom' },
    'nomedesu_gradient_renderer@nomedesu_common.empty_custom': {
      renderer: 'gradient_renderer',
      layer: -9,
    },
    'nomedesu_setting_scr_background@nomedesu_common.custom_empty_panel': {
      size: ['100%', '100%'],
      controls: [
        {
          'nomedesu_background_path@nomedesu_common.empty_image': {
            ignored: '(not $use_setting_background_static_customs)',
            size: ['100%', '100%'],
            texture: '$nomedesu_scr_background_path',
            fill: true,
            layer: -12,
          },
        },
        {
          'nomedesu_animation_background_frame@nomedesu_background.nomedesu_animation_background_frame': {
            ignored: '(not $use_background_animation)',
            layer: -11,
          },
        },
        {
          'nomedesu_overlay_animation_frame@nomedesu_background.nomedesu_overlay_animation_frame': {
            ignored: '(not $use_custom_overlay_animation)',
            layer: -10,
          },
        },
        {
          'nomedesu_black_background_layer@nomedesu_common.empty_image': {
            ignored: '(not $use_setting_black_background_layer)',
            size: ['100%', '100%'],
            texture: 'textures/ui/Black',
            fill: true,
            alpha: '$black_background_layer_alpha',
            layer: -8,
          },
        },
      ],
    },
    'nomedesu_scr_background@nomedesu_common.custom_empty_panel': {
      size: ['100%', '100%'],
      controls: [
        {
          'static_bg@nomedesu_common.empty_image': {
            ignored: '(not $use_background_static_customs)',
            layer: -12,
            fill: true,
            texture: '$nomedesu_scr_background_path',
            size: ['100%', '100%'],
          },
        },
        {
          'anim_bg@nomedesu_background.nomedesu_animation_background_frame': {
            ignored: '(not $use_background_animation)',
            layer: -11,
          },
        },
        {
          'overlay_anim_bg@nomedesu_background.nomedesu_overlay_animation_frame': {
            ignored: '(not $use_custom_overlay_animation)',
            layer: -10,
          },
        },
        {
          'use_gradient@nomedesu_common.nomedesu_gradient_renderer': {
            ignored: '(not $use_gradient_renderer)',
            size: ['48%', '100%'],
            gradient_direction: 'horizontal',
            color1: '$nomedesu_color_gradient_renderer',
            color2: [0, 0, 0, 0.0],
            anchor_from: 'left_middle',
            anchor_to: 'left_middle',
            layer: -9,
          },
        },
      ],
    },
  };
  writeFile('nomedesu_ui/nomedesu_common/nomedesu_ui_common.json', JSON.stringify(uiCommon, null, 2));
  writeFile(
    'nomedesu_ui/nomedesu_common/nomedesu_button.json',
    JSON.stringify(buildCustomButtonJson(buttonFont, buttonStyle), null, 2),
  );

  writeFile(
    'nomedesu_ui/nomedesu_common/nomedesu_bg_common.json',
    JSON.stringify(
      buildFrameChainJson(
        activeBgAnimated,
        activeBgFrameCount,
        bgFrameDuration,
        activeOverlayCount,
        overlayFrameDuration,
        config.customAnimFit === 'cover',
        config.bgLoopMode || 'crossfade',
      ),
      null,
      2,
    ),
  );

  const uiAnim = {
    namespace: 'nomedesu_anim',
    nomedesu_loading_bar_anim_size_0: {
      anim_type: 'size',
      easing: 'in_sine',
      duration: 1.4,
      from: ['14%', '100%'],
      to: ['68%', '100%'],
      next: '@nomedesu_anim.nomedesu_loading_bar_anim_size_1',
    },
    nomedesu_loading_bar_anim_size_1: {
      anim_type: 'size',
      easing: 'linear',
      duration: 0.9,
      from: ['68%', '100%'],
      to: ['14%', '100%'],
      next: '@nomedesu_anim.nomedesu_loading_bar_anim_size_0',
    },
    nomedesu_loading_bar_anim_offset_0: {
      anim_type: 'offset',
      easing: 'in_sine',
      duration: 1.4,
      from: ['-14%', 0],
      to: ['100%', 0],
      next: '@nomedesu_anim.nomedesu_loading_bar_anim_offset_1',
    },
    nomedesu_loading_bar_anim_offset_1: {
      anim_type: 'offset',
      easing: 'out_cubic',
      duration: 0.9,
      from: ['-68%', 0],
      to: ['100%', 0],
      next: '@nomedesu_anim.nomedesu_loading_bar_anim_offset_0',
    },
  };
  writeFile('nomedesu_ui/nomedesu_common/nomedesu_anim.json', JSON.stringify(uiAnim, null, 2));

  // Generate 9-slice button & panel textures matching the user's accent color & button style
  const mainBtnSet = renderButtonTextureSet(config.accentHex, buttonStyle);
  writeNineSlice('nomedesu_res/nomedesu_button/primary_default', mainBtnSet.primaryDefault);
  writeNineSlice('nomedesu_res/nomedesu_button/primary_hover', mainBtnSet.primaryHover);
  writeNineSlice('nomedesu_res/nomedesu_button/primary_pressed', mainBtnSet.primaryPressed);
  writeNineSlice('nomedesu_res/nomedesu_button/secondary_default', mainBtnSet.secondaryDefault);
  writeNineSlice('nomedesu_res/nomedesu_button/secondary_hover', mainBtnSet.secondaryHover);
  writeNineSlice('nomedesu_res/nomedesu_button/secondary_pressed', mainBtnSet.secondaryPressed);
  writeNineSlice('nomedesu_res/nomedesu_button/button_locked', mainBtnSet.locked);

  // Per-widget custom button color textures
  for (const [hexTag, prefix] of customButtonColorPrefixes.entries()) {
    const customSet = renderButtonTextureSet(`#${hexTag}`, buttonStyle);
    writeNineSlice(`${prefix}_primary_default`, customSet.primaryDefault);
    writeNineSlice(`${prefix}_primary_hover`, customSet.primaryHover);
    writeNineSlice(`${prefix}_primary_pressed`, customSet.primaryPressed);
    writeNineSlice(`${prefix}_secondary_default`, customSet.secondaryDefault);
    writeNineSlice(`${prefix}_secondary_hover`, customSet.secondaryHover);
    writeNineSlice(`${prefix}_secondary_pressed`, customSet.secondaryPressed);
  }

  // Cards & progress bar 9-slice textures
  const panelCardPng = createRoundedNineSlicePng({
    fill: [14, 18, 28, 212],
    border: [255, 255, 255, 58],
    topSheenAlpha: 0.08,
    bottomShadeAlpha: 0.16,
  });
  const panelAccentCardPng = createRoundedNineSlicePng({
    fill: [14, 18, 28, 222],
    border: [ar, ag, ab, 215],
    topSheenAlpha: 0.12,
    bottomShadeAlpha: 0.18,
  });
  const progressTrackPng = createRoundedNineSlicePng({
    fill: [12, 16, 24, 232],
    border: [255, 255, 255, 72],
  });
  const progressFillPng = createRoundedNineSlicePng({
    fill: [ar, ag, ab, 248],
    border: [
      clampByte(ar * 0.72 + 255 * 0.28),
      clampByte(ag * 0.72 + 255 * 0.28),
      clampByte(ab * 0.72 + 255 * 0.28),
      255,
    ],
    topSheenAlpha: 0.25,
  });

  writeNineSlice('nomedesu_res/nomedesu_button/panel_card', panelCardPng);
  writeNineSlice('nomedesu_res/nomedesu_button/panel_accent_card', panelAccentCardPng);
  writeNineSlice('nomedesu_res/nomedesu_button/progress_track', progressTrackPng);
  writeNineSlice('nomedesu_res/nomedesu_button/progress_fill', progressFillPng);

  // Legacy helper textures kept for compatibility
  writeFile('nomedesu_res/nomedesu_button/nomedesu_transparent.png', createSolidPng(16, 16, 0, 0, 0, 0));
  writeNineSlice('nomedesu_res/nomedesu_button/nomedesu_gray', panelCardPng);
  writeNineSlice('nomedesu_res/nomedesu_button/nomedesu_accent', progressFillPng);

  // Crisp 16x16 white action icons (tinted in JSON UI via "color")
  for (const iconId of UI_ICON_LIST) {
    writeFile(`nomedesu_res/nomedesu_icon/${iconId}.png`, createUiIconPng(iconId));
  }

  // Global vanilla UI textures override (like Solo Leveling UI) so Play/Settings/Inventory/Chest/Dialogs match the theme
  const accentBorder: RgbaTuple = [ar, ag, ab, 250];
  const brightAccentBorder: RgbaTuple = [
    clampByte(ar * 0.65 + 255 * 0.35),
    clampByte(ag * 0.65 + 255 * 0.35),
    clampByte(ab * 0.65 + 255 * 0.35),
    255,
  ];
  const dialogPanelPng = createRoundedNineSlicePng({
    fill: [18, 22, 32, 236],
    border: [ar, ag, ab, 170],
    topSheenAlpha: 0.08,
    bottomShadeAlpha: 0.16,
  });
  const focusWhitePng = createBorderFramePng(accentBorder, 1, 16);
  const focusSelectedPng = createBorderFramePng(brightAccentBorder, 2, 16);

  writeNineSlice('textures/ui/button_borderless_light', mainBtnSet.secondaryDefault);
  writeNineSlice('textures/ui/button_borderless_lighthover', mainBtnSet.secondaryHover);
  writeNineSlice('textures/ui/button_borderless_lightpressed', mainBtnSet.secondaryPressed);
  writeNineSlice('textures/ui/button_borderless_lightpressednohover', mainBtnSet.secondaryPressed);
  writeNineSlice('textures/ui/button_borderless_dark', mainBtnSet.secondaryDefault);
  writeNineSlice('textures/ui/button_borderless_darkhover', mainBtnSet.secondaryHover);
  writeNineSlice('textures/ui/button_borderless_darkpressed', mainBtnSet.secondaryPressed);
  writeNineSlice('textures/ui/dialog_background_opaque', dialogPanelPng);
  writeNineSlice('textures/ui/background_panel', panelCardPng);
  writeNineSlice('textures/ui/background_with_border', panelAccentCardPng);
  writeNineSlice('textures/ui/focus_border_white', focusWhitePng, NINESLICE_16_2);
  writeNineSlice('textures/ui/focus_border_selected', focusSelectedPng, NINESLICE_16_2);
  writeNineSlice('textures/ui/hud_tip_text_background', panelCardPng);
  writeNineSlice('textures/ui/slider_progress', progressFillPng);
  writeNineSlice('textures/ui/slider_progress_hover', progressFillPng);
  writeNineSlice('textures/ui/filled_progress_bar', progressFillPng);
  writeNineSlice('textures/ui/empty_progress_bar', progressTrackPng);
  writeFile('textures/ui/Black.png', createSolidPng(4, 4, 0, 0, 0, 255));
  writeFile('textures/ui/screen_background.png', createSolidPng(4, 4, 8, 10, 16, 170));
  if (config.enableHighlightItems) {
    writeFile('textures/ui/selected_hotbar_slot.png', createHotbarSelectorPng(config.accentHex));
  } else {
    removeIfExists('textures/ui/selected_hotbar_slot.png');
  }

  const soundDefsPath = path.join(projectDir, 'sounds/sound_definitions.json');
  if (tracks.length > 0) {
    writeFile('sounds/sound_definitions.json', JSON.stringify(buildSoundDefinitionsObject(tracks), null, 2));
  } else if (fs.existsSync(soundDefsPath)) {
    fs.unlinkSync(soundDefsPath);
  }

  return { fileCount };
}

export function packageFolderToMcpack(sourceDir: string, outputPath: string): {
  entryCount: number;
  totalBytes: number;
} {
  const writer = new StreamingZipWriter(outputPath);

  function walk(dir: string, relBase: string): void {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '.peadded_backup') continue;
      const full = path.join(dir, entry.name);
      const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(full, rel);
      } else if (entry.isFile()) {
        writer.addBuffer(rel, fs.readFileSync(full));
      }
    }
  }

  try {
    walk(sourceDir, '');
    return writer.finish();
  } catch (err) {
    writer.abort();
    throw err;
  }
}

export function copyFolderRecursive(sourceDir: string, destDir: string): number {
  fs.mkdirSync(destDir, { recursive: true });
  let count = 0;
  for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
    if (entry.name === '.peadded_backup') continue;
    const src = path.join(sourceDir, entry.name);
    const dst = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      count += copyFolderRecursive(src, dst);
    } else if (entry.isFile()) {
      fs.copyFileSync(src, dst);
      count++;
    }
  }
  return count;
}
