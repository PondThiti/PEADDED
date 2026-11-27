import fs from 'node:fs';
import path from 'node:path';
import { stripJsonComments, removeTrailingCommas } from '../shared/jsonUtils';
import type { VanillaMusicTrackOption } from '../shared/types';

const BRARCHIVE_MAGIC = Buffer.from([0x7d, 0x27, 0x25, 0xb1, 0xa0, 0x52, 0x70, 0x26]);

export interface BrArchiveIndexEntry {
  name: string;
  offset: number;
  size: number;
}

export interface VanillaUiRegistry {
  loadedFromGame: boolean;
  gameDataDir: string | null;
  /** namespace -> Set of control base names (without @parent suffix) */
  controlsByNamespace: Map<string, Set<string>>;
  /** ui relative filename (e.g. "ui/hud_screen.json") -> namespace */
  fileToNamespace: Map<string, string>;
  /** Set of known vanilla texture paths (without extension), e.g. "textures/ui/title" */
  vanillaTextures: Set<string>;
}

let cachedGameDataDir: string | null | undefined;
let cachedVanillaRegistry: VanillaUiRegistry | null = null;
let cachedDiscTextures: Record<string, string> | null = null;
let cachedTitleLogoDataUrl: string | null | undefined;
let cachedVanillaSoundMap: Map<string, string[]> | null = null;

export function locateMinecraftGameDataDir(): string | null {
  if (cachedGameDataDir !== undefined) return cachedGameDataDir;

  const candidates: string[] = [
    'C:\\XboxGames\\Minecraft for Windows\\Content\\data',
    'D:\\XboxGames\\Minecraft for Windows\\Content\\data',
    'E:\\XboxGames\\Minecraft for Windows\\Content\\data',
    'C:\\XboxGames\\Minecraft Preview for Windows\\Content\\data',
    'C:\\Program Files\\WindowsApps',
  ];

  for (const cand of candidates) {
    try {
      if (cand.endsWith('WindowsApps')) {
        if (!fs.existsSync(cand)) continue;
        const entries = fs.readdirSync(cand, { withFileTypes: true });
        for (const ent of entries) {
          if (!ent.isDirectory()) continue;
          if (!/^Microsoft\.MinecraftUWP_/i.test(ent.name) && !/^Microsoft\.MinecraftWindowsBeta_/i.test(ent.name)) {
            continue;
          }
          const dataDir = path.join(cand, ent.name, 'data');
          if (fs.existsSync(path.join(dataDir, 'resource_packs', 'vanilla'))) {
            cachedGameDataDir = dataDir;
            return cachedGameDataDir;
          }
        }
        continue;
      }

      if (fs.existsSync(path.join(cand, 'resource_packs', 'vanilla'))) {
        cachedGameDataDir = cand;
        return cachedGameDataDir;
      }
    } catch {
      // Ignore permission errors on WindowsApps or missing drives
    }
  }

  cachedGameDataDir = null;
  return null;
}

export function readBrArchiveEntries(archivePath: string): Map<string, Buffer> {
  const result = new Map<string, Buffer>();
  try {
    if (!fs.existsSync(archivePath)) return result;
    const buf = fs.readFileSync(archivePath);
    if (buf.length < 16) return result;
    if (!buf.subarray(0, 8).equals(BRARCHIVE_MAGIC)) return result;

    const count = buf.readUInt32LE(8);
    const dataStart = 16 + count * 256;
    if (count === 0 || dataStart > buf.length) return result;

    for (let i = 0; i < count; i++) {
      const base = 16 + i * 256;
      const nameLen = buf[base];
      if (nameLen === 0 || nameLen > 247) continue;
      const name = buf.subarray(base + 1, base + 1 + nameLen).toString('utf8');
      const relOffset = buf.readUInt32LE(base + 248);
      const size = buf.readUInt32LE(base + 252);
      const absStart = dataStart + relOffset;
      if (absStart + size <= buf.length) {
        result.set(name, buf.subarray(absStart, absStart + size));
      }
    }
  } catch {
    // Ignore unreadable archive
  }
  return result;
}

