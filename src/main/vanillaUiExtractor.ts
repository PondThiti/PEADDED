import path from 'node:path';
import { GUI_SCREEN_CATALOG, type GuiScreenId } from '../shared/guiScreens';
import type {
  GameSettingsCategory,
  GameSettingsOption,
  VanillaGameDataSnapshot,
  VanillaUiFileSummary,
} from '../shared/types';
import { removeTrailingCommas, stripJsonComments } from '../shared/jsonUtils';
import {
  locateMinecraftGameDataDir,
  readVanillaLangMap,
  readVanillaTitleLogoDataUrl,
  readVanillaUiFiles,
} from './brarchiveReader';

let cachedSnapshot: VanillaGameDataSnapshot | null = null;
let cachedUiFilesMap: Map<string, string> | null = null;

function getUiFilesCached(): Map<string, string> {
  if (!cachedUiFilesMap) {
    cachedUiFilesMap = readVanillaUiFiles();
  }
  return cachedUiFilesMap;
}

const SETTINGS_SECTION_SPECS: Array<{
  id: string;
  group: GameSettingsCategory['group'];
  titleEn: string;
  titleTh: string;
  sourceFile: string;
  sectionKeys: string[];
}> = [
  {
    id: 'accessibility',
    group: 'general',
    titleEn: 'Accessibility',
    titleTh: 'การเข้าถึง (Accessibility)',
    sourceFile: 'ui/settings_sections/general_section.json',
    sectionKeys: ['accessibility_section'],
  },
  {
    id: 'keyboard_mouse',
    group: 'controls',
    titleEn: 'Keyboard & Mouse',
    titleTh: 'คีย์บอร์ด & เมาส์',
    sourceFile: 'ui/settings_sections/controls_section.json',
    sectionKeys: ['keyboard_and_mouse_section'],
  },
  {
    id: 'controller',
    group: 'controls',
    titleEn: 'Controller',
    titleTh: 'จอยคอนโทรลเลอร์',
    sourceFile: 'ui/settings_sections/controls_section.json',
    sectionKeys: ['controller_section'],
  },
  {
    id: 'touch',
    group: 'controls',
    titleEn: 'Touch',
    titleTh: 'การสัมผัส (Touch)',
    sourceFile: 'ui/settings_sections/controls_section.json',
    sectionKeys: ['touch_section'],
  },
  {
    id: 'general',
    group: 'general',
    titleEn: 'General',
    titleTh: 'ทั่วไป (General)',
    sourceFile: 'ui/settings_sections/general_section.json',
    sectionKeys: ['general_tab_section', 'profile_section'],
  },
  {
    id: 'account',
    group: 'general',
    titleEn: 'Account / Profile',
    titleTh: 'บัญชี & โปรไฟล์',
    sourceFile: 'ui/settings_sections/general_section.json',
    sectionKeys: ['account_section'],
  },
  {
    id: 'video',
    group: 'general',
    titleEn: 'Video',
    titleTh: 'ภาพ & กราฟิก (Video)',
    sourceFile: 'ui/settings_sections/general_section.json',
    sectionKeys: ['video_section', 'advanced_graphics_options_section'],
  },
  {
    id: 'audio',
    group: 'general',
    titleEn: 'Audio',
    titleTh: 'เสียง (Audio)',
    sourceFile: 'ui/settings_sections/general_section.json',
    sectionKeys: ['sound_section'],
  },
  {
    id: 'creator',
    group: 'general',
    titleEn: 'Creator',
    titleTh: 'ผู้สร้าง (Creator & Content Log)',
    sourceFile: 'ui/settings_sections/general_section.json',
    sectionKeys: ['creator_section', 'creator_toggles_panel', 'debugger_toggles_panel'],
  },
  {
    id: 'global_resources',
    group: 'general',
    titleEn: 'Global Resources',
    titleTh: 'แพ็กทรัพยากร (Global Resources)',
    sourceFile: 'ui/settings_sections/general_section.json',
    sectionKeys: ['global_texture_pack_section'],
  },
  {
    id: 'storage',
    group: 'general',
    titleEn: 'Storage',
    titleTh: 'พื้นที่เก็บข้อมูล (Storage)',
    sourceFile: 'ui/settings_sections/general_section.json',
    sectionKeys: ['storage_management_section'],
  },
  {
    id: 'language',
    group: 'general',
    titleEn: 'Language',
    titleTh: 'ภาษา (Language)',
    sourceFile: 'ui/settings_sections/general_section.json',
    sectionKeys: ['language_section'],
  },
  {
    id: 'world_game',
    group: 'world',
    titleEn: 'Game (World Settings)',
    titleTh: 'ตั้งค่าโลก (Game)',
    sourceFile: 'ui/settings_sections/world_section.json',
    sectionKeys: ['game_section'],
  },
  {
    id: 'world_multiplayer',
    group: 'world',
    titleEn: 'Multiplayer',
    titleTh: 'ผู้เล่นหลายคน (Multiplayer)',
    sourceFile: 'ui/settings_sections/world_section.json',
    sectionKeys: ['multiplayer_section'],
  },
  {
    id: 'social',
    group: 'social',
    titleEn: 'Social / Party',
    titleTh: 'โซเชียล / ปาร์ตี้',
    sourceFile: 'ui/settings_sections/social_section.json',
    sectionKeys: ['party_section'],
  },
];

