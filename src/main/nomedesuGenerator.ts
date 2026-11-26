import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  createDefaultScreenLayouts,
  getButtonActionMeta,
  GUI_SCREEN_CATALOG,
  mergeScreenLayouts,
  type GuiScreenLayout,
  type GuiScreenMeta,
  type GuiWidgetLayout,
} from '../shared/guiScreens';
import type {
  AnimePresetId,
  GuiConfig,
  GuiMediaPayload,
  LoadedGuiProjectMedia,
  MusicTrackMeta,
} from '../shared/types';
import { createSolidPng, encodePngRgba, hexToRgb } from './pngEncoder';
import { StreamingZipWriter } from './streamingZip';

export const DEFAULT_GUI_CONFIG: GuiConfig = {
  packName: 'My NomeDesu Anime UI',
  description: 'Custom NomeDesu_UI resource pack built with PEADDED v0.3.7',
  author: 'PEADDED Creator',
  version: [1, 0, 0],
  minEngineVersion: [1, 17, 0],
  animePreset: 'sakura_drift',
  useBackgroundAnimation: true,
  frameDuration: 0.04,
  frameCount: 12,
  accentHex: '#3b82f6',
  gradientAlpha: 0.78,
  blackOverlayAlpha: 0.65,
  useGradientRenderer: true,
  fontType: 'NotoSans',
  hideEnchantedText: true,
  enableChunkPosition: true,
  enableHighlightItems: true,
  showBackButtonLabel: true,
  hasCustomPackIcon: false,
  bgMediaType: 'preset',
  customAnimEnabled: false,
  customAnimFrameDuration: 0.05,
  customAnimFit: 'contain',
  chromaKeyThreshold: 0.44,
  chromaKeySmoothness: 0.12,
  screens: createDefaultScreenLayouts(),
};

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function pct(n: number): string {
  return `${Number(n.toFixed(1))}%`;
}

function rgbFloat(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex);
  return [
    Number((r / 255).toFixed(3)),
    Number((g / 255).toFixed(3)),
    Number((b / 255).toFixed(3)),
  ];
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