export function readVanillaUiFiles(): Map<string, string> {
  const files = new Map<string, string>();
  const dataDir = locateMinecraftGameDataDir();
  if (!dataDir) return files;

  const vanillaDir = path.join(dataDir, 'resource_packs', 'vanilla');

  // 1. Read loose ui/*.json if present (older Bedrock versions)
  const looseUiDir = path.join(vanillaDir, 'ui');
  if (fs.existsSync(looseUiDir)) {
    const walk = (dir: string, prefix: string) => {
      try {
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, ent.name);
          const rel = prefix ? `${prefix}/${ent.name}` : ent.name;
          if (ent.isDirectory()) walk(full, rel);
          else if (ent.isFile() && ent.name.endsWith('.json')) {
            files.set(`ui/${rel}`, fs.readFileSync(full, 'utf8'));
          }
        }
      } catch {
        // ignore
      }
    };
    walk(looseUiDir, '');
  }

  // 2. Read __brarchive/ui.brarchive and subdirectories (Bedrock 1.21.110+ / 1.26+)
  const brRoot = path.join(vanillaDir, '__brarchive');
  const mainUiArchive = path.join(brRoot, 'ui.brarchive');
  for (const [name, buf] of readBrArchiveEntries(mainUiArchive)) {
    if (name.endsWith('.json')) {
      files.set(`ui/${name}`, buf.toString('utf8'));
    }
  }

  const subUiDir = path.join(brRoot, 'ui');
  if (fs.existsSync(subUiDir)) {
    try {
      for (const ent of fs.readdirSync(subUiDir, { withFileTypes: true })) {
        if (!ent.isFile() || !ent.name.endsWith('.brarchive')) continue;
        const folderName = ent.name.replace(/\.brarchive$/i, '');
        const archivePath = path.join(subUiDir, ent.name);
        for (const [name, buf] of readBrArchiveEntries(archivePath)) {
          if (name.endsWith('.json')) {
            files.set(`ui/${folderName}/${name}`, buf.toString('utf8'));
          }
        }
      }
    } catch {
      // ignore
    }
  }

  // Also check vanilla_base ui.brarchive (startup_screen.json)
  const baseUiArchive = path.join(dataDir, 'resource_packs', 'vanilla_base', '__brarchive', 'ui.brarchive');
  for (const [name, buf] of readBrArchiveEntries(baseUiArchive)) {
    if (name.endsWith('.json') && !files.has(`ui/${name}`)) {
      files.set(`ui/${name}`, buf.toString('utf8'));
    }
  }

  return files;
}

export function readVanillaLangMap(): Record<string, string> {
  const map: Record<string, string> = {};
  const dataDir = locateMinecraftGameDataDir();
  if (!dataDir) return map;

  const langCandidates = [
    path.join(dataDir, 'resource_packs', 'vanilla', 'texts', 'en_US.lang'),
    path.join(dataDir, 'resource_packs', 'vanilla_base', 'texts', 'en_US.lang'),
  ];

  for (const p of langCandidates) {
    try {
      if (!fs.existsSync(p)) continue;
      const raw = fs.readFileSync(p, 'utf8');
      for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq <= 0) continue;
        const key = trimmed.slice(0, eq).trim();
        const val = trimmed.slice(eq + 1).replace(/\t#.*$/, '').trim();
        if (key && val && !(key in map)) {
          map[key] = val;
        }
      }
    } catch {
      // ignore
    }
  }

  return map;
}