function prettifyBindingLabel(raw: string): string {
  const clean = raw
    .replace(/^#/, '')
    .replace(/_slider_label$/i, '')
    .replace(/_dropdown_toggle_label$/i, '')
    .replace(/_toggle_label$/i, '')
    .replace(/^options\./i, '')
    .replace(/^createWorldScreen\./i, '')
    .replace(/[_.]+/g, ' ')
    .trim();
  if (!clean) return raw;
  return clean.replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
}

function classifyControlKind(controlKey: string, obj: Record<string, unknown>): GameSettingsOption['kind'] | null {
  const lower = controlKey.toLowerCase();
  if (lower.includes('option_toggle') || typeof obj.$option_binding_name === 'string' && typeof obj.$toggle_name === 'string') {
    return 'toggle';
  }
  if (lower.includes('option_slider') || typeof obj.$slider_name === 'string') {
    return 'slider';
  }
  if (lower.includes('option_dropdown') || typeof obj.$dropdown_name === 'string') {
    return 'dropdown';
  }
  if (lower.includes('option_text_edit') || typeof obj.$text_edit_box_content_binding_name === 'string') {
    return 'text';
  }
  if (lower.includes('action_button') || lower.includes('link_button') || typeof obj.$pressed_button_name === 'string') {
    return 'button';
  }
  return null;
}

function collectOptionsFromNode(
  node: unknown,
  langMap: Record<string, string>,
  out: GameSettingsOption[],
  seenKeys: Set<string>,
): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectOptionsFromNode(item, langMap, out, seenKeys);
    }
    return;
  }

  const rec = node as Record<string, unknown>;
  for (const [k, v] of Object.entries(rec)) {
    if (!v || typeof v !== 'object') continue;
    if (Array.isArray(v)) {
      collectOptionsFromNode(v, langMap, out, seenKeys);
      continue;
    }

    const child = v as Record<string, unknown>;
    const kind = classifyControlKind(k, child);
    const rawLabel =
      (typeof child.$option_label === 'string' && child.$option_label) ||
      (typeof child.$button_text === 'string' && child.$button_text) ||
      (typeof child.$option_slider_label === 'string' && child.$option_slider_label) ||
      '';

    if (kind && rawLabel && !rawLabel.startsWith('$')) {
      const resolved = langMap[rawLabel] || prettifyBindingLabel(rawLabel);
      const dedupKey = `${kind}:${rawLabel}`;
      if (!seenKeys.has(dedupKey) && resolved.length >= 2) {
        seenKeys.add(dedupKey);
        const sampleValue =
          kind === 'toggle'
            ? 'ON'
            : kind === 'slider'
              ? '70%'
              : kind === 'dropdown'
                ? rawLabel.includes('ui_profile') || resolved.toLowerCase().includes('ui profile')
                  ? 'Classic / Pocket'
                  : 'Default'
                : undefined;
        out.push({
          id: `${k.split('@')[0]}_${out.length}`,
          labelKey: rawLabel,
          label: resolved,
          kind,
          sampleValue,
        });
      }
    }

    if (child.controls) {
      collectOptionsFromNode(child.controls, langMap, out, seenKeys);
    }
  }
}