function buildFrameChainJson(
  bgFrameCount: number,
  bgFrameDuration: number,
  overlayFrameCount: number,
  overlayFrameDuration: number,
  overlayFill: boolean,
): Record<string, unknown> {
  const count = Math.max(2, Math.min(MAX_BG_PACK_FRAMES, Math.round(bgFrameCount)));
  const safeBgDur = normalizePackFrameDuration(bgFrameDuration, 0.04);
  const controls: Array<Record<string, unknown>> = [];
  const anims: Record<string, unknown> = {};
  const visibleOffset: [number, number] = [0, 0];
  const hiddenOffset: [string, number] = ['200%', 0];
  const restDuration = Number(((count - 1) * safeBgDur).toFixed(3));

  for (let i = 0; i < count; i++) {
    const showName = `nomedesu_frame_show_${i}`;
    const hideName = `nomedesu_frame_hide_${i}`;
    const initName = `nomedesu_frame_init_${i}`;

    anims[showName] = {
      anim_type: 'offset',
      easing: 'linear',
      duration: '$nomedesu_frame_duration',
      from: visibleOffset,
      to: visibleOffset,
      next: `@nomedesu_background.${hideName}`,
    };

    anims[hideName] = {
      anim_type: 'offset',
      easing: 'linear',
      duration: restDuration,
      from: hiddenOffset,
      to: hiddenOffset,
      next: `@nomedesu_background.${showName}`,
    };

    if (i > 0) {
      anims[initName] = {
        anim_type: 'offset',
        easing: 'linear',
        duration: Number((i * safeBgDur).toFixed(3)),
        from: hiddenOffset,
        to: hiddenOffset,
        next: `@nomedesu_background.${showName}`,
      };
    }

    controls.push({
      [`frame_${i}@nomedesu_background.nomedesu_animation_bg_path`]: {
        $nomedesu_image_frame: `${i}`,
        offset: i === 0 ? visibleOffset : hiddenOffset,
        anims: [`@nomedesu_background.${i === 0 ? showName : initName}`],
      },
    });
  }

  // Optional chroma-keyed green screen overlay animation layer
  const overlayControls: Array<Record<string, unknown>> = [];
  if (overlayFrameCount === 1) {
    overlayControls.push({
      'overlay_frame_0@nomedesu_background.nomedesu_overlay_bg_path': {
        $nomedesu_overlay_frame: '0',
      },
    });
  } else if (overlayFrameCount >= 2) {
    const oCount = Math.min(MAX_OVERLAY_PACK_FRAMES, Math.round(overlayFrameCount));
    const safeOvDur = normalizePackFrameDuration(overlayFrameDuration, 0.05);
    const oRest = Number(((oCount - 1) * safeOvDur).toFixed(3));
    for (let i = 0; i < oCount; i++) {
      const showName = `nomedesu_overlay_show_${i}`;
      const hideName = `nomedesu_overlay_hide_${i}`;
      const initName = `nomedesu_overlay_init_${i}`;

      anims[showName] = {
        anim_type: 'offset',
        easing: 'linear',
        duration: '$nomedesu_overlay_frame_duration',
        from: visibleOffset,
        to: visibleOffset,
        next: `@nomedesu_background.${hideName}`,
      };

      anims[hideName] = {
        anim_type: 'offset',
        easing: 'linear',
        duration: oRest,
        from: hiddenOffset,
        to: hiddenOffset,
        next: `@nomedesu_background.${showName}`,
      };

      if (i > 0) {
        anims[initName] = {
          anim_type: 'offset',
          easing: 'linear',
          duration: Number((i * safeOvDur).toFixed(3)),
          from: hiddenOffset,
          to: hiddenOffset,
          next: `@nomedesu_background.${showName}`,
        };
      }

      overlayControls.push({
        [`overlay_frame_${i}@nomedesu_background.nomedesu_overlay_bg_path`]: {
          $nomedesu_overlay_frame: `${i}`,
          offset: i === 0 ? visibleOffset : hiddenOffset,
          anims: [`@nomedesu_background.${i === 0 ? showName : initName}`],
        },
      });
    }
  }

  return {
    namespace: 'nomedesu_background',
    nomedesu_animation_background_frame: {
      type: 'panel',
      size: ['100%', '100%'],
      controls,
    },
    nomedesu_overlay_animation_frame: {
      type: 'panel',
      size: ['100%', '100%'],
      controls: overlayControls,
    },
    'nomedesu_setting_static_background@nomedesu_common.nomedesu_setting_scr_background': {
      ignored: '(not $is_pregame)',
      '$nomedesu_scr_background_path|default': 'nomedesu_background/nomedesu_background_static',
    },
    'nomedesu_static_background@nomedesu_common.nomedesu_scr_background': {
      '$nomedesu_scr_background_path|default': 'nomedesu_background/nomedesu_background_static',
    },
    'nomedesu_animation_bg_path@nomedesu_common.empty_image': {
      texture: "('nomedesu_background/nomedesu_background_frame/' + $nomedesu_image_frame + '_frame')",
      fill: true,
    },
    'nomedesu_overlay_bg_path@nomedesu_common.empty_image': {
      texture: "('nomedesu_background/nomedesu_overlay_frame/' + $nomedesu_overlay_frame + '_frame')",
      fill: overlayFill,
      keep_ratio: !overlayFill,
      size: ['100%', '100%'],
    },
    'nomedesu_animation_bg_anim@nomedesu_config.nomedesu_main_config': {
      anim_type: 'offset',
      easing: 'linear',
      duration: '$nomedesu_frame_duration',
      from: '$nomedesu_animation_bg_offset',
      to: '$nomedesu_animation_bg_offset',
    },
    ...anims,
  };
}