const DISC_TEXTURE_TO_SOUND_ID: Record<string, string> = {
  'record_13.png': 'record.13',
  'record_cat.png': 'record.cat',
  'record_blocks.png': 'record.blocks',
  'record_chirp.png': 'record.chirp',
  'record_far.png': 'record.far',
  'record_mall.png': 'record.mall',
  'record_mellohi.png': 'record.mellohi',
  'record_stal.png': 'record.stal',
  'record_strad.png': 'record.strad',
  'record_ward.png': 'record.ward',
  'record_11.png': 'record.11',
  'record_wait.png': 'record.wait',
  'record_pigstep.png': 'record.pigstep',
  'record_otherside.png': 'record.otherside',
  'record_5.png': 'record.5',
  'music_disc_relic.png': 'record.relic',
  'music_disc_creator.png': 'record.creator',
  'music_disc_creator_music_box.png': 'record.creator_music_box',
  'music_disc_precipice.png': 'record.precipice',
  'music_disc_tears.png': 'record.tears',
  'music_disc_lava_chicken.png': 'record.lava_chicken',
};

export function readVanillaDiscTextures(): Record<string, string> {
  if (cachedDiscTextures) return cachedDiscTextures;
  const out: Record<string, string> = {};
  const dataDir = locateMinecraftGameDataDir();
  if (!dataDir) {
    cachedDiscTextures = out;
    return out;
  }

  const rpRoot = path.join(dataDir, 'resource_packs');
  try {
    const dirs = fs
      .readdirSync(rpRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name.startsWith('vanilla'))
      .map((d) => d.name)
      .sort();

    for (const dirName of dirs) {
      // Check loose textures/items first
      const looseDir = path.join(rpRoot, dirName, 'textures', 'items');
      if (fs.existsSync(looseDir)) {
        for (const [pngName, soundId] of Object.entries(DISC_TEXTURE_TO_SOUND_ID)) {
          const full = path.join(looseDir, pngName);
          if (fs.existsSync(full)) {
            out[soundId] = `data:image/png;base64,${fs.readFileSync(full).toString('base64')}`;
          }
        }
      }

      // Check __brarchive/textures/items.brarchive
      const archivePath = path.join(rpRoot, dirName, '__brarchive', 'textures', 'items.brarchive');
      if (fs.existsSync(archivePath)) {
        const entries = readBrArchiveEntries(archivePath);
        for (const [pngName, soundId] of Object.entries(DISC_TEXTURE_TO_SOUND_ID)) {
          const buf = entries.get(pngName);
          if (buf && buf.length > 0) {
            out[soundId] = `data:image/png;base64,${buf.toString('base64')}`;
          }
        }
      }
    }
  } catch {
    // ignore
  }

  cachedDiscTextures = out;
  return out;
}

export function readVanillaTitleLogoDataUrl(): string | undefined {
  if (cachedTitleLogoDataUrl !== undefined) return cachedTitleLogoDataUrl || undefined;
  const dataDir = locateMinecraftGameDataDir();
  if (!dataDir) {
    cachedTitleLogoDataUrl = null;
    return undefined;
  }

  try {
    const looseTitle = path.join(dataDir, 'resource_packs', 'vanilla', 'textures', 'ui', 'title.png');
    if (fs.existsSync(looseTitle)) {
      cachedTitleLogoDataUrl = `data:image/png;base64,${fs.readFileSync(looseTitle).toString('base64')}`;
      return cachedTitleLogoDataUrl;
    }

    const uiTexArchive = path.join(
      dataDir,
      'resource_packs',
      'vanilla',
      '__brarchive',
      'textures',
      'ui.brarchive',
    );
    const entries = readBrArchiveEntries(uiTexArchive);
    const buf = entries.get('title.png');
    if (buf && buf.length > 0) {
      cachedTitleLogoDataUrl = `data:image/png;base64,${buf.toString('base64')}`;
      return cachedTitleLogoDataUrl;
    }
  } catch {
    // ignore
  }

  cachedTitleLogoDataUrl = null;
  return undefined;
}