const FALLBACK_SETTINGS_CATALOG: GameSettingsCategory[] = [
  {
    id: 'accessibility',
    group: 'general',
    titleEn: 'Accessibility',
    titleTh: 'การเข้าถึง (Accessibility)',
    sectionKey: 'accessibility_section',
    sourceFile: 'ui/settings_sections/general_section.json',
    options: [
      { id: 'tts_ui', labelKey: 'options.enableUITextToSpeech', label: 'Text To Speech For UI', kind: 'toggle', sampleValue: 'OFF' },
      { id: 'tts_chat', labelKey: 'options.enableChatTextToSpeech', label: 'Text To Speech For Chat', kind: 'toggle', sampleValue: 'OFF' },
      { id: 'chat_bg', labelKey: 'options.chatBackgroundOpacity', label: 'Text Background Opacity', kind: 'slider', sampleValue: '60%' },
      { id: 'glint_speed', labelKey: 'options.glintSpeed', label: 'Glint Speed', kind: 'slider', sampleValue: '50%' },
      { id: 'glint_strength', labelKey: 'options.glintStrength', label: 'Glint Strength', kind: 'slider', sampleValue: '75%' },
      { id: 'darkness_pulse', labelKey: 'options.darknessEffectModifier', label: 'Darkness Effect', kind: 'slider', sampleValue: '100%' },
    ],
  },
  {
    id: 'keyboard_mouse',
    group: 'controls',
    titleEn: 'Keyboard & Mouse',
    titleTh: 'คีย์บอร์ด & เมาส์',
    sectionKey: 'keyboard_and_mouse_section',
    sourceFile: 'ui/settings_sections/controls_section.json',
    options: [
      { id: 'sens', labelKey: '#keyboard_mouse_sensitivity_slider_label', label: 'Sensitivity', kind: 'slider', sampleValue: '60' },
      { id: 'invert_y', labelKey: 'options.invertYAxis', label: 'Invert Y-Axis', kind: 'toggle', sampleValue: 'OFF' },
      { id: 'auto_jump', labelKey: 'options.autojump', label: 'Auto Jump', kind: 'toggle', sampleValue: 'OFF' },
      { id: 'toggle_crouch', labelKey: 'options.toggleCrouch', label: 'Sneak (Toggle)', kind: 'toggle', sampleValue: 'OFF' },
      { id: 'full_kb', labelKey: 'options.fullKeyboardGameplay', label: 'Full Keyboard Gameplay', kind: 'toggle', sampleValue: 'OFF' },
    ],
  },
  {
    id: 'controller',
    group: 'controls',
    titleEn: 'Controller',
    titleTh: 'จอยคอนโทรลเลอร์',
    sectionKey: 'controller_section',
    sourceFile: 'ui/settings_sections/controls_section.json',
    options: [
      { id: 'c_sens', labelKey: '#controller_sensitivity_slider_label', label: 'Controller Sensitivity', kind: 'slider', sampleValue: '55' },
      { id: 'c_invert', labelKey: 'options.invertYAxis', label: 'Invert Y-Axis', kind: 'toggle', sampleValue: 'OFF' },
      { id: 'c_autojump', labelKey: 'options.autojump', label: 'Auto Jump', kind: 'toggle', sampleValue: 'ON' },
      { id: 'c_hints', labelKey: 'options.hidetooltips', label: 'Hide Controller Hints', kind: 'toggle', sampleValue: 'OFF' },
    ],
  },
  {
    id: 'touch',
    group: 'controls',
    titleEn: 'Touch',
    titleTh: 'การสัมผัส (Touch)',
    sectionKey: 'touch_section',
    sourceFile: 'ui/settings_sections/controls_section.json',
    options: [
      { id: 't_scheme', labelKey: 'options.enableNewTouchControlSchemes', label: 'Touch Control Mode', kind: 'dropdown', sampleValue: 'Joystick & Aim' },
      { id: 't_sens', labelKey: '#touch_sensitivity_slider_label', label: 'Touch Sensitivity', kind: 'slider', sampleValue: '60' },
      { id: 't_left', labelKey: 'options.lefthanded', label: 'Left Hand Mode', kind: 'toggle', sampleValue: 'OFF' },
      { id: 't_autojump', labelKey: 'options.autojump', label: 'Auto Jump', kind: 'toggle', sampleValue: 'ON' },
      { id: 't_btn_size', labelKey: '#button_size_slider_label', label: 'Button Size', kind: 'slider', sampleValue: '50%' },
    ],
  },
  {
    id: 'general',
    group: 'general',
    titleEn: 'General',
    titleTh: 'ทั่วไป (General)',
    sectionKey: 'general_tab_section',
    sourceFile: 'ui/settings_sections/general_section.json',
    options: [
      { id: 'auto_update', labelKey: 'options.autoUpdateMode', label: 'Auto Update Unlocked Packs', kind: 'dropdown', sampleValue: 'On with Wi-Fi' },
      { id: 'trusted_skins', labelKey: 'options.onlyTrustedSkinsAllowed', label: 'Only Allow Trusted Skins', kind: 'toggle', sampleValue: 'OFF' },
      { id: 'profanity', labelKey: 'options.filterProfanity', label: 'Profanity Filter', kind: 'toggle', sampleValue: 'ON' },
      { id: 'pause_focus', labelKey: 'options.pauseMenuOnFocusLost', label: 'Pause Menu on Focus Lost', kind: 'toggle', sampleValue: 'ON' },
    ],
  },
  {
    id: 'video',
    group: 'general',
    titleEn: 'Video',
    titleTh: 'ภาพ & กราฟิก (Video)',
    sectionKey: 'video_section',
    sourceFile: 'ui/settings_sections/general_section.json',
    options: [
      { id: 'brightness', labelKey: 'options.gamma', label: 'Brightness', kind: 'slider', sampleValue: '75%' },
      { id: 'camera', labelKey: 'options.cameraPerspective', label: 'Camera Perspective', kind: 'dropdown', sampleValue: 'First Person' },
      { id: 'fov', labelKey: 'options.fov', label: 'Field of View (FOV)', kind: 'slider', sampleValue: '80°' },
      { id: 'hide_hand', labelKey: 'options.hidehand', label: 'Hide Hand', kind: 'toggle', sampleValue: 'OFF' },
      { id: 'hide_doll', labelKey: 'options.hidepaperdoll', label: 'Hide Paper Doll', kind: 'toggle', sampleValue: 'OFF' },
      { id: 'hide_hud', labelKey: 'options.hidehud', label: 'Hide HUD', kind: 'toggle', sampleValue: 'OFF' },
      { id: 'ui_profile', labelKey: 'options.uiprofile', label: 'UI Profile', kind: 'dropdown', sampleValue: 'Classic / Pocket' },
      { id: 'gui_scale', labelKey: 'options.guiscale', label: 'GUI Scale Modifier', kind: 'slider', sampleValue: '0' },
      { id: 'render_dist', labelKey: 'options.renderDistance', label: 'Render Distance', kind: 'slider', sampleValue: '16 chunks' },
      { id: 'fancy_leaves', labelKey: 'options.fancyleaves', label: 'Fancy Leaves', kind: 'toggle', sampleValue: 'ON' },
      { id: 'smooth_light', labelKey: 'options.smooth_lighting', label: 'Smooth Lighting', kind: 'toggle', sampleValue: 'ON' },
      { id: 'fancy_skies', labelKey: 'options.fancyskies', label: 'Beautiful Skies', kind: 'toggle', sampleValue: 'ON' },
    ],
  },
  {
    id: 'audio',
    group: 'general',
    titleEn: 'Audio',
    titleTh: 'เสียง (Audio)',
    sectionKey: 'sound_section',
    sourceFile: 'ui/settings_sections/general_section.json',
    options: [
      { id: 'vol_main', labelKey: 'options.mainVolume', label: 'Main Volume', kind: 'slider', sampleValue: '100%' },
      { id: 'vol_music', labelKey: 'options.music', label: 'Music', kind: 'slider', sampleValue: '80%' },
      { id: 'vol_sound', labelKey: 'options.sound', label: 'Sound', kind: 'slider', sampleValue: '100%' },
      { id: 'vol_jukebox', labelKey: 'options.jukeboxVolume', label: 'Jukebox / Note Blocks', kind: 'slider', sampleValue: '100%' },
      { id: 'vol_weather', labelKey: 'options.weatherVolume', label: 'Weather', kind: 'slider', sampleValue: '80%' },
      { id: 'vol_hostile', labelKey: 'options.hostileVolume', label: 'Hostile Creatures', kind: 'slider', sampleValue: '100%' },
      { id: 'vol_players', labelKey: 'options.playersVolume', label: 'Players', kind: 'slider', sampleValue: '100%' },
    ],
  },
  {
    id: 'creator',
    group: 'general',
    titleEn: 'Creator',
    titleTh: 'ผู้สร้าง (Creator & Content Log)',
    sectionKey: 'creator_section',
    sourceFile: 'ui/settings_sections/general_section.json',
    options: [
      { id: 'cl_file', labelKey: 'options.content_log_file', label: 'Enable Content Log File', kind: 'toggle', sampleValue: 'ON' },
      { id: 'cl_gui', labelKey: 'options.content_log_gui', label: 'Enable Content Log GUI', kind: 'toggle', sampleValue: 'ON' },
      { id: 'copy_coord', labelKey: 'options.copyCoordinateUI', label: 'Enable Copy Coordinate UI', kind: 'toggle', sampleValue: 'ON' },
    ],
  },
  {
    id: 'global_resources',
    group: 'general',
    titleEn: 'Global Resources',
    titleTh: 'แพ็กทรัพยากร (Global Resources)',
    sectionKey: 'global_texture_pack_section',
    sourceFile: 'ui/settings_sections/general_section.json',
    options: [
      { id: 'active_packs', labelKey: 'resourcePack.active', label: 'Active Packs (My GrangGlamTud UI)', kind: 'button' },
      { id: 'my_packs', labelKey: 'resourcePack.available', label: 'My Packs', kind: 'button' },
    ],
  },
  {
    id: 'storage',
    group: 'general',
    titleEn: 'Storage',
    titleTh: 'พื้นที่เก็บข้อมูล (Storage)',
    sectionKey: 'storage_management_section',
    sourceFile: 'ui/settings_sections/general_section.json',
    options: [
      { id: 'st_worlds', labelKey: 'storageManager.worlds', label: 'Worlds', kind: 'button' },
      { id: 'st_rp', labelKey: 'storageManager.resource_packs', label: 'Resource Packs', kind: 'button' },
      { id: 'st_bp', labelKey: 'storageManager.behavior_packs', label: 'Behavior Packs', kind: 'button' },
      { id: 'st_cache', labelKey: 'storageManager.cached_data', label: 'Cached Data', kind: 'button' },
    ],
  },
  {
    id: 'language',
    group: 'general',
    titleEn: 'Language',
    titleTh: 'ภาษา (Language)',
    sectionKey: 'language_section',
    sourceFile: 'ui/settings_sections/general_section.json',
    options: [
      { id: 'lang_en', labelKey: 'en_US', label: 'English (US)', kind: 'button' },
      { id: 'lang_th', labelKey: 'th_TH', label: 'ไทย (Thailand)', kind: 'button' },
      { id: 'lang_ja', labelKey: 'ja_JP', label: '日本語 (Japan)', kind: 'button' },
    ],
  },
  {
    id: 'world_game',
    group: 'world',
    titleEn: 'Game (World Settings)',
    titleTh: 'ตั้งค่าโลก (Game)',
    sectionKey: 'game_section',
    sourceFile: 'ui/settings_sections/world_section.json',
    options: [
      { id: 'w_name', labelKey: 'createWorldScreen.worldName', label: 'World Name', kind: 'text', sampleValue: 'My World' },
      { id: 'w_mode', labelKey: 'createWorldScreen.gameMode.default', label: 'Default Game Mode', kind: 'dropdown', sampleValue: 'Survival' },
      { id: 'w_diff', labelKey: 'options.difficulty', label: 'Difficulty', kind: 'dropdown', sampleValue: 'Normal' },
      { id: 'w_coords', labelKey: 'createWorldScreen.showCoordinates', label: 'Show Coordinates', kind: 'toggle', sampleValue: 'ON' },
      { id: 'w_keepinv', labelKey: 'createWorldScreen.keepInventory', label: 'Keep Inventory', kind: 'toggle', sampleValue: 'OFF' },
      { id: 'w_cheats', labelKey: 'createWorldScreen.cheats', label: 'Activate Cheats', kind: 'toggle', sampleValue: 'OFF' },
    ],
  },
  {
    id: 'world_multiplayer',
    group: 'world',
    titleEn: 'Multiplayer',
    titleTh: 'ผู้เล่นหลายคน (Multiplayer)',
    sectionKey: 'multiplayer_section',
    sourceFile: 'ui/settings_sections/world_section.json',
    options: [
      { id: 'mp_on', labelKey: 'options.multiplayergame', label: 'Multiplayer Game', kind: 'toggle', sampleValue: 'ON' },
      { id: 'mp_lan', labelKey: 'options.servervisible', label: 'Visible to LAN Players', kind: 'toggle', sampleValue: 'ON' },
    ],
  },
];