function buildWidgetControlJson(
  screenMeta: GuiScreenMeta,
  widget: GuiWidgetLayout,
  config: GuiConfig,
): Record<string, unknown> {
  const colorVal = widget.color ? rgbFloat(widget.color) : '$nomedesu_icon_color';
  const baseFrame: Record<string, unknown> = {
    anchor_from: 'top_left',
    anchor_to: 'top_left',
    offset: [pct(widget.x), pct(widget.y)],
    size: [pct(widget.w), pct(widget.h)],
    alpha: Number(clamp01(widget.opacity).toFixed(2)),
    ...(widget.visible ? {} : { ignored: true }),
  };

  if (widget.kind === 'button_group' && widget.buttons && widget.buttons.length > 0) {
    const buttonControls: Array<Record<string, unknown>> = widget.buttons.map((btn, idx) => {
      const actionMeta = getButtonActionMeta(btn.action);
      if (actionMeta.bedrockButtonName) {
        return {
          [`btn_${idx}@nomedesu_common.nomedesu_action_button`]: {
            size: ['100%', 'fill'],
            $button_text: btn.label || `Button ${idx + 1}`,
            $pressed_button_name: actionMeta.bedrockButtonName,
          },
        };
      }
      return {
        [`btn_${idx}@nomedesu_common.empty_panel`]: {
          size: ['100%', 'fill'],
          controls: [
            {
              'btn_bg@nomedesu_common.empty_image': {
                size: ['100%', '100%'],
                texture: 'nomedesu_res/nomedesu_button/nomedesu_gray',
                alpha: 0.82,
              },
            },
            {
              'btn_label@nomedesu_common.empty_label': {
                text: btn.label || `Item ${idx + 1}`,
                font_type: '$nomedesu_button_text_font_type',
                color: colorVal,
                anchor_from: 'center',
                anchor_to: 'center',
              },
            },
          ],
        },
      };
    });

    return {
      [`${widget.id}@nomedesu_common.empty_panel`]: {
        ...baseFrame,
        ...(screenMeta.id === 'start_screen' && widget.id === 'main_buttons'
          ? {
              anims: [
                '@nomedesu_anim.nomedesu_start_in_anim_push',
                '@nomedesu_anim.nomedesu_start_in_anim_pop',
                '@nomedesu_anim.nomedesu_start_out_anim_push',
              ],
            }
          : {}),
        controls: [
          {
            button_stack: {
              type: 'stack_panel',
              orientation: 'vertical',
              size: ['100%', '100%'],
              controls: buttonControls,
            },
          },
        ],
      },
    };
  }

  if (widget.kind === 'title') {
    const titleText =
      screenMeta.id === 'start_screen' && (!widget.text || widget.text === 'NomeDesu UI')
        ? config.packName.trim() || 'NomeDesu UI'
        : widget.text || widget.label;
    return {
      [`${widget.id}@nomedesu_common.empty_panel`]: {
        ...baseFrame,
        controls: [
          {
            'label@nomedesu_common.empty_label': {
              text: titleText,
              font_type: '$nomedesu_start_label_font_type',
              font_scale_factor: 1.35,
              color: colorVal,
              anchor_from: 'left_middle',
              anchor_to: 'left_middle',
            },
          },
        ],
      },
    };
  }

  if (widget.kind === 'progress_bar') {
    return {
      [`${widget.id}@nomedesu_common.empty_panel`]: {
        ...baseFrame,
        controls: [
          {
            'bar_bg@nomedesu_common.empty_image': {
              size: ['100%', '100%'],
              texture: 'nomedesu_res/nomedesu_button/nomedesu_gray',
            },
          },
          {
            'bar_fill@nomedesu_common.empty_image': {
              size: ['100%', '100%'],
              anchor_from: 'left_middle',
              anchor_to: 'left_middle',
              texture: 'nomedesu_res/nomedesu_button/nomedesu_accent',
              anims: ['@nomedesu_anim.nomedesu_loading_bar_anim_size_0'],
            },
          },
        ],
      },
    };
  }

  return {
    [`${widget.id}@nomedesu_common.empty_panel`]: {
      ...baseFrame,
      controls: [
        {
          'panel_bg@nomedesu_common.empty_image': {
            size: ['100%', '100%'],
            texture: 'nomedesu_res/nomedesu_button/nomedesu_gray',
            alpha: Number((clamp01(widget.opacity) * 0.85).toFixed(2)),
          },
        },
        ...(widget.text
          ? [
              {
                'panel_label@nomedesu_common.empty_label': {
                  text: widget.text.split('|')[0],
                  font_type: '$nomedesu_label_font_type',
                  color: colorVal,
                  anchor_from: 'top_left',
                  anchor_to: 'top_left',
                  offset: [8, 6],
                },
              },
            ]
          : []),
      ],
    },
  };
}