function addFallbackVanillaControls(
  controlsByNamespace: Map<string, Set<string>>,
  fileToNamespace: Map<string, string>,
): void {
  const fallback: Array<{ file: string; ns: string; controls: string[] }> = [
    {
      file: 'ui/start_screen.json',
      ns: 'start',
      controls: ['start_screen', 'start_screen_content', 'main_buttons_panel', 'version', 'title_panel'],
    },
    {
      file: 'ui/play_screen.json',
      ns: 'play',
      controls: ['play_screen', 'play_screen_content', 'worlds_stack_panel', 'friends_stack_panel', 'servers_stack_panel'],
    },
    {
      file: 'ui/settings_screen.json',
      ns: 'settings',
      controls: ['settings_screen_base', 'settings_screen_base_fullscreen', 'selector_stack_panel', 'section_content_panels', 'section_header_panels', 'section_footer_panels'],
    },
    {
      file: 'ui/hud_screen.json',
      ns: 'hud',
      controls: [
        'hud_screen',
        'root_panel',
        'hud_player_renderer',
        'player_position',
        'chat_panel',
        'item_name_text_root',
        'centered_gui_elements_at_bottom_middle',
        'centered_gui_elements_at_bottom_middle_touch',
        'hotbar_panel',
        'hotbar_panel_pocket',
        'exp_progress_bar_and_hotbar',
        'boss_health_panel',
      ],
    },
    {
      file: 'ui/pause_screen.json',
      ns: 'pause',
      controls: ['pause_screen', 'pause_screen_content', 'pause_menu', 'players_grid', 'skin_viewer_panel'],
    },
    {
      file: 'ui/death_screen.json',
      ns: 'death',
      controls: ['death_screen', 'death_screen_content', 'you_died_panel', 'death_reason_panel', 'labels_panel', 'buttons_panel', 'background_gradient'],
    },
    {
      file: 'ui/progress_screen.json',
      ns: 'progress',
      controls: [
        'progress_screen',
        'modal_progress_screen',
        'world_loading_progress_screen',
        'overworld_loading_progress_screen',
        'nether_loading_progress_screen',
        'theend_loading_progress_screen',
        'world_saving_progress_screen',
        'world_convert_modal_progress_screen',
        'world_convert_modal_progress_screen_content',
        'world_save_modal_progress_screen_content',
        'realms_loading_world_modal_progress_screen_content',
        'world_modal_progress_panel',
        'progress_screen_content',
        'title_panel',
        'progress_title_text',
        'progress_bar_text',
        'progress_bar',
        'progress_loading_bars',
        'progress_loading_spinner',
      ],
    },
    {
      file: 'ui/inventory_screen.json',
      ns: 'crafting',
      controls: ['inventory_screen', 'inventory_screen_base', 'crafting_screen', 'recipe_book', 'player_inventory', 'crafting_panel_2x2', 'work_bench_panel_3x3', 'toolbar_panel', 'recipe_inventory_screen_content'],
    },
    {
      file: 'ui/inventory_screen_pocket.json',
      ns: 'crafting_pocket',
      controls: ['inventory_screen_pocket', 'inventory_screen_pocket_base', 'crafting_screen_pocket', 'left_panel', 'right_panel', 'both_panels', 'hotbar_panel', 'hotbar_and_panels', 'survival_panel_pocket', 'pocket_armor_tab_content', 'left_tab_navigation_panel_pocket', 'right_tab_navigation_panel_pocket'],
    },
    {
      file: 'ui/chest_screen.json',
      ns: 'chest',
      controls: ['small_chest_screen', 'large_chest_screen', 'ender_chest_screen', 'shulker_box_screen', 'barrel_screen', 'small_chest_panel', 'large_chest_panel', 'chest_label', 'small_chest_panel_top_half', 'large_chest_panel_top_half'],
    },
    {
      file: 'ui/pocket_containers.json',
      ns: 'pocket_containers',
      controls: ['panel', 'small_chest_panel', 'large_chest_panel', 'ender_chest_panel', 'shulker_box_panel', 'barrel_panel', 'header_panel', 'header_area', 'inventory_panel', 'pocket_inventory_panel', 'background_panel', 'dark_bg'],
    },
    {
      file: 'ui/chat_screen.json',
      ns: 'chat',
      controls: ['chat_screen', 'chat_screen_content', 'chat_background', 'chat_bottom_panel', 'messages_scrolling_panel', 'text_edit_box', 'chat_header'],
    },
    {
      file: 'ui/ui_common.json',
      ns: 'common',
      controls: [
        'base_screen',
        'button',
        'screen_background',
        'dirt_background',
        'common_panel',
        'scrolling_panel',
        'root_panel',
        'inventory_screen_common',
        'screen_exit_animation_push_fade',
        'screen_exit_animation_pop_fade',
        'screen_entrance_animation_push_fade',
        'screen_entrance_animation_pop_fade',
      ],
    },
    {
      file: 'ui/ui_template_buttons.json',
      ns: 'common_buttons',
      controls: ['light_text_button', 'dark_text_button', 'light_content_button', 'dark_content_button', 'light_glyph_button'],
    },
  ];

  for (const item of fallback) {
    fileToNamespace.set(item.file, item.ns);
    let set = controlsByNamespace.get(item.ns);
    if (!set) {
      set = new Set<string>();
      controlsByNamespace.set(item.ns, set);
    }
    for (const c of item.controls) set.add(c);
  }
}