function extractGameSettingsCatalog(uiFiles: Map<string, string>): GameSettingsCategory[] {
  if (uiFiles.size === 0) return FALLBACK_SETTINGS_CATALOG;

  const langMap = readVanillaLangMap();
  const parsedCache = new Map<string, Record<string, unknown>>();
  const categories: GameSettingsCategory[] = [];

  for (const spec of SETTINGS_SECTION_SPECS) {
    let parsed = parsedCache.get(spec.sourceFile);
    if (!parsed) {
      const raw = uiFiles.get(spec.sourceFile);
      if (raw) {
        try {
          parsed = JSON.parse(removeTrailingCommas(stripJsonComments(raw))) as Record<string, unknown>;
          parsedCache.set(spec.sourceFile, parsed);
        } catch {
          parsed = {};
        }
      } else {
        parsed = {};
      }
    }

    const options: GameSettingsOption[] = [];
    const seen = new Set<string>();
    for (const key of spec.sectionKeys) {
      // Exact key or key with @parent suffix
      for (const [objKey, objVal] of Object.entries(parsed)) {
        const base = objKey.split('@')[0];
        if (base === key) {
          collectOptionsFromNode(objVal, langMap, options, seen);
        }
      }
    }

    // If a section uses nested/dynamic controls in vanilla (like global_resources/storage/language), enrich from fallback
    const fallbackCat = FALLBACK_SETTINGS_CATALOG.find((c) => c.id === spec.id);
    const finalOptions =
      options.length > 0 ? options.slice(0, 48) : fallbackCat ? fallbackCat.options : [];

    if (finalOptions.length > 0) {
      categories.push({
        id: spec.id,
        group: spec.group,
        titleEn: spec.titleEn,
        titleTh: spec.titleTh,
        sectionKey: spec.sectionKeys[0],
        sourceFile: spec.sourceFile,
        options: finalOptions,
      });
    }
  }

  return categories.length > 0 ? categories : FALLBACK_SETTINGS_CATALOG;
}