function buildScreenFilesForMeta(
  meta: GuiScreenMeta,
  layout: GuiScreenLayout,
  config: GuiConfig,
): { nomedesuJson: Record<string, unknown>; bedrockJson: Record<string, unknown> } {
  const widgetControls = Object.values(layout.widgets).map((w) =>
    buildWidgetControlJson(meta, w, config),
  );

  const rootControlName = `nomedesu_${meta.id}_root`;
  const nomedesuJson: Record<string, unknown> = {
    namespace: meta.nomedesuNamespace,
    [`${rootControlName}@nomedesu_common.custom_empty_panel`]: {
      size: ['100%', '100%'],
      controls: [
        ...(layout.bgAlpha > 0.01
          ? [
              {
                'screen_dim_overlay@nomedesu_common.empty_image': {
                  size: ['100%', '100%'],
                  texture: 'nomedesu_res/nomedesu_button/nomedesu_gray',
                  alpha: Number(clamp01(layout.bgAlpha).toFixed(2)),
                  layer: -1,
                },
              },
            ]
          : []),
        ...widgetControls,
      ],
    },
  };

  const bgContent = layout.useAnimeBg
    ? 'nomedesu_background.nomedesu_static_background'
    : 'nomedesu_background.nomedesu_setting_static_background';
  const rootRef = `${meta.nomedesuNamespace}.${rootControlName}`;

  let bedrockJson: Record<string, unknown>;
  switch (meta.id) {
    case 'start_screen':
      bedrockJson = {
        namespace: 'start',
        'start_screen@common.base_screen': {
          $screen_content: rootRef,
          $screen_bg_content: bgContent,
        },
      };
      break;
    case 'play_screen':
      bedrockJson = {
        namespace: 'play',
        'play_screen@common.base_screen': {
          $screen_bg_content: bgContent,
          modifications: [
            {
              array_name: 'controls',
              operation: 'insert_front',
              value: { [`nomedesu_play_overlay@${rootRef}`]: { layer: 2 } },
            },
          ],
        },
      };
      break;
    case 'settings_screen':
      bedrockJson = {
        namespace: 'settings',
        'settings_screen_base@common.base_screen': {
          $screen_bg_content: bgContent,
          modifications: [
            {
              array_name: 'controls',
              operation: 'insert_front',
              value: { [`nomedesu_settings_overlay@${rootRef}`]: { layer: 2 } },
            },
          ],
        },
      };
      break;
    case 'hud_screen': {
      const hotbar = layout.widgets.hotbar;
      const coords = layout.widgets.coords_box;
      bedrockJson = {
        namespace: 'hud',
        root_panel: {
          modifications: [
            {
              array_name: 'controls',
              operation: 'insert_front',
              value: { [`nomedesu_hud_layout@${rootRef}`]: { layer: 1 } },
            },
          ],
        },
        ...(hotbar
          ? {
              centered_gui_elements_at_bottom_middle: {
                offset: [pct(hotbar.x - 24), pct(hotbar.y - 81)],
                ...(hotbar.visible ? {} : { ignored: true }),
              },
            }
          : {}),
        ...(coords
          ? {
              player_position: {
                offset: [pct(coords.x), pct(coords.y)],
                ...(coords.visible ? {} : { ignored: true }),
              },
            }
          : {}),
      };
      break;
    }
    case 'pause_screen':
      bedrockJson = {
        namespace: 'pause',
        'pause_screen@common.base_screen': {
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
          modifications: [
            {
              array_name: 'controls',
              operation: 'insert_front',
              value: { [`nomedesu_pause_overlay@${rootRef}`]: { layer: 2 } },
            },
          ],
        },
      };
      break;
    case 'inventory_screen':
      bedrockJson = {
        namespace: 'crafting',
        'inventory_screen@common.inventory_screen_common': {
          modifications: [
            {
              array_name: 'controls',
              operation: 'insert_front',
              value: { [`nomedesu_inventory_overlay@${rootRef}`]: { layer: 2 } },
            },
          ],
        },
      };
      break;
    case 'chest_screen':
      bedrockJson = {
        namespace: 'chest',
        'small_chest_screen@common.inventory_screen_common': {
          modifications: [
            {
              array_name: 'controls',
              operation: 'insert_front',
              value: { [`nomedesu_chest_overlay@${rootRef}`]: { layer: 2 } },
            },
          ],
        },
      };
      break;
    case 'chat_screen':
      bedrockJson = {
        namespace: 'chat',
        'chat_screen@common.base_screen': {
          modifications: [
            {
              array_name: 'controls',
              operation: 'insert_front',
              value: { [`nomedesu_chat_overlay@${rootRef}`]: { layer: 2 } },
            },
          ],
        },
      };
      break;
    case 'death_screen':
      bedrockJson = {
        namespace: 'death',
        'death_screen@common.base_screen': {
          ...(layout.useAnimeBg ? { $screen_bg_content: bgContent } : {}),
          modifications: [
            {
              array_name: 'controls',
              operation: 'insert_front',
              value: { [`nomedesu_death_overlay@${rootRef}`]: { layer: 2 } },
            },
          ],
        },
      };
      break;
    case 'progress_screen':
      bedrockJson = {
        namespace: 'progress',
        'world_loading_progress_screen@progress.progress_screen': {
          $screen_bg_content: bgContent,
          modifications: [
            {
              array_name: 'controls',
              operation: 'insert_front',
              value: { [`nomedesu_progress_overlay@${rootRef}`]: { layer: 2 } },
            },
          ],
        },
      };
      break;
  }

  return { nomedesuJson, bedrockJson };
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
  return defs;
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
  let fileCount = 0;

  const writeFile = (rel: string, data: string | Buffer) => {
    const full = path.join(projectDir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, data);
    fileCount++;
  };

  const removeIfExists = (rel: string) => {
    const full = path.join(projectDir, rel);
    if (fs.existsSync(full)) fs.unlinkSync(full);
  };

  const manifest = {
    format_version: 2,
    header: {
      name: config.packName.trim() || 'NomeDesu Custom UI',
      description: config.description.trim() || 'Built with PEADDED v0.3.7',
      uuid: headerUuid,
      version: config.version,
      min_engine_version: config.minEngineVersion,
    },
    modules: [
      {
        description: 'NomeDesu_UI JSON UI and audio resources',
        type: 'resources',
        uuid: moduleUuid,
        version: config.version,
      },
    ],
    metadata: {
      authors: [config.author.trim() || 'PEADDED'],
      generated_with: {
        peadded: ['0.3.7'],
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
  const enabledScreenFiles: string[] = [];

  for (const meta of GUI_SCREEN_CATALOG) {
    const layout = screenLayouts[meta.id];
    if (layout.enabled) {
      const { nomedesuJson, bedrockJson } = buildScreenFilesForMeta(meta, layout, config);
      writeFile(meta.nomedesuFile, JSON.stringify(nomedesuJson, null, 2));
      writeFile(meta.bedrockFile, JSON.stringify(bedrockJson, null, 2));
      enabledScreenFiles.push(meta.nomedesuFile);
    } else {
      removeIfExists(meta.nomedesuFile);
      removeIfExists(meta.bedrockFile);
    }
  }

  const uiDefs = {
    ui_defs: [
      'nomedesu_config/config.json',
      'nomedesu_ui/nomedesu_common/nomedesu_ui_common.json',
      'nomedesu_ui/nomedesu_common/nomedesu_bg_common.json',
      'nomedesu_ui/nomedesu_common/nomedesu_anim.json',
      ...enabledScreenFiles,
    ],
  };
  writeFile('ui/_ui_defs.json', JSON.stringify(uiDefs, null, 2));

  const bgFrameDuration = normalizePackFrameDuration(config.frameDuration, 0.04);
  const overlayFrameDuration = normalizePackFrameDuration(config.customAnimFrameDuration, 0.05);
  const uiConfig = {
    namespace: 'nomedesu_config',
    nomedesu_main_config: {
      '$nomedesu_hide_enchanted_text|default': config.hideEnchantedText,
      '$nomedesu_enable_chunk_position|default': config.enableChunkPosition,
      '$nomedesu_enable_highlight_items|default': config.enableHighlightItems,
      '$nomedesu_start_label_font_type|default': config.fontType,
      '$nomedesu_button_text_font_type|default': config.fontType,
      '$nomedesu_label_font_type|default': config.fontType,
      '$nomedesu_dialog_font_type|default': config.fontType,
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
    'nomedesu_action_button@common_buttons.light_text_button': {
      '$button_text|default': 'Button',
      '$pressed_button_name|default': 'button.menu_play',
      '$button_text_font_type|default': '$nomedesu_button_text_font_type',
    },
    'nomedesu_gradient_renderer@nomedesu_common.empty_custom': {
      renderer: 'gradient_renderer',
      layer: -10,
    },
    'nomedesu_setting_scr_background@nomedesu_common.custom_empty_panel': {
      controls: [
        {
          'nomedesu_background_path@nomedesu_common.empty_image': {
            ignored: '(not $use_setting_background_static_customs)',
            size: ['100%', '100%'],
            texture: '$nomedesu_scr_background_path',
            fill: true,
            layer: 1,
          },
        },
        {
          'nomedesu_animation_background_frame@nomedesu_background.nomedesu_animation_background_frame': {
            ignored: '(not $use_background_animation)',
            layer: 1,
          },
        },
        {
          'nomedesu_overlay_animation_frame@nomedesu_background.nomedesu_overlay_animation_frame': {
            ignored: '(not $use_custom_overlay_animation)',
            layer: 2,
          },
        },
        {
          'nomedesu_black_background_layer@nomedesu_common.empty_image': {
            ignored: '(not $use_setting_black_background_layer)',
            size: ['100%', '100%'],
            texture: 'textures/ui/Black',
            fill: true,
            alpha: '$black_background_layer_alpha',
            layer: 3,
          },
        },
      ],
    },
    'nomedesu_scr_background@nomedesu_common.custom_empty_panel': {
      controls: [
        {
          'use_gradient@nomedesu_common.nomedesu_gradient_renderer': {
            ignored: '(not $use_gradient_renderer)',
            size: ['45%', '100%'],
            gradient_direction: 'horizontal',
            color1: '$nomedesu_color_gradient_renderer',
            color2: [0, 0, 0, 0.0],
            anchor_from: 'left_middle',
            anchor_to: 'left_middle',
          },
        },
        {
          'static_bg@nomedesu_common.empty_image': {
            ignored: '(not $use_background_static_customs)',
            layer: -11,
            fill: true,
            texture: '$nomedesu_scr_background_path',
            size: ['100%', '100%'],
          },
        },
        {
          'anim_bg@nomedesu_background.nomedesu_animation_background_frame': {
            ignored: '(not $use_background_animation)',
            layer: -10,
          },
        },
        {
          'overlay_anim_bg@nomedesu_background.nomedesu_overlay_animation_frame': {
            ignored: '(not $use_custom_overlay_animation)',
            layer: -9,
          },
        },
      ],
    },
  };
  writeFile('nomedesu_ui/nomedesu_common/nomedesu_ui_common.json', JSON.stringify(uiCommon, null, 2));

  writeFile(
    'nomedesu_ui/nomedesu_common/nomedesu_bg_common.json',
    JSON.stringify(
      buildFrameChainJson(
        activeBgFrameCount,
        bgFrameDuration,
        activeOverlayCount,
        overlayFrameDuration,
        config.customAnimFit === 'cover',
      ),
      null,
      2,
    ),
  );

  const uiAnim = {
    namespace: 'nomedesu_anim',
    nomedesu_start_out_anim_push: {
      anim_type: 'offset',
      easing: 'in_cubic',
      duration: '$transition_time_push',
      from: [2, 0],
      to: ['-25%', 0],
      play_event: 'screen.exit_push',
      end_event: 'screen.exit_end',
    },
    nomedesu_start_in_anim_push: {
      anim_type: 'offset',
      easing: 'out_cubic',
      duration: '$transition_time_push',
      from: ['-25%', 0],
      to: [2, 0],
      play_event: 'screen.entrance_push',
      end_event: 'screen.entrance_end',
    },
    nomedesu_start_in_anim_pop: {
      anim_type: 'offset',
      easing: 'out_cubic',
      duration: '$transition_time_pop',
      from: ['-25%', 0],
      to: [2, 0],
      play_event: 'screen.entrance_pop',
      end_event: 'screen.entrance_end',
    },
    nomedesu_loading_bar_anim_size_0: {
      anim_type: 'size',
      easing: 'in_sine',
      duration: 1.4,
      from: ['10%', '100%'],
      to: ['100%', '100%'],
      next: '@nomedesu_anim.nomedesu_loading_bar_anim_size_1',
    },
    nomedesu_loading_bar_anim_size_1: {
      anim_type: 'size',
      easing: 'linear',
      duration: 0.9,
      from: ['100%', '100%'],
      to: ['10%', '100%'],
      next: '@nomedesu_anim.nomedesu_loading_bar_anim_size_0',
    },
  };
  writeFile('nomedesu_ui/nomedesu_common/nomedesu_anim.json', JSON.stringify(uiAnim, null, 2));

  writeFile('nomedesu_res/nomedesu_button/nomedesu_transparent.png', createSolidPng(16, 16, 0, 0, 0, 0));
  writeFile('nomedesu_res/nomedesu_button/nomedesu_gray.png', createSolidPng(16, 16, 48, 54, 66, 190));
  writeFile('nomedesu_res/nomedesu_button/nomedesu_accent.png', createSolidPng(16, 16, ar, ag, ab, 230));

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