export function getVanillaUiRegistry(): VanillaUiRegistry {
  if (cachedVanillaRegistry) return cachedVanillaRegistry;

  const controlsByNamespace = new Map<string, Set<string>>();
  const fileToNamespace = new Map<string, string>();
  const vanillaTextures = new Set<string>();
  const dataDir = locateMinecraftGameDataDir();
  const uiFiles = readVanillaUiFiles();
  let loadedFromGame = false;

  if (uiFiles.size > 0) {
    loadedFromGame = true;
    for (const [relPath, raw] of uiFiles.entries()) {
      if (relPath === 'ui/_ui_defs.json' || relPath === 'ui/_global_variables.json') continue;
      try {
        const parsed = JSON.parse(removeTrailingCommas(stripJsonComments(raw))) as Record<string, unknown>;
        const ns = typeof parsed.namespace === 'string' ? parsed.namespace.trim() : '';
        if (!ns) continue;
        fileToNamespace.set(relPath, ns);
        let set = controlsByNamespace.get(ns);
        if (!set) {
          set = new Set<string>();
          controlsByNamespace.set(ns, set);
        }
        for (const key of Object.keys(parsed)) {
          if (key === 'namespace') continue;
          const baseName = key.split('@')[0].trim();
          if (baseName) set.add(baseName);
        }
      } catch {
        // ignore unparseable vanilla file
      }
    }

    // Index vanilla UI textures
    if (dataDir) {
      const uiTexArchive = path.join(
        dataDir,
        'resource_packs',
        'vanilla',
        '__brarchive',
        'textures',
        'ui.brarchive',
      );
      for (const name of readBrArchiveEntries(uiTexArchive).keys()) {
        if (/\.(png|jpg|jpeg|tga)$/i.test(name)) {
          vanillaTextures.add(`textures/ui/${name.replace(/\.[^.]+$/, '')}`);
        }
      }
      const guiNewArchive = path.join(
        dataDir,
        'resource_packs',
        'vanilla',
        '__brarchive',
        'textures',
        'gui',
        'newgui.brarchive',
      );
      for (const name of readBrArchiveEntries(guiNewArchive).keys()) {
        if (/\.(png|jpg|jpeg|tga)$/i.test(name)) {
          vanillaTextures.add(`textures/gui/newgui/${name.replace(/\.[^.]+$/, '')}`);
        }
      }
    }
  } else {
    addFallbackVanillaControls(controlsByNamespace, fileToNamespace);
  }

  cachedVanillaRegistry = {
    loadedFromGame,
    gameDataDir: dataDir,
    controlsByNamespace,
    fileToNamespace,
    vanillaTextures,
  };
  return cachedVanillaRegistry;
}