function classifyVanillaUiCategory(relPath: string): VanillaUiFileSummary['category'] {
  const lower = relPath.toLowerCase();
  if (lower.includes('settings') || lower.includes('storage_management') || lower.includes('pack_settings')) {
    return 'settings';
  }
  if (lower.includes('store') || lower.includes('pdp') || lower.includes('coin_') || lower.includes('csb_') || lower.includes('marketplace') || lower.includes('persona') || lower.includes('skin_pack')) {
    return 'store';
  }
  if (lower.includes('inventory') || lower.includes('chest') || lower.includes('pocket_containers') || lower.includes('horse') || lower.includes('container')) {
    return 'container';
  }
  if (
    lower.includes('furnace') ||
    lower.includes('smoker') ||
    lower.includes('anvil') ||
    lower.includes('enchanting') ||
    lower.includes('brewing') ||
    lower.includes('beacon') ||
    lower.includes('loom') ||
    lower.includes('cartography') ||
    lower.includes('grindstone') ||
    lower.includes('smithing') ||
    lower.includes('stonecutter') ||
    lower.includes('trade') ||
    lower.includes('crafter')
  ) {
    return 'workstation';
  }
  if (
    lower.includes('hud') ||
    lower.includes('chat') ||
    lower.includes('scoreboard') ||
    lower.includes('emote') ||
    lower.includes('in_bed') ||
    lower.includes('mob_effect') ||
    lower.includes('debug_screen') ||
    lower.includes('toast') ||
    lower.includes('game_tip')
  ) {
    return 'gameplay';
  }
  if (
    lower.includes('start_screen') ||
    lower.includes('play_screen') ||
    lower.includes('pause_screen') ||
    lower.includes('death_screen') ||
    lower.includes('progress_screen') ||
    lower.includes('achievement') ||
    lower.includes('credits') ||
    lower.includes('startup') ||
    lower.includes('panorama')
  ) {
    return 'menu';
  }
  if (lower.includes('common') || lower.includes('template') || lower.includes('_ui_defs') || lower.includes('_global_variables')) {
    return 'common';
  }
  return 'dialog';
}

function buildLinkedScreenMap(): Map<string, GuiScreenId> {
  const map = new Map<string, GuiScreenId>();
  for (const meta of GUI_SCREEN_CATALOG) {
    if (!map.has(meta.bedrockFile)) {
      map.set(meta.bedrockFile, meta.id);
    }
  }
  return map;
}

export function getVanillaGameDataSnapshot(): VanillaGameDataSnapshot {
  if (cachedSnapshot) return cachedSnapshot;

  const gameDataDir = locateMinecraftGameDataDir();
  const uiFiles = getUiFilesCached();
  const linkedMap = buildLinkedScreenMap();
  const vanillaUiFiles: VanillaUiFileSummary[] = [];

  if (uiFiles.size > 0) {
    for (const [relPath, raw] of uiFiles.entries()) {
      if (relPath === 'ui/_ui_defs.json' || relPath === 'ui/_global_variables.json') continue;
      let namespace = path.basename(relPath, '.json');
      let rootControls: string[] = [];
      try {
        const parsed = JSON.parse(removeTrailingCommas(stripJsonComments(raw))) as Record<string, unknown>;
        if (typeof parsed.namespace === 'string' && parsed.namespace.trim()) {
          namespace = parsed.namespace.trim();
        }
        rootControls = Object.keys(parsed)
          .filter((k) => k !== 'namespace')
          .map((k) => k.split('@')[0]);
      } catch {
        // ignore parse errors
      }

      vanillaUiFiles.push({
        relPath,
        fileName: path.basename(relPath),
        namespace,
        category: classifyVanillaUiCategory(relPath),
        controlCount: rootControls.length,
        rootControls: rootControls.slice(0, 16),
        linkedScreenId: linkedMap.get(relPath),
      });
    }
    vanillaUiFiles.sort((a, b) => a.relPath.localeCompare(b.relPath));
  } else {
    // Fallback list built from GUI_SCREEN_CATALOG when game is not installed locally
    const seen = new Set<string>();
    for (const meta of GUI_SCREEN_CATALOG) {
      if (seen.has(meta.bedrockFile)) continue;
      seen.add(meta.bedrockFile);
      vanillaUiFiles.push({
        relPath: meta.bedrockFile,
        fileName: path.basename(meta.bedrockFile),
        namespace: meta.bedrockNamespace,
        category: classifyVanillaUiCategory(meta.bedrockFile),
        controlCount: meta.defaultWidgets.length,
        rootControls: meta.defaultWidgets.map((w) => w.id),
        linkedScreenId: meta.id,
      });
    }
  }

  cachedSnapshot = {
    loadedFromGame: uiFiles.size > 0,
    gameDataDir,
    settingsCatalog: extractGameSettingsCatalog(uiFiles),
    vanillaUiFiles,
    titleLogoDataUrl: readVanillaTitleLogoDataUrl(),
  };

  return cachedSnapshot;
}

export function readVanillaUiFileContent(relPath: string): { relPath: string; content: string } | null {
  const norm = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const uiFiles = getUiFilesCached();
  const raw = uiFiles.get(norm);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(removeTrailingCommas(stripJsonComments(raw)));
    return { relPath: norm, content: JSON.stringify(parsed, null, 2) };
  } catch {
    return { relPath: norm, content: raw };
  }
}