function getVanillaSoundDefinitionsMap(): Map<string, string[]> {
  if (cachedVanillaSoundMap) return cachedVanillaSoundMap;
  const map = new Map<string, string[]>();
  const dataDir = locateMinecraftGameDataDir();
  if (!dataDir) {
    cachedVanillaSoundMap = map;
    return map;
  }

  const rpRoot = path.join(dataDir, 'resource_packs');
  try {
    const dirs = fs
      .readdirSync(rpRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name.startsWith('vanilla'))
      .map((d) => d.name)
      .sort();

    for (const dirName of dirs) {
      let rawJson: string | null = null;
      const loosePath = path.join(rpRoot, dirName, 'sounds', 'sound_definitions.json');
      if (fs.existsSync(loosePath)) {
        try {
          rawJson = fs.readFileSync(loosePath, 'utf8');
        } catch {
          rawJson = null;
        }
      }
      if (!rawJson) {
        const brPath = path.join(rpRoot, dirName, '__brarchive', 'sounds.brarchive');
        const entries = readBrArchiveEntries(brPath);
        const buf = entries.get('sound_definitions.json');
        if (buf) rawJson = buf.toString('utf8');
      }
      if (!rawJson) continue;

      try {
        const parsed = JSON.parse(removeTrailingCommas(stripJsonComments(rawJson))) as Record<
          string,
          unknown
        >;
        const defs = (
          parsed.sound_definitions && typeof parsed.sound_definitions === 'object'
            ? parsed.sound_definitions
            : parsed
        ) as Record<string, { sounds?: Array<string | { name?: string }> }>;

        for (const [soundId, def] of Object.entries(defs)) {
          if (!def || !Array.isArray(def.sounds)) continue;
          const names: string[] = [];
          for (const item of def.sounds) {
            const raw = typeof item === 'string' ? item : item?.name;
            if (typeof raw === 'string' && raw.trim()) {
              names.push(raw.trim().replace(/\\/g, '/').replace(/\.ogg$/i, ''));
            }
          }
          if (names.length > 0) {
            map.set(soundId, Array.from(new Set(names)));
          }
        }
      } catch {
        // ignore unparseable sound_definitions
      }
    }
  } catch {
    // ignore
  }

  cachedVanillaSoundMap = map;
  return map;
}

function resolveVanillaOggFilePath(soundPathNoExt: string): string | null {
  const dataDir = locateMinecraftGameDataDir();
  if (!dataDir) return null;
  const clean = soundPathNoExt
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/\.ogg$/i, '');
  if (!clean || clean.includes('..') || clean.includes('\0')) return null;

  const rpRoot = path.join(dataDir, 'resource_packs');
  const candidates = [
    path.join(rpRoot, 'vanilla_music', `${clean}.ogg`),
    path.join(rpRoot, 'vanilla', `${clean}.ogg`),
  ];
  for (const cand of candidates) {
    if (fs.existsSync(cand)) return cand;
  }

  try {
    const dirs = fs
      .readdirSync(rpRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name.startsWith('vanilla_'))
      .map((d) => d.name)
      .sort()
      .reverse();
    for (const dirName of dirs) {
      const cand = path.join(rpRoot, dirName, `${clean}.ogg`);
      if (fs.existsSync(cand)) return cand;
    }
  } catch {
    // ignore
  }

  return null;
}

function prettifyTrackBaseName(soundPath: string): string {
  const base = path.basename(soundPath).replace(/\.ogg$/i, '').replace(/_master$/i, '');
  return base
    .split(/[_-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function readVanillaMusicTracksForSoundId(soundId: string): VanillaMusicTrackOption[] {
  const map = getVanillaSoundDefinitionsMap();
  const paths = map.get(soundId) || [];
  const results: VanillaMusicTrackOption[] = [];
  for (const p of paths) {
    const resolved = resolveVanillaOggFilePath(p);
    if (!resolved) continue;
    const fileName = `${path.basename(p)}.ogg`;
    results.push({
      soundPath: p,
      fileName,
      label: prettifyTrackBaseName(p),
    });
  }
  return results;
}

export function readVanillaMusicAudio(soundPath: string): Uint8Array | null {
  const resolved = resolveVanillaOggFilePath(soundPath);
  if (!resolved) return null;
  try {
    return new Uint8Array(fs.readFileSync(resolved));
  } catch {
    return null;
  }
}
