import type {
  AppLanguage,
  AvatarFrameStyle,
  AvatarNamePosition,
  GuiTextAlign,
  GuiTextDirection,
} from './types';
import type { BilingualText } from './i18n';
import { pickText } from './i18n';

export type GuiScreenCategory = 'core' | 'gameplay' | 'containers' | 'workstations' | 'dialogs';

export type GuiScreenId =
  | 'start_screen'
  | 'play_screen'
  | 'settings_screen'
  | 'hud_screen'
  | 'pause_screen'
  | 'inventory_screen'
  | 'inventory_screen_pocket'
  | 'chest_screen'
  | 'chest_screen_pocket'
  | 'chat_screen'
  | 'death_screen'
  | 'progress_screen'
  | 'crafting_table_screen'
  | 'furnace_screen'
  | 'anvil_screen'
  | 'enchanting_screen'
  | 'brewing_stand_screen'
  | 'beacon_screen'
  | 'trade_screen'
  | 'smithing_screen'
  | 'loom_screen'
  | 'stonecutter_screen'
  | 'cartography_screen'
  | 'grindstone_screen'
  | 'horse_screen'
  | 'scoreboard_screen'
  | 'emote_wheel_screen'
  | 'in_bed_screen'
  | 'achievement_screen'
  | 'profile_screen'
  | 'store_screen'
  | 'command_block_screen'
  | 'book_screen'
  | 'sign_screen'
  | 'disconnect_screen'
  | 'server_form_screen';

export type GuiWidgetKind =
  | 'title'
  | 'logo'
  | 'button_group'
  | 'panel'
  | 'settings_list'
  | 'badge'
  | 'hotbar'
  | 'coords'
  | 'avatar'
  | 'grid'
  | 'chat_box'
  | 'input_bar'
  | 'progress_bar';

export type GuiButtonActionId =
  | 'play_screen'
  | 'settings_screen'
  | 'store_screen'
  | 'dressing_room'
  | 'achievements_screen'
  | 'create_world'
  | 'friends_tab'
  | 'servers_tab'
  | 'resume_game'
  | 'save_and_quit'
  | 'respawn'
  | 'main_menu'
  | 'back'
  | 'invite_players'
  | 'how_to_play'
  | 'exit_game'
  | 'none';

export type GuiButtonIconId =
  | 'play'
  | 'settings'
  | 'store'
  | 'skin'
  | 'achievements'
  | 'create'
  | 'friends'
  | 'servers'
  | 'resume'
  | 'quit'
  | 'respawn'
  | 'menu'
  | 'back'
  | 'invite'
  | 'help'
  | 'exit'
  | 'none';

export const GUI_SCREEN_CATEGORIES: Array<{ id: GuiScreenCategory | 'all'; label: BilingualText }> = [
  { id: 'all', label: { th: 'ทั้งหมด', en: 'All' } },
  { id: 'core', label: { th: 'เมนูหลัก', en: 'Main Menus' } },
  { id: 'containers', label: { th: 'กระเป๋า & กล่อง', en: 'Inventory & Chest' } },
  { id: 'gameplay', label: { th: 'HUD & แชท', en: 'HUD & Gameplay' } },
  { id: 'workstations', label: { th: 'โต๊ะคราฟต์ & เตา', en: 'Workstations' } },
  { id: 'dialogs', label: { th: 'หน้าต่างอื่นๆ', en: 'Other Screens' } },
];

interface GuiButtonActionMeta {
  id: GuiButtonActionId;
  bedrockButtonName: string;
  icon: GuiButtonIconId;
  previewScreen?: GuiScreenId;
  label: BilingualText;
  shortTarget: BilingualText;
}

export const GUI_BUTTON_ACTIONS: GuiButtonActionMeta[] = [
  {
    id: 'play_screen',
    bedrockButtonName: '$play_button_target',
    icon: 'play',
    previewScreen: 'play_screen',
    label: { th: 'หน้าเลือกโลก (Play)', en: 'Play / Worlds Screen' },
    shortTarget: { th: 'เลือกโลก', en: 'Play' },
  },
  {
    id: 'settings_screen',
    bedrockButtonName: 'button.menu_settings',
    icon: 'settings',
    previewScreen: 'settings_screen',
    label: { th: 'หน้าตั้งค่า (Settings)', en: 'Settings Screen' },
    shortTarget: { th: 'ตั้งค่า', en: 'Settings' },
  },
  {
    id: 'store_screen',
    bedrockButtonName: 'button.menu_store',
    icon: 'store',
    previewScreen: 'store_screen',
    label: { th: 'ร้านค้า (Marketplace)', en: 'Marketplace Store' },
    shortTarget: { th: 'ร้านค้า', en: 'Store' },
  },
  {
    id: 'dressing_room',
    bedrockButtonName: 'button.to_profile_screen',
    icon: 'skin',
    previewScreen: 'profile_screen',
    label: { th: 'ห้องแต่งตัว / สกิน (Dressing Room)', en: 'Dressing Room / Skins' },
    shortTarget: { th: 'แต่งตัว', en: 'Skins' },
  },
  {
    id: 'achievements_screen',
    bedrockButtonName: 'button.menu_achievements',
    icon: 'achievements',
    previewScreen: 'achievement_screen',
    label: { th: 'ความสำเร็จ (Achievements)', en: 'Achievements' },
    shortTarget: { th: 'ความสำเร็จ', en: 'Achievements' },
  },
  {
    id: 'create_world',
    bedrockButtonName: 'button.menu_local_world_create',
    icon: 'create',
    previewScreen: 'progress_screen',
    label: { th: 'สร้างโลกใหม่ (Create New World)', en: 'Create New World' },
    shortTarget: { th: 'สร้างโลก', en: 'New World' },
  },
  {
    id: 'friends_tab',
    bedrockButtonName: 'button.menu_friends',
    icon: 'friends',
    previewScreen: 'play_screen',
    label: { th: 'แท็บเพื่อน (Friends)', en: 'Friends Tab' },
    shortTarget: { th: 'เพื่อน', en: 'Friends' },
  },
  {
    id: 'servers_tab',
    bedrockButtonName: 'button.menu_servers',
    icon: 'servers',
    previewScreen: 'play_screen',
    label: { th: 'แท็บเซิร์ฟเวอร์ (Servers)', en: 'Servers Tab' },
    shortTarget: { th: 'เซิร์ฟเวอร์', en: 'Servers' },
  },
  {
    id: 'resume_game',
    bedrockButtonName: 'button.menu_continue',
    icon: 'resume',
    previewScreen: 'hud_screen',
    label: { th: 'กลับเข้าเกม (Resume Game)', en: 'Resume Game' },
    shortTarget: { th: 'เข้าเกม', en: 'Resume' },
  },
  {
    id: 'save_and_quit',
    bedrockButtonName: 'button.menu_quit',
    icon: 'quit',
    previewScreen: 'start_screen',
    label: { th: 'บันทึกและออก (Save & Quit)', en: 'Save & Quit' },
    shortTarget: { th: 'ออกโลก', en: 'Quit World' },
  },
  {
    id: 'respawn',
    bedrockButtonName: 'button.respawn_button',
    icon: 'respawn',
    previewScreen: 'hud_screen',
    label: { th: 'เกิดใหม่ (Respawn)', en: 'Respawn' },
    shortTarget: { th: 'เกิดใหม่', en: 'Respawn' },
  },
  {
    id: 'main_menu',
    bedrockButtonName: 'button.main_menu_button',
    icon: 'menu',
    previewScreen: 'start_screen',
    label: { th: 'กลับหน้าเมนูหลัก (Main Menu)', en: 'Main Menu' },
    shortTarget: { th: 'เมนูหลัก', en: 'Main Menu' },
  },
  {
    id: 'back',
    bedrockButtonName: 'button.menu_exit',
    icon: 'back',
    previewScreen: 'start_screen',
    label: { th: 'ย้อนกลับหน้าเดิม (Back)', en: 'Back to Previous Screen' },
    shortTarget: { th: 'ย้อนกลับ', en: 'Back' },
  },
  {
    id: 'invite_players',
    bedrockButtonName: 'button.menu_invite_players',
    icon: 'invite',
    label: { th: 'เชิญเพื่อนเข้าโลก (Invite)', en: 'Invite to Game' },
    shortTarget: { th: 'เชิญเพื่อน', en: 'Invite' },
  },
  {
    id: 'how_to_play',
    bedrockButtonName: 'button.menu_how_to_play',
    icon: 'help',
    label: { th: 'วิธีเล่น (How to Play)', en: 'How to Play' },
    shortTarget: { th: 'วิธีเล่น', en: 'Help' },
  },
  {
    id: 'exit_game',
    bedrockButtonName: 'button.menu_exit',
    icon: 'exit',
    label: { th: 'ออกจากเกม (Exit Game)', en: 'Exit Game' },
    shortTarget: { th: 'ออกเกม', en: 'Exit' },
  },
  {
    id: 'none',
    bedrockButtonName: '',
    icon: 'none',
    label: { th: 'แสดงข้อความอย่างเดียว (ไม่เปลี่ยนหน้า)', en: 'Display Only (No Action)' },
    shortTarget: { th: 'ไม่ลิงก์', en: 'Static' },
  },
];

export function getButtonActionMeta(actionId: GuiButtonActionId): GuiButtonActionMeta {
  return GUI_BUTTON_ACTIONS.find((a) => a.id === actionId) || GUI_BUTTON_ACTIONS[GUI_BUTTON_ACTIONS.length - 1];
}

export function resolveBedrockButtonName(actionId: GuiButtonActionId, screenId: GuiScreenId): string {
  if (actionId === 'play_screen') {
    return screenId === 'start_screen' ? '$play_button_target' : 'button.menu_play';
  }
  if (actionId === 'dressing_room') {
    return screenId === 'pause_screen' ? 'button.to_profile_or_skins_screen' : 'button.to_profile_screen';
  }
  return getButtonActionMeta(actionId).bedrockButtonName;
}

export interface GuiButtonItem {
  id: string;
  label: string;
  action: GuiButtonActionId;
}

export interface GuiWidgetLayout {
  id: string;
  label: string;
  kind: GuiWidgetKind;
  x: number;
  y: number;
  w: number;
  h: number;
  opacity: number;
  visible: boolean;
  text?: string;
  subtitle?: string;
  color?: string;
  textAlign?: GuiTextAlign;
  textDirection?: GuiTextDirection;
  fontType?: string;
  buttons?: GuiButtonItem[];
  // Grid customization (Mount Storage Grid, Inventory, Chest, Workstations)
  gridCols?: number;
  gridRows?: number;
  gridCustomStyle?: boolean;
  gridSlotSize?: number;
  gridSlotGap?: number;
  // Character & Profile (avatar) customization
  avatarShowFrame?: boolean;
  avatarFrameStyle?: AvatarFrameStyle;
  avatarNamePosition?: AvatarNamePosition;
  avatarUseLiveName?: boolean;
}

export interface GuiScreenLayout {
  enabled: boolean;
  useAnimeBg: boolean;
  bgAlpha: number;
  widgets: Record<string, GuiWidgetLayout>;
}

interface GuiWidgetDefaultDef extends GuiWidgetLayout {
  labelI18n: BilingualText;
  sampleTextI18n?: BilingualText;
  sampleSubtitleI18n?: BilingualText;
  defaultButtonsI18n?: Array<{
    id: string;
    label: BilingualText;
    action: GuiButtonActionId;
  }>;
}

export interface GuiScreenMeta {
  id: GuiScreenId;
  category: GuiScreenCategory;
  uiProfile?: 'classic' | 'pocket';
  pairedScreenId?: GuiScreenId;
  label: BilingualText;
  shortLabel: BilingualText;
  description: BilingualText;
  bedrockFile: string;
  nomedesuFile: string;
  bedrockNamespace: string;
  nomedesuNamespace: string;
  isInGameOverlay: boolean;
  defaultEnabled: boolean;
  defaultUseAnimeBg: boolean;
  defaultBgAlpha: number;
  defaultWidgets: GuiWidgetDefaultDef[];
}

export const GUI_SCREEN_CATALOG: GuiScreenMeta[] = [
  // ===================== CORE MENUS =====================
  {
    id: 'start_screen',
    category: 'core',
    label: { th: 'หน้าแรก', en: 'Start Screen' },
    shortLabel: { th: 'หน้าแรก', en: 'Start' },
    description: {
      th: 'หน้าเมนูหลักตอนเปิดเกม พร้อมโลโก้ ปุ่มเข้าเล่น ตั้งค่า และการ์ดโปรไฟล์',
      en: 'Main title screen with logo, navigation buttons, and player profile card',
    },
    bedrockFile: 'ui/start_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_start_scr.json',
    bedrockNamespace: 'start',
    nomedesuNamespace: 'nomedesu_start',
    isInGameOverlay: false,
    defaultEnabled: true,
    defaultUseAnimeBg: true,
    defaultBgAlpha: 0.45,
    defaultWidgets: [
      {
        id: 'title_logo',
        label: 'ชื่อแพ็ก / โลโก้',
        labelI18n: { th: 'ชื่อแพ็ก / โลโก้', en: 'Pack Title / Logo' },
        kind: 'title',
        x: 5,
        y: 11,
        w: 38,
        h: 15,
        opacity: 1,
        visible: true,
        text: 'GrangGlamTud UI',
        subtitle: 'v1.0.0 · PEADDED Creator',
        textAlign: 'left',
        sampleTextI18n: { th: 'GrangGlamTud UI', en: 'GrangGlamTud UI' },
        sampleSubtitleI18n: { th: 'v1.0.0 · PEADDED Creator', en: 'v1.0.0 · PEADDED Creator' },
      },
      {
        id: 'main_buttons',
        label: 'ชุดปุ่มเมนูหลัก',
        labelI18n: { th: 'ชุดปุ่มเมนูหลัก', en: 'Main Menu Buttons' },
        kind: 'button_group',
        x: 5,
        y: 31,
        w: 33,
        h: 50,
        opacity: 0.98,
        visible: true,
        textAlign: 'left',
        text: 'เข้าเล่น|ตั้งค่า|ห้องแต่งตัว|ร้านค้า',
        sampleTextI18n: { th: 'เข้าเล่น|ตั้งค่า|ห้องแต่งตัว|ร้านค้า', en: 'Play|Settings|Dressing Room|Marketplace' },
        buttons: [
          { id: 'btn_play', label: 'Play', action: 'play_screen' },
          { id: 'btn_settings', label: 'Settings', action: 'settings_screen' },
          { id: 'btn_skins', label: 'Dressing Room', action: 'dressing_room' },
          { id: 'btn_store', label: 'Marketplace', action: 'store_screen' },
        ],
        defaultButtonsI18n: [
          { id: 'btn_play', label: { th: 'เข้าเล่น', en: 'Play' }, action: 'play_screen' },
          { id: 'btn_settings', label: { th: 'ตั้งค่า', en: 'Settings' }, action: 'settings_screen' },
          { id: 'btn_skins', label: { th: 'ห้องแต่งตัว', en: 'Dressing Room' }, action: 'dressing_room' },
          { id: 'btn_store', label: { th: 'ร้านค้า', en: 'Marketplace' }, action: 'store_screen' },
        ],
      },
      {
        id: 'profile_card',
        label: 'ตัวละคร & โปรไฟล์',
        labelI18n: { th: 'ตัวละคร & โปรไฟล์', en: 'Character & Profile' },
        kind: 'avatar',
        x: 74,
        y: 26,
        w: 21,
        h: 46,
        opacity: 0.95,
        visible: true,
        text: 'Steve',
        textAlign: 'center',
        avatarShowFrame: true,
        avatarFrameStyle: 'accent',
        avatarNamePosition: 'bottom',
        avatarUseLiveName: true,
        sampleTextI18n: { th: 'สตีฟ (ผู้เล่น)', en: 'Steve' },
      },
      {
        id: 'version_badge',
        label: 'ป้ายเวอร์ชัน / FPS',
        labelI18n: { th: 'ป้ายเวอร์ชัน / FPS', en: 'Version / FPS Badge' },
        kind: 'badge',
        x: 74,
        y: 6,
        w: 21,
        h: 9,
        opacity: 0.92,
        visible: true,
        textAlign: 'center',
        text: 'v1.21 Bedrock',
        sampleTextI18n: { th: 'v1.21 Bedrock', en: 'v1.21 Bedrock' },
      },
      {
        id: 'chunk_label',
        label: 'ป้ายสถานะ / Chunk',
        labelI18n: { th: 'ป้ายสถานะ / Chunk', en: 'Status / Chunk Badge' },
        kind: 'coords',
        x: 74,
        y: 85,
        w: 21,
        h: 9,
        opacity: 0.9,
        visible: true,
        textAlign: 'left',
        text: 'Chunk: 0, 4, -2',
        sampleTextI18n: { th: 'Chunk: 0, 4, -2', en: 'Chunk: 0, 4, -2' },
      },
    ],
  },
  {
    id: 'play_screen',
    category: 'core',
    label: { th: 'เลือกโลก', en: 'Play Screen' },
    shortLabel: { th: 'เลือกโลก', en: 'Play' },
    description: {
      th: 'หน้าเลือกโลก เพื่อน และเซิร์ฟเวอร์ พร้อมปุ่มสร้างโลกใหม่',
      en: 'World selection screen with Worlds, Friends, Servers, and Create World button',
    },
    bedrockFile: 'ui/play_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_play_scr.json',
    bedrockNamespace: 'play',
    nomedesuNamespace: 'nomedesu_play',
    isInGameOverlay: false,
    defaultEnabled: true,
    defaultUseAnimeBg: true,
    defaultBgAlpha: 0.58,
    defaultWidgets: [
      {
        id: 'header_bar',
        label: 'แถบแท็บโลก / เซิร์ฟเวอร์',
        labelI18n: { th: 'แถบแท็บโลก / เซิร์ฟเวอร์', en: 'Worlds / Servers Tab Bar' },
        kind: 'panel',
        x: 4,
        y: 5,
        w: 92,
        h: 12,
        opacity: 0.95,
        visible: true,
        text: 'โลก · เพื่อน · เซิร์ฟเวอร์',
        sampleTextI18n: { th: 'โลก · เพื่อน · เซิร์ฟเวอร์', en: 'Worlds · Friends · Servers' },
      },
      {
        id: 'create_button',
        label: 'ปุ่มสร้างโลกใหม่',
        labelI18n: { th: 'ปุ่มสร้างโลกใหม่', en: 'Create New World Button' },
        kind: 'button_group',
        x: 4,
        y: 21,
        w: 28,
        h: 14,
        opacity: 1,
        visible: true,
        text: 'สร้างโลกใหม่',
        sampleTextI18n: { th: 'สร้างโลกใหม่', en: 'Create New World' },
        buttons: [{ id: 'btn_create', label: 'Create New World', action: 'create_world' }],
        defaultButtonsI18n: [
          { id: 'btn_create', label: { th: 'สร้างโลกใหม่', en: 'Create New World' }, action: 'create_world' },
        ],
      },
      {
        id: 'world_list',
        label: 'รายการโลกทั้งหมด',
        labelI18n: { th: 'รายการโลกทั้งหมด', en: 'World List Panel' },
        kind: 'panel',
        x: 4,
        y: 38,
        w: 60,
        h: 55,
        opacity: 0.94,
        visible: true,
        text: 'โลกเอาชีวิตรอด|โลกสร้างสรรค์|โลกฮาร์ดคอร์',
        sampleTextI18n: {
          th: 'โลกเอาชีวิตรอด|โลกสร้างสรรค์|โลกฮาร์ดคอร์',
          en: 'Survival Realm|Creative Lab|Hardcore Run',
        },
      },
      {
        id: 'side_info',
        label: 'การ์ดข้อมูลโลก / เซิร์ฟเวอร์',
        labelI18n: { th: 'การ์ดข้อมูลโลก / เซิร์ฟเวอร์', en: 'World / Server Details Card' },
        kind: 'panel',
        x: 67,
        y: 21,
        w: 29,
        h: 72,
        opacity: 0.92,
        visible: true,
        text: 'รายละเอียดโลก',
        sampleTextI18n: { th: 'รายละเอียดโลก', en: 'World Details' },
      },
    ],
  },
  {
    id: 'settings_screen',
    category: 'core',
    label: { th: 'ตั้งค่า (ดึงจริงจากเกม)', en: 'Settings (Real Game Options)' },
    shortLabel: { th: 'ตั้งค่า', en: 'Settings' },
    description: {
      th: 'หน้าตั้งค่าระบบดึงหมวดหมู่และตัวเลือกทั้งหมดมาจากไฟล์เกม Minecraft Bedrock จริง',
      en: 'Game settings screen with all real categories and controls pulled directly from Minecraft Bedrock',
    },
    bedrockFile: 'ui/settings_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_settings_scr.json',
    bedrockNamespace: 'settings',
    nomedesuNamespace: 'nomedesu_settings',
    isInGameOverlay: false,
    defaultEnabled: true,
    defaultUseAnimeBg: true,
    defaultBgAlpha: 0.65,
    defaultWidgets: [
      {
        id: 'back_button',
        label: 'ปุ่มย้อนกลับ',
        labelI18n: { th: 'ปุ่มย้อนกลับ', en: 'Back Button' },
        kind: 'button_group',
        x: 4,
        y: 4,
        w: 16,
        h: 10,
        opacity: 0.96,
        visible: true,
        text: 'ย้อนกลับ',
        sampleTextI18n: { th: 'ย้อนกลับ', en: '< Back' },
        buttons: [{ id: 'btn_back', label: '< Back', action: 'back' }],
        defaultButtonsI18n: [
          { id: 'btn_back', label: { th: 'ย้อนกลับ', en: '< Back' }, action: 'back' },
        ],
      },
      {
        id: 'header_title',
        label: 'หัวข้อตั้งค่า',
        labelI18n: { th: 'หัวข้อตั้งค่า', en: 'Settings Title' },
        kind: 'title',
        x: 22,
        y: 4,
        w: 44,
        h: 10,
        opacity: 1,
        visible: true,
        text: 'ตั้งค่า',
        subtitle: '',
        textAlign: 'left',
        sampleTextI18n: { th: 'ตั้งค่า', en: 'Settings' },
        sampleSubtitleI18n: { th: '', en: '' },
      },
      {
        id: 'nav_sidebar',
        label: 'แถบหมวดหมู่ตั้งค่าจริงจากเกม',
        labelI18n: { th: 'แถบหมวดหมู่ตั้งค่าจริงจากเกม', en: 'Real Game Categories Sidebar' },
        kind: 'settings_list',
        x: 4,
        y: 17,
        w: 30,
        h: 78,
        opacity: 0.95,
        visible: true,
        text: 'sidebar',
        sampleTextI18n: { th: 'sidebar', en: 'sidebar' },
      },
      {
        id: 'content_panel',
        label: 'แผงตัวเลือกทั้งหมดของหมวดที่เลือก',
        labelI18n: { th: 'แผงตัวเลือกทั้งหมดของหมวดที่เลือก', en: 'Live Game Settings Panel' },
        kind: 'settings_list',
        x: 36,
        y: 17,
        w: 60,
        h: 78,
        opacity: 0.95,
        visible: true,
        text: 'content',
        sampleTextI18n: { th: 'content', en: 'content' },
      },
    ],
  },
  {
    id: 'pause_screen',
    category: 'core',
    label: { th: 'หยุดเกม', en: 'Pause Screen' },
    shortLabel: { th: 'หยุดเกม', en: 'Pause' },
    description: {
      th: 'เมนูหยุดเกม ปุ่มกลับเข้าเกม ตั้งค่า รายชื่อผู้เล่น และสกิน',
      en: 'Pause menu with Resume, Settings, Save & Quit, player list, and skin preview',
    },
    bedrockFile: 'ui/pause_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_pause_scr.json',
    bedrockNamespace: 'pause',
    nomedesuNamespace: 'nomedesu_pause',
    isInGameOverlay: true,
    defaultEnabled: true,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.52,
    defaultWidgets: [
      {
        id: 'world_badge',
        label: 'ชื่อโลก & โหมดเกม',
        labelI18n: { th: 'ชื่อโลก & โหมดเกม', en: 'World & Mode Badge' },
        kind: 'badge',
        x: 5,
        y: 7,
        w: 32,
        h: 11,
        opacity: 0.95,
        visible: true,
        textAlign: 'center',
        text: 'หยุดเกมชั่วคราว · เอาชีวิตรอด',
        sampleTextI18n: { th: 'หยุดเกมชั่วคราว · เอาชีวิตรอด', en: 'Game Paused · Survival' },
      },
      {
        id: 'pause_buttons',
        label: 'ปุ่มเมนูหยุดเกม',
        labelI18n: { th: 'ปุ่มเมนูหยุดเกม', en: 'Pause Menu Buttons' },
        kind: 'button_group',
        x: 5,
        y: 24,
        w: 30,
        h: 52,
        opacity: 0.96,
        visible: true,
        textAlign: 'left',
        text: 'กลับเข้าเกม|ตั้งค่า|บันทึกและออก',
        sampleTextI18n: { th: 'กลับเข้าเกม|ตั้งค่า|บันทึกและออก', en: 'Resume Game|Settings|Save & Quit' },
        buttons: [
          { id: 'btn_resume', label: 'Resume Game', action: 'resume_game' },
          { id: 'btn_pause_settings', label: 'Settings', action: 'settings_screen' },
          { id: 'btn_quit', label: 'Save & Quit', action: 'save_and_quit' },
        ],
        defaultButtonsI18n: [
          { id: 'btn_resume', label: { th: 'กลับเข้าเกม', en: 'Resume Game' }, action: 'resume_game' },
          { id: 'btn_pause_settings', label: { th: 'ตั้งค่า', en: 'Settings' }, action: 'settings_screen' },
          { id: 'btn_quit', label: { th: 'บันทึกและออก', en: 'Save & Quit' }, action: 'save_and_quit' },
        ],
      },
      {
        id: 'skin_preview',
        label: 'ตัวอย่างสกินผู้เล่น',
        labelI18n: { th: 'ตัวอย่างสกินผู้เล่น', en: 'Player Skin Preview' },
        kind: 'avatar',
        x: 40,
        y: 24,
        w: 21,
        h: 52,
        opacity: 0.95,
        visible: true,
        text: 'สกิน',
        textAlign: 'center',
        avatarShowFrame: true,
        avatarFrameStyle: 'accent',
        avatarNamePosition: 'bottom',
        avatarUseLiveName: true,
        sampleTextI18n: { th: 'สกิน', en: 'Skin' },
      },
      {
        id: 'players_list',
        label: 'รายชื่อผู้เล่นในโลก',
        labelI18n: { th: 'รายชื่อผู้เล่นในโลก', en: 'Online Players List' },
        kind: 'panel',
        x: 65,
        y: 12,
        w: 30,
        h: 76,
        opacity: 0.92,
        visible: true,
        text: 'ผู้เล่นออนไลน์ (2)',
        sampleTextI18n: { th: 'ผู้เล่นออนไลน์ (2)', en: 'Online Players (2)' },
      },
    ],
  },
  {
    id: 'death_screen',
    category: 'core',
    label: { th: 'หน้าจอตาย', en: 'Death Screen' },
    shortLabel: { th: 'ตาย', en: 'Death' },
    description: {
      th: 'หน้าจอเมื่อผู้เล่นตาย แสดงหัวข้อ ข้อความรองที่แก้ได้เอง และปุ่มเกิดใหม่',
      en: 'Screen shown on player death with editable title, subtitle/death reason, and Respawn / Main Menu buttons',
    },
    bedrockFile: 'ui/death_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_death_scr.json',
    bedrockNamespace: 'death',
    nomedesuNamespace: 'nomedesu_death',
    isInGameOverlay: true,
    defaultEnabled: true,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.62,
    defaultWidgets: [
      {
        id: 'death_title',
        label: 'ข้อความตาย & ข้อความรอง',
        labelI18n: { th: 'ข้อความตาย & ข้อความรอง', en: 'Death Title & Subtitle' },
        kind: 'title',
        x: 24,
        y: 20,
        w: 52,
        h: 24,
        opacity: 1,
        visible: true,
        text: 'คุณตายแล้ว!',
        subtitle: 'ถูกซอมบี้สังหาร (แก้ไขข้อความนี้ได้)',
        textAlign: 'center',
        sampleTextI18n: { th: 'คุณตายแล้ว!', en: 'You Died!' },
        sampleSubtitleI18n: { th: 'ถูกซอมบี้สังหาร', en: 'Slain by Zombie' },
        color: '#ef4444',
      },
      {
        id: 'death_buttons',
        label: 'ปุ่มเกิดใหม่ / หน้าเมนูหลัก',
        labelI18n: { th: 'ปุ่มเกิดใหม่ / หน้าเมนูหลัก', en: 'Respawn / Main Menu Buttons' },
        kind: 'button_group',
        x: 31,
        y: 52,
        w: 38,
        h: 28,
        opacity: 0.96,
        visible: true,
        textAlign: 'left',
        text: 'เกิดใหม่|หน้าเมนูหลัก',
        sampleTextI18n: { th: 'เกิดใหม่|หน้าเมนูหลัก', en: 'Respawn|Main Menu' },
        buttons: [
          { id: 'btn_respawn', label: 'Respawn', action: 'respawn' },
          { id: 'btn_main_menu', label: 'Main Menu', action: 'main_menu' },
        ],
        defaultButtonsI18n: [
          { id: 'btn_respawn', label: { th: 'เกิดใหม่', en: 'Respawn' }, action: 'respawn' },
          { id: 'btn_main_menu', label: { th: 'หน้าเมนูหลัก', en: 'Main Menu' }, action: 'main_menu' },
        ],
      },
    ],
  },
  {
    id: 'progress_screen',
    category: 'core',
    label: { th: 'หน้าโหลดเข้าโลก', en: 'Loading Screen' },
    shortLabel: { th: 'โหลดโลก', en: 'Loading' },
    description: {
      th: 'หน้าโหลดเข้าโลกพร้อมโลโก้ Minecraft (เปลี่ยนรูปหรือเขียนข้อความได้) แถบโหลด และข้อความทิป',
      en: 'World loading screen with customizable Minecraft Logo (image or custom text), progress bar, and tip box',
    },
    bedrockFile: 'ui/progress_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_progress_scr.json',
    bedrockNamespace: 'progress',
    nomedesuNamespace: 'nomedesu_progress',
    isInGameOverlay: false,
    defaultEnabled: true,
    defaultUseAnimeBg: true,
    defaultBgAlpha: 0.55,
    defaultWidgets: [
      {
        id: 'loading_logo',
        label: 'โลโก้ Minecraft หน้าโหลด (รูป / ข้อความ)',
        labelI18n: { th: 'โลโก้ Minecraft หน้าโหลด (รูป / ข้อความ)', en: 'Loading Minecraft Logo (Image / Text)' },
        kind: 'logo',
        x: 20,
        y: 7,
        w: 60,
        h: 19,
        opacity: 1,
        visible: true,
        textAlign: 'center',
        text: 'MINECRAFT',
        sampleTextI18n: { th: 'MINECRAFT', en: 'MINECRAFT' },
      },
      {
        id: 'loading_title',
        label: 'หัวข้อกำลังโหลดโลก',
        labelI18n: { th: 'หัวข้อกำลังโหลดโลก', en: 'Loading Title' },
        kind: 'title',
        x: 25,
        y: 31,
        w: 50,
        h: 16,
        opacity: 1,
        visible: true,
        text: 'กำลังโหลดโลก...',
        subtitle: 'กำลังสร้างภูมิประเทศ...',
        textAlign: 'center',
        sampleTextI18n: { th: 'กำลังโหลดโลก...', en: 'Loading World...' },
        sampleSubtitleI18n: { th: 'กำลังสร้างภูมิประเทศ...', en: 'Generating terrain...' },
      },
      {
        id: 'progress_bar',
        label: 'แถบโหลดแอนิเมชัน',
        labelI18n: { th: 'แถบโหลดแอนิเมชัน', en: 'Animated Progress Bar' },
        kind: 'progress_bar',
        x: 22,
        y: 52,
        w: 56,
        h: 9,
        opacity: 0.98,
        visible: true,
      },
      {
        id: 'tip_box',
        label: 'กล่องข้อความทิป',
        labelI18n: { th: 'กล่องข้อความทิป', en: 'Loading Tip Box' },
        kind: 'badge',
        x: 20,
        y: 68,
        w: 60,
        h: 13,
        opacity: 0.9,
        visible: true,
        textAlign: 'center',
        text: 'ทิป: ลากปรับตำแหน่งชิ้นส่วนทุกหน้าด้วยเมาส์ใน PEADDED ได้เลย',
        sampleTextI18n: {
          th: 'ทิป: ลากปรับตำแหน่งชิ้นส่วนทุกหน้าด้วยเมาส์ใน PEADDED ได้เลย',
          en: 'Tip: Drag elements on any screen with your mouse in PEADDED',
        },
      },
    ],
  },

  // ===================== CONTAINERS (CLASSIC & POCKET) =====================
  {
    id: 'inventory_screen',
    category: 'containers',
    uiProfile: 'classic',
    pairedScreenId: 'inventory_screen_pocket',
    label: { th: 'กระเป๋า (Classic)', en: 'Inventory (Classic)' },
    shortLabel: { th: 'กระเป๋า Classic', en: 'Inv Classic' },
    description: {
      th: 'หน้ากระเป๋าแบบ Classic (PC): สมุดสูตรคราฟต์ ชุดเกราะ คราฟต์ 2x2 และช่องกระเป๋า',
      en: 'Classic UI Profile inventory with recipe book, armor slots, 2x2 crafting grid, and slots',
    },
    bedrockFile: 'ui/inventory_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_inventory_scr.json',
    bedrockNamespace: 'crafting',
    nomedesuNamespace: 'nomedesu_inventory',
    isInGameOverlay: true,
    defaultEnabled: true,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.56,
    defaultWidgets: [
      {
        id: 'quick_tabs',
        label: 'แถบเครื่องมือ & แท็บหมวดหมู่',
        labelI18n: { th: 'แถบเครื่องมือ & แท็บหมวดหมู่', en: 'Toolbar & Category Tabs' },
        kind: 'badge',
        x: 6,
        y: 7,
        w: 40,
        h: 10,
        opacity: 0.95,
        visible: true,
        text: 'ก่อสร้าง · อุปกรณ์ · ไอเทม · ธรรมชาติ',
        sampleTextI18n: {
          th: 'ก่อสร้าง · อุปกรณ์ · ไอเทม · ธรรมชาติ',
          en: 'Construction · Equipment · Items · Nature',
        },
      },
      {
        id: 'recipe_book',
        label: 'สมุดสูตรคราฟต์ (Recipe Book)',
        labelI18n: { th: 'สมุดสูตรคราฟต์ (Recipe Book)', en: 'Recipe Book' },
        kind: 'grid',
        x: 6,
        y: 20,
        w: 40,
        h: 72,
        opacity: 0.94,
        visible: true,
        text: 'สมุดสูตรคราฟต์ (Classic)',
        sampleTextI18n: { th: 'สมุดสูตรคราฟต์ (Classic)', en: 'Recipe Book (Classic)' },
      },
      {
        id: 'player_inventory',
        label: 'กระเป๋าผู้เล่น & คราฟต์ 2x2',
        labelI18n: { th: 'กระเป๋าผู้เล่น & คราฟต์ 2x2', en: 'Player Inventory & 2x2 Crafting' },
        kind: 'grid',
        x: 49,
        y: 11,
        w: 45,
        h: 81,
        opacity: 0.96,
        visible: true,
        text: 'ชุดเกราะ · คราฟต์ 2x2 · ช่องไอเทม 9×4',
        sampleTextI18n: { th: 'ชุดเกราะ · คราฟต์ 2x2 · ช่องไอเทม 9×4', en: 'Armor · 2x2 Craft · 9×4 Slots' },
      },
    ],
  },
  {
    id: 'inventory_screen_pocket',
    category: 'containers',
    uiProfile: 'pocket',
    pairedScreenId: 'inventory_screen',
    label: { th: 'กระเป๋า (Pocket)', en: 'Inventory (Pocket)' },
    shortLabel: { th: 'กระเป๋า Pocket', en: 'Inv Pocket' },
    description: {
      th: 'หน้ากระเป๋าแบบ Pocket (มือถือ/แท็บเล็ต): แผงซ้าย-ขวา แท็บเกราะ และ Hotbar ด้านล่าง',
      en: 'Pocket UI Profile inventory with left/right split panels, armor tab, and bottom hotbar',
    },
    bedrockFile: 'ui/inventory_screen_pocket.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_inventory_pocket_scr.json',
    bedrockNamespace: 'crafting_pocket',
    nomedesuNamespace: 'nomedesu_inventory_pocket',
    isInGameOverlay: true,
    defaultEnabled: true,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.56,
    defaultWidgets: [
      {
        id: 'left_panel',
        label: 'แผงซ้าย (สูตรคราฟต์ / หมวดหมู่ Pocket)',
        labelI18n: { th: 'แผงซ้าย (สูตรคราฟต์ / หมวดหมู่ Pocket)', en: 'Left Panel (Pocket Recipes & Tabs)' },
        kind: 'grid',
        x: 4,
        y: 8,
        w: 44,
        h: 70,
        opacity: 0.95,
        visible: true,
        text: 'สูตรคราฟต์ Pocket (ค้นหา · หมวดหมู่)',
        sampleTextI18n: { th: 'สูตรคราฟต์ Pocket (ค้นหา · หมวดหมู่)', en: 'Pocket Recipes (Search · Tabs)' },
      },
      {
        id: 'right_panel',
        label: 'แผงขวา (ช่องเก็บของ & ชุดเกราะ Pocket)',
        labelI18n: { th: 'แผงขวา (ช่องเก็บของ & ชุดเกราะ Pocket)', en: 'Right Panel (Pocket Inventory & Armor)' },
        kind: 'grid',
        x: 52,
        y: 8,
        w: 44,
        h: 70,
        opacity: 0.96,
        visible: true,
        text: 'กระเป๋า Pocket · เกราะ · คราฟต์ 2x2',
        sampleTextI18n: { th: 'กระเป๋า Pocket · เกราะ · คราฟต์ 2x2', en: 'Pocket Bag · Armor · 2x2 Craft' },
      },
      {
        id: 'hotbar_panel',
        label: 'แถบ Hotbar ด้านล่าง (Pocket)',
        labelI18n: { th: 'แถบ Hotbar ด้านล่าง (Pocket)', en: 'Pocket Bottom Hotbar' },
        kind: 'hotbar',
        x: 18,
        y: 81,
        w: 64,
        h: 14,
        opacity: 0.98,
        visible: true,
      },
    ],
  },
  {
    id: 'chest_screen',
    category: 'containers',
    uiProfile: 'classic',
    pairedScreenId: 'chest_screen_pocket',
    label: { th: 'กล่องเก็บของ (Classic)', en: 'Chest (Classic)' },
    shortLabel: { th: 'กล่อง Classic', en: 'Chest Classic' },
    description: {
      th: 'หน้าต่างกล่องเก็บของแบบ Classic (กล่องเล็ก 27 ช่อง / กล่องใหญ่ 54 ช่อง / Ender / Barrel / Shulker)',
      en: 'Classic UI Profile chest screen (Small/Large Chest, Ender Chest, Shulker Box, Barrel)',
    },
    bedrockFile: 'ui/chest_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_chest_scr.json',
    bedrockNamespace: 'chest',
    nomedesuNamespace: 'nomedesu_chest',
    isInGameOverlay: true,
    defaultEnabled: true,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.54,
    defaultWidgets: [
      {
        id: 'chest_title',
        label: 'แถบชื่อกล่อง & ปุ่มปิด (Classic)',
        labelI18n: { th: 'แถบชื่อกล่อง & ปุ่มปิด (Classic)', en: 'Chest Header & Close (Classic)' },
        kind: 'badge',
        x: 22,
        y: 8,
        w: 56,
        h: 10,
        opacity: 0.95,
        visible: true,
        textAlign: 'left',
        text: 'กล่องเก็บของ (Classic)',
        sampleTextI18n: { th: 'กล่องเก็บของ (Classic)', en: 'Chest Storage (Classic)' },
      },
      {
        id: 'chest_grid',
        label: 'ช่องไอเทมในกล่อง (บน)',
        labelI18n: { th: 'ช่องไอเทมในกล่อง (บน)', en: 'Top Chest Grid' },
        kind: 'grid',
        x: 22,
        y: 21,
        w: 56,
        h: 32,
        opacity: 0.95,
        visible: true,
        text: 'กล่อง (27 / 54 ช่อง)',
        sampleTextI18n: { th: 'กล่อง (27 / 54 ช่อง)', en: 'Chest (27 / 54 Slots)' },
      },
      {
        id: 'player_grid',
        label: 'ช่องกระเป๋าผู้เล่น (ล่าง)',
        labelI18n: { th: 'ช่องกระเป๋าผู้เล่น (ล่าง)', en: 'Bottom Player Inventory' },
        kind: 'grid',
        x: 22,
        y: 56,
        w: 56,
        h: 35,
        opacity: 0.95,
        visible: true,
        text: 'กระเป๋าผู้เล่น',
        sampleTextI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
      },
    ],
  },
  {
    id: 'chest_screen_pocket',
    category: 'containers',
    uiProfile: 'pocket',
    pairedScreenId: 'chest_screen',
    label: { th: 'กล่องเก็บของ (Pocket)', en: 'Chest (Pocket)' },
    shortLabel: { th: 'กล่อง Pocket', en: 'Chest Pocket' },
    description: {
      th: 'หน้าต่างกล่องเก็บของแบบ Pocket (แบ่งครึ่งซ้าย-ขวา: กระเป๋าผู้เล่นด้านซ้าย และกล่องเก็บของด้านขวา)',
      en: 'Pocket UI Profile chest screen (Split left/right: Player Inventory left, Chest right)',
    },
    bedrockFile: 'ui/pocket_containers.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_chest_pocket_scr.json',
    bedrockNamespace: 'pocket_containers',
    nomedesuNamespace: 'nomedesu_chest_pocket',
    isInGameOverlay: true,
    defaultEnabled: true,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.54,
    defaultWidgets: [
      {
        id: 'header_panel',
        label: 'แถบหัวข้อกล่อง (Pocket Header)',
        labelI18n: { th: 'แถบหัวข้อกล่อง (Pocket Header)', en: 'Pocket Container Header' },
        kind: 'badge',
        x: 4,
        y: 5,
        w: 92,
        h: 11,
        opacity: 0.96,
        visible: true,
        textAlign: 'center',
        text: 'กระเป๋า  |  กล่องเก็บของ (Pocket)',
        sampleTextI18n: { th: 'กระเป๋า  |  กล่องเก็บของ (Pocket)', en: 'Inventory  |  Chest (Pocket)' },
      },
      {
        id: 'pocket_inventory_panel',
        label: 'แผงกระเป๋าซ้าย (Pocket Inventory)',
        labelI18n: { th: 'แผงกระเป๋าซ้าย (Pocket Inventory)', en: 'Left Player Bag (Pocket)' },
        kind: 'grid',
        x: 4,
        y: 19,
        w: 44,
        h: 74,
        opacity: 0.95,
        visible: true,
        text: 'กระเป๋าผู้เล่น (Pocket)',
        sampleTextI18n: { th: 'กระเป๋าผู้เล่น (Pocket)', en: 'Player Inventory (Pocket)' },
      },
      {
        id: 'chest_panel_pocket',
        label: 'แผงกล่องขวา (Pocket Chest)',
        labelI18n: { th: 'แผงกล่องขวา (Pocket Chest)', en: 'Right Chest Grid (Pocket)' },
        kind: 'grid',
        x: 52,
        y: 19,
        w: 44,
        h: 74,
        opacity: 0.96,
        visible: true,
        text: 'ช่องกล่อง (Pocket 27/54)',
        sampleTextI18n: { th: 'ช่องกล่อง (Pocket 27/54)', en: 'Chest Slots (Pocket 27/54)' },
      },
    ],
  },
  {
    id: 'horse_screen',
    category: 'containers',
    label: { th: 'กระเป๋าม้า / สัตว์ขี่', en: 'Horse / Mount Screen' },
    shortLabel: { th: 'ม้า/สัตว์ขี่', en: 'Horse' },
    description: {
      th: 'หน้าต่างอานม้า เกราะม้า และช่องเก็บของบนตัวลา/ลามะ',
      en: 'Horse, Donkey, Mule, and Llama equipment and saddle inventory screen',
    },
    bedrockFile: 'ui/horse_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_horse_scr.json',
    bedrockNamespace: 'horse',
    nomedesuNamespace: 'nomedesu_horse',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.54,
    defaultWidgets: [
      {
        id: 'horse_preview',
        label: 'โมเดลม้า & ช่องเกราะ/อาน',
        labelI18n: { th: 'โมเดลม้า & ช่องเกราะ/อาน', en: 'Mount Preview & Saddle/Armor' },
        kind: 'avatar',
        x: 20,
        y: 12,
        w: 24,
        h: 38,
        opacity: 0.95,
        visible: true,
        text: 'ม้า (อาน / เกราะ)',
        sampleTextI18n: { th: 'ม้า (อาน / เกราะ)', en: 'Horse (Saddle / Armor)' },
      },
      {
        id: 'horse_chest',
        label: 'ช่องเก็บของบนหลังสัตว์ขี่',
        labelI18n: { th: 'ช่องเก็บของบนหลังสัตว์ขี่', en: 'Mount Storage Grid' },
        kind: 'grid',
        x: 46,
        y: 12,
        w: 34,
        h: 38,
        opacity: 0.95,
        visible: true,
        text: 'ช่องเก็บของ (15 ช่อง)',
        gridCols: 5,
        gridRows: 3,
        sampleTextI18n: { th: 'ช่องเก็บของ (15 ช่อง)', en: 'Chest Slots (15)' },
      },
      {
        id: 'player_inv',
        label: 'กระเป๋าผู้เล่น',
        labelI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
        kind: 'grid',
        x: 20,
        y: 54,
        w: 60,
        h: 36,
        opacity: 0.95,
        visible: true,
        text: 'กระเป๋าผู้เล่น',
        gridCols: 9,
        gridRows: 3,
        sampleTextI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
      },
    ],
  },

  // ===================== GAMEPLAY & HUD =====================
  {
    id: 'hud_screen',
    category: 'gameplay',
    label: { th: 'หน้าจอเล่นเกม (HUD)', en: 'In-Game HUD' },
    shortLabel: { th: 'HUD', en: 'HUD' },
    description: {
      th: 'แถบไอเทม Hotbar พิกัด ตัวละครมุมจอ และข้อความแชทขณะเล่น',
      en: 'Hotbar, coordinates, corner player doll, action bar, and in-game chat feed',
    },
    bedrockFile: 'ui/hud_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_hud_scr.json',
    bedrockNamespace: 'hud',
    nomedesuNamespace: 'nomedesu_hud',
    isInGameOverlay: true,
    defaultEnabled: true,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0,
    defaultWidgets: [
      {
        id: 'paper_doll',
        label: 'ตัวละครมุมจอ (hud_player_renderer)',
        labelI18n: { th: 'ตัวละครมุมจอ (Paper Doll)', en: 'Corner Paper Doll' },
        kind: 'avatar',
        x: 3,
        y: 5,
        w: 13,
        h: 26,
        opacity: 0.95,
        visible: true,
        text: 'ผู้เล่น',
        sampleTextI18n: { th: 'ผู้เล่น', en: 'Player' },
      },
      {
        id: 'coords_box',
        label: 'กล่องพิกัด / Chunk',
        labelI18n: { th: 'กล่องพิกัด / Chunk', en: 'Coordinates / Chunk Box' },
        kind: 'coords',
        x: 3,
        y: 34,
        w: 26,
        h: 11,
        opacity: 0.88,
        visible: true,
        textAlign: 'left',
        text: 'พิกัด: 124, 68, -42',
        sampleTextI18n: { th: 'พิกัด: 124, 68, -42', en: 'Pos: 124, 68, -42' },
      },
      {
        id: 'chat_feed',
        label: 'ข้อความแชทมุมจอ',
        labelI18n: { th: 'ข้อความแชทมุมจอ', en: 'In-Game Chat Feed' },
        kind: 'chat_box',
        x: 3,
        y: 52,
        w: 34,
        h: 24,
        opacity: 0.85,
        visible: true,
        textAlign: 'left',
        text: 'Alex เข้าร่วมเกมแล้ว|ยินดีต้อนรับสู่ GrangGlamTud',
        sampleTextI18n: {
          th: 'Alex เข้าร่วมเกมแล้ว|ยินดีต้อนรับสู่ GrangGlamTud',
          en: 'Alex joined the game|Welcome to GrangGlamTud',
        },
      },
      {
        id: 'action_bar',
        label: 'แถบชื่อไอเทม / สถานะ',
        labelI18n: { th: 'แถบชื่อไอเทม / สถานะ', en: 'Action Bar / Item Name' },
        kind: 'badge',
        x: 34,
        y: 70,
        w: 32,
        h: 8,
        opacity: 0.9,
        visible: true,
        textAlign: 'center',
        text: 'ดาบเพชร',
        sampleTextI18n: { th: 'ดาบเพชร', en: 'Diamond Sword' },
      },
      {
        id: 'hotbar',
        label: 'แถบ Hotbar + หัวใจ + XP',
        labelI18n: { th: 'แถบ Hotbar + หัวใจ + XP', en: 'Hotbar + Hearts + XP' },
        kind: 'hotbar',
        x: 24,
        y: 81,
        w: 52,
        h: 15,
        opacity: 0.98,
        visible: true,
      },
    ],
  },
  {
    id: 'chat_screen',
    category: 'gameplay',
    label: { th: 'แชทและคำสั่ง', en: 'Chat Screen' },
    shortLabel: { th: 'แชท', en: 'Chat' },
    description: {
      th: 'หน้าพิมพ์แชท ประวัติข้อความ และแถบคำสั่งลัด',
      en: 'Chat input screen, message history, and quick slash commands bar',
    },
    bedrockFile: 'ui/chat_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_chat_scr.json',
    bedrockNamespace: 'chat',
    nomedesuNamespace: 'nomedesu_chat',
    isInGameOverlay: true,
    defaultEnabled: true,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.36,
    defaultWidgets: [
      {
        id: 'quick_commands',
        label: 'แถบคำสั่งลัด (/tp /time)',
        labelI18n: { th: 'แถบคำสั่งลัด (/tp /time)', en: 'Quick Commands Bar' },
        kind: 'badge',
        x: 4,
        y: 6,
        w: 52,
        h: 10,
        opacity: 0.92,
        visible: true,
        textAlign: 'left',
        text: '/time set day · /weather clear · /tp',
        sampleTextI18n: {
          th: '/time set day · /weather clear · /tp',
          en: '/time set day · /weather clear · /tp',
        },
      },
      {
        id: 'chat_history',
        label: 'กล่องประวัติข้อความแชท',
        labelI18n: { th: 'กล่องประวัติข้อความแชท', en: 'Chat History Box' },
        kind: 'chat_box',
        x: 4,
        y: 20,
        w: 64,
        h: 60,
        opacity: 0.9,
        visible: true,
        textAlign: 'left',
        text: '[เซิร์ฟเวอร์] พร้อมใช้งาน|Steve: หวัดดี!|Alex: UI สวยมาก',
        sampleTextI18n: {
          th: '[เซิร์ฟเวอร์] พร้อมใช้งาน|Steve: หวัดดี!|Alex: UI สวยมาก',
          en: '[Server] Ready|Steve: Hello!|Alex: Nice GrangGlamTud UI',
        },
      },
      {
        id: 'chat_input',
        label: 'ช่องพิมพ์แชท & ปุ่มส่ง',
        labelI18n: { th: 'ช่องพิมพ์แชท & ปุ่มส่ง', en: 'Chat Input & Send' },
        kind: 'input_bar',
        x: 4,
        y: 84,
        w: 92,
        h: 11,
        opacity: 0.96,
        visible: true,
        textAlign: 'left',
        text: 'พิมพ์ข้อความหรือ /คำสั่ง...',
        sampleTextI18n: {
          th: 'พิมพ์ข้อความหรือ /คำสั่ง...',
          en: 'Type message or /command...',
        },
      },
    ],
  },
  {
    id: 'scoreboard_screen',
    category: 'gameplay',
    label: { th: 'กระดานคะแนน (Scoreboard)', en: 'Scoreboard' },
    shortLabel: { th: 'Scoreboard', en: 'Scoreboard' },
    description: {
      th: 'แถบ Scoreboard ด้านขวาของจอในเซิร์ฟเวอร์และมินิเกม',
      en: 'Sidebar Scoreboard overlay for servers and minigames',
    },
    bedrockFile: 'ui/scoreboards.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_scoreboard_scr.json',
    bedrockNamespace: 'scoreboard',
    nomedesuNamespace: 'nomedesu_scoreboard',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0,
    defaultWidgets: [
      {
        id: 'scoreboard_sidebar',
        label: 'แผง Scoreboard ด้านขวา',
        labelI18n: { th: 'แผง Scoreboard ด้านขวา', en: 'Sidebar Scoreboard Panel' },
        kind: 'panel',
        x: 72,
        y: 26,
        w: 25,
        h: 44,
        opacity: 0.85,
        visible: true,
        textAlign: 'left',
        text: 'SERVER STATS|Steve  120|Alex  95|Coins  450',
        sampleTextI18n: {
          th: 'SERVER STATS|Steve  120|Alex  95|Coins  450',
          en: 'SERVER STATS|Steve  120|Alex  95|Coins  450',
        },
      },
    ],
  },
  {
    id: 'emote_wheel_screen',
    category: 'gameplay',
    label: { th: 'วงล้อท่าทาง (Emote Wheel)', en: 'Emote Wheel' },
    shortLabel: { th: 'Emote', en: 'Emote' },
    description: {
      th: 'วงล้อเลือกท่าทาง Emote ในเกม',
      en: 'Radial Emote Wheel overlay screen',
    },
    bedrockFile: 'ui/emote_wheel_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_emote_scr.json',
    bedrockNamespace: 'emote_wheel',
    nomedesuNamespace: 'nomedesu_emote',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.35,
    defaultWidgets: [
      {
        id: 'wheel_panel',
        label: 'วงล้อ Emote ตรงกลาง',
        labelI18n: { th: 'วงล้อ Emote ตรงกลาง', en: 'Emote Wheel Panel' },
        kind: 'panel',
        x: 32,
        y: 16,
        w: 36,
        h: 64,
        opacity: 0.94,
        visible: true,
        textAlign: 'center',
        text: 'วงล้อ Emote|โบกมือ · ปรบมือ · เต้น · ชี้',
        sampleTextI18n: { th: 'วงล้อ Emote|โบกมือ · ปรบมือ · เต้น · ชี้', en: 'Emote Wheel|Wave · Clap · Dance · Point' },
      },
    ],
  },
  {
    id: 'in_bed_screen',
    category: 'gameplay',
    label: { th: 'หน้าจอนอนหลับ (In Bed)', en: 'In Bed Screen' },
    shortLabel: { th: 'นอนหลับ', en: 'In Bed' },
    description: {
      th: 'หน้าจอเมื่อนอนบนเตียง พร้อมปุ่มลุกจากเตียงและเปิดแชท',
      en: 'Sleeping in bed screen with Leave Bed and Open Chat controls',
    },
    bedrockFile: 'ui/in_bed_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_in_bed_scr.json',
    bedrockNamespace: 'in_bed',
    nomedesuNamespace: 'nomedesu_in_bed',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.55,
    defaultWidgets: [
      {
        id: 'sleep_status',
        label: 'สถานะผู้เล่นที่นอนหลับ',
        labelI18n: { th: 'สถานะผู้เล่นที่นอนหลับ', en: 'Sleeping Players Status' },
        kind: 'badge',
        x: 30,
        y: 16,
        w: 40,
        h: 11,
        opacity: 0.92,
        visible: true,
        textAlign: 'center',
        text: 'ผู้เล่นกำลังนอน 1/1 คน',
        sampleTextI18n: { th: 'ผู้เล่นกำลังนอน 1/1 คน', en: '1/1 players sleeping' },
      },
      {
        id: 'leave_bed_btn',
        label: 'ปุ่มลุกจากเตียง',
        labelI18n: { th: 'ปุ่มลุกจากเตียง', en: 'Leave Bed Button' },
        kind: 'button_group',
        x: 34,
        y: 74,
        w: 32,
        h: 14,
        opacity: 0.96,
        visible: true,
        buttons: [{ id: 'btn_leave_bed', label: 'Leave Bed', action: 'back' }],
        defaultButtonsI18n: [{ id: 'btn_leave_bed', label: { th: 'ลุกจากเตียง', en: 'Leave Bed' }, action: 'back' }],
      },
    ],
  },

  // ===================== WORKSTATIONS =====================
  {
    id: 'crafting_table_screen',
    category: 'workstations',
    label: { th: 'โต๊ะคราฟต์ 3×3', en: 'Crafting Table (3×3)' },
    shortLabel: { th: 'โต๊ะคราฟต์', en: 'Crafting' },
    description: {
      th: 'หน้าต่างโต๊ะคราฟต์ 3×3 พร้อมสมุดสูตรคราฟต์และกระเป๋าผู้เล่น',
      en: '3×3 Crafting Table workstation screen',
    },
    bedrockFile: 'ui/inventory_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_crafting_scr.json',
    bedrockNamespace: 'crafting',
    nomedesuNamespace: 'nomedesu_crafting',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.56,
    defaultWidgets: [
      {
        id: 'recipe_book_3x3',
        label: 'สมุดสูตรคราฟต์',
        labelI18n: { th: 'สมุดสูตรคราฟต์', en: 'Recipe Book' },
        kind: 'grid',
        x: 6,
        y: 14,
        w: 40,
        h: 74,
        opacity: 0.94,
        visible: true,
        text: 'สมุดสูตรคราฟต์',
        sampleTextI18n: { th: 'สมุดสูตรคราฟต์', en: 'Recipe Book' },
      },
      {
        id: 'workbench_panel',
        label: 'ตารางคราฟต์ 3×3 & กระเป๋า',
        labelI18n: { th: 'ตารางคราฟต์ 3×3 & กระเป๋า', en: '3×3 Crafting Grid & Bag' },
        kind: 'grid',
        x: 49,
        y: 14,
        w: 45,
        h: 74,
        opacity: 0.96,
        visible: true,
        text: 'โต๊ะคราฟต์ 3×3 → ผลลัพธ์',
        sampleTextI18n: { th: 'โต๊ะคราฟต์ 3×3 → ผลลัพธ์', en: '3×3 Crafting → Output' },
      },
    ],
  },
  {
    id: 'furnace_screen',
    category: 'workstations',
    label: { th: 'เตาเผา (Furnace / Smoker / Blast)', en: 'Furnace / Blast / Smoker' },
    shortLabel: { th: 'เตาเผา', en: 'Furnace' },
    description: {
      th: 'หน้าต่างเตาเผา เตาหลอมแร่ และเตารมควัน',
      en: 'Furnace, Blast Furnace, and Smoker UI screen',
    },
    bedrockFile: 'ui/furnace_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_furnace_scr.json',
    bedrockNamespace: 'furnace',
    nomedesuNamespace: 'nomedesu_furnace',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.54,
    defaultWidgets: [
      {
        id: 'furnace_header',
        label: 'หัวข้อเตาเผา',
        labelI18n: { th: 'หัวข้อเตาเผา', en: 'Furnace Header' },
        kind: 'badge',
        x: 24,
        y: 8,
        w: 52,
        h: 10,
        opacity: 0.95,
        visible: true,
        text: 'เตาเผา (Furnace)',
        sampleTextI18n: { th: 'เตาเผา (Furnace)', en: 'Furnace' },
      },
      {
        id: 'furnace_slots',
        label: 'ช่องวัตถุดิบ · เชื้อเพลิง · ผลลัพธ์',
        labelI18n: { th: 'ช่องวัตถุดิบ · เชื้อเพลิง · ผลลัพธ์', en: 'Ingredient · Fuel · Output' },
        kind: 'panel',
        x: 24,
        y: 21,
        w: 52,
        h: 30,
        opacity: 0.95,
        visible: true,
        text: 'แร่เหล็ก + ถ่านหิน  →  แท่งเหล็ก',
        sampleTextI18n: { th: 'แร่เหล็ก + ถ่านหิน  →  แท่งเหล็ก', en: 'Raw Iron + Coal  →  Iron Ingot' },
      },
      {
        id: 'furnace_inv',
        label: 'กระเป๋าผู้เล่น',
        labelI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
        kind: 'grid',
        x: 24,
        y: 54,
        w: 52,
        h: 36,
        opacity: 0.95,
        visible: true,
        text: 'กระเป๋าผู้เล่น',
        sampleTextI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
      },
    ],
  },
  {
    id: 'anvil_screen',
    category: 'workstations',
    label: { th: 'ทั่งตีเหล็ก (Anvil)', en: 'Anvil Screen' },
    shortLabel: { th: 'ทั่งตีเหล็ก', en: 'Anvil' },
    description: {
      th: 'หน้าต่างซ่อม เปลี่ยนชื่อ และรวมสมุด Enchant บนทั่ง',
      en: 'Anvil repair, rename, and enchantment combining screen',
    },
    bedrockFile: 'ui/anvil_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_anvil_scr.json',
    bedrockNamespace: 'anvil',
    nomedesuNamespace: 'nomedesu_anvil',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.54,
    defaultWidgets: [
      {
        id: 'anvil_name_input',
        label: 'ช่องเปลี่ยนชื่อไอเทม',
        labelI18n: { th: 'ช่องเปลี่ยนชื่อไอเทม', en: 'Item Rename Input' },
        kind: 'input_bar',
        x: 22,
        y: 10,
        w: 56,
        h: 11,
        opacity: 0.96,
        visible: true,
        text: 'ซ่อมและเปลี่ยนชื่อ (Repair & Name)...',
        sampleTextI18n: { th: 'ซ่อมและเปลี่ยนชื่อ...', en: 'Repair & Name...' },
      },
      {
        id: 'anvil_slots',
        label: 'ช่องรวมไอเทม & ค่า XP',
        labelI18n: { th: 'ช่องรวมไอเทม & ค่า XP', en: 'Anvil Slots & XP Cost' },
        kind: 'panel',
        x: 22,
        y: 24,
        w: 56,
        h: 26,
        opacity: 0.95,
        visible: true,
        text: 'ไอเทมหลัก + วัสดุ  →  ผลลัพธ์ (Enchantment Cost: 3)',
        sampleTextI18n: { th: 'ไอเทมหลัก + วัสดุ → ผลลัพธ์ (XP: 3)', en: 'Input + Material → Output (Cost: 3)' },
      },
      {
        id: 'anvil_inv',
        label: 'กระเป๋าผู้เล่น',
        labelI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
        kind: 'grid',
        x: 22,
        y: 54,
        w: 56,
        h: 36,
        opacity: 0.95,
        visible: true,
        text: 'กระเป๋าผู้เล่น',
        sampleTextI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
      },
    ],
  },
  {
    id: 'enchanting_screen',
    category: 'workstations',
    label: { th: 'โต๊ะร่ายมนตร์ (Enchanting)', en: 'Enchanting Table' },
    shortLabel: { th: 'ร่ายมนตร์', en: 'Enchant' },
    description: {
      th: 'หน้าต่างโต๊ะ Enchant พร้อม 3 ตัวเลือกมนตร์และช่อง Lapis',
      en: 'Enchanting Table with 3 enchantment tiers and Lapis Lazuli slot',
    },
    bedrockFile: 'ui/enchanting_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_enchanting_scr.json',
    bedrockNamespace: 'enchanting',
    nomedesuNamespace: 'nomedesu_enchanting',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.54,
    defaultWidgets: [
      {
        id: 'enchant_options',
        label: 'รายการ Enchant 3 ระดับ',
        labelI18n: { th: 'รายการ Enchant 3 ระดับ', en: '3 Enchantment Tier Options' },
        kind: 'panel',
        x: 22,
        y: 12,
        w: 56,
        h: 38,
        opacity: 0.95,
        visible: true,
        text: 'โต๊ะร่ายมนตร์|Sharpness I (Lv 7)|Unbreaking II (Lv 18)|Mending / Fire Aspect (Lv 30)',
        sampleTextI18n: {
          th: 'โต๊ะร่ายมนตร์|Sharpness I (Lv 7)|Unbreaking II (Lv 18)|Fire Aspect II (Lv 30)',
          en: 'Enchanting|Sharpness I (Lv 7)|Unbreaking II (Lv 18)|Fire Aspect II (Lv 30)',
        },
      },
      {
        id: 'enchant_inv',
        label: 'กระเป๋าผู้เล่น',
        labelI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
        kind: 'grid',
        x: 22,
        y: 54,
        w: 56,
        h: 36,
        opacity: 0.95,
        visible: true,
        text: 'กระเป๋าผู้เล่น',
        sampleTextI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
      },
    ],
  },
  {
    id: 'brewing_stand_screen',
    category: 'workstations',
    label: { th: 'แท่นปรุงยา (Brewing Stand)', en: 'Brewing Stand' },
    shortLabel: { th: 'ปรุงยา', en: 'Brewing' },
    description: {
      th: 'หน้าต่างแท่นปรุงยา ผง Blaze วัตถุดิบ และขวดยา 3 ช่อง',
      en: 'Brewing Stand screen with Blaze fuel, ingredient, and 3 potion bottle slots',
    },
    bedrockFile: 'ui/brewing_stand_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_brewing_scr.json',
    bedrockNamespace: 'brewing_stand',
    nomedesuNamespace: 'nomedesu_brewing',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.54,
    defaultWidgets: [
      {
        id: 'brewing_panel',
        label: 'ช่องผง Blaze & ขวดยา 3 ช่อง',
        labelI18n: { th: 'ช่องผง Blaze & ขวดยา 3 ช่อง', en: 'Blaze Fuel & 3 Potion Slots' },
        kind: 'panel',
        x: 24,
        y: 12,
        w: 52,
        h: 38,
        opacity: 0.95,
        visible: true,
        text: 'แท่นปรุงยา (Brewing Stand)|Blaze Powder · Nether Wart · ขวดยา ×3',
        sampleTextI18n: {
          th: 'แท่นปรุงยา (Brewing Stand)|Blaze Powder · Nether Wart · ขวดยา ×3',
          en: 'Brewing Stand|Blaze Powder · Nether Wart · 3 Bottles',
        },
      },
      {
        id: 'brewing_inv',
        label: 'กระเป๋าผู้เล่น',
        labelI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
        kind: 'grid',
        x: 24,
        y: 54,
        w: 52,
        h: 36,
        opacity: 0.95,
        visible: true,
        text: 'กระเป๋าผู้เล่น',
        sampleTextI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
      },
    ],
  },
  {
    id: 'beacon_screen',
    category: 'workstations',
    label: { th: 'บีคอน (Beacon)', en: 'Beacon Screen' },
    shortLabel: { th: 'บีคอน', en: 'Beacon' },
    description: {
      th: 'หน้าต่างเลือกบัฟหลัก-รองของ Beacon (Speed, Haste, Strength, Regeneration)',
      en: 'Beacon primary and secondary power selection screen',
    },
    bedrockFile: 'ui/beacon_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_beacon_scr.json',
    bedrockNamespace: 'beacon',
    nomedesuNamespace: 'nomedesu_beacon',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.54,
    defaultWidgets: [
      {
        id: 'beacon_powers',
        label: 'แผงเลือกพลัง Beacon',
        labelI18n: { th: 'แผงเลือกพลัง Beacon', en: 'Beacon Power Selector' },
        kind: 'panel',
        x: 18,
        y: 10,
        w: 64,
        h: 40,
        opacity: 0.95,
        visible: true,
        text: 'พลังหลัก: Speed · Haste · Resistance · Jump · Strength|พลังรอง: Regeneration',
        sampleTextI18n: {
          th: 'พลังหลัก: Speed · Haste · Resistance · Jump · Strength|พลังรอง: Regeneration',
          en: 'Primary: Speed · Haste · Resistance · Jump · Strength|Secondary: Regeneration',
        },
      },
      {
        id: 'beacon_inv',
        label: 'กระเป๋าผู้เล่น',
        labelI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
        kind: 'grid',
        x: 18,
        y: 54,
        w: 64,
        h: 36,
        opacity: 0.95,
        visible: true,
        text: 'กระเป๋าผู้เล่น',
        sampleTextI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
      },
    ],
  },
  {
    id: 'trade_screen',
    category: 'workstations',
    label: { th: 'แลกเปลี่ยนชาวบ้าน (Villager Trade)', en: 'Villager Trading' },
    shortLabel: { th: 'ชาวบ้าน', en: 'Trade' },
    description: {
      th: 'หน้าต่างแลกของกับ Villager และ Wandering Trader พร้อมแถบเลเวลอาชีพ',
      en: 'Villager & Wandering Trader offer list and trade slots screen',
    },
    bedrockFile: 'ui/trade_2_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_trade_scr.json',
    bedrockNamespace: 'trade2',
    nomedesuNamespace: 'nomedesu_trade',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.54,
    defaultWidgets: [
      {
        id: 'trade_list',
        label: 'รายการข้อเสนอชาวบ้าน',
        labelI18n: { th: 'รายการข้อเสนอชาวบ้าน', en: 'Villager Offers List' },
        kind: 'panel',
        x: 6,
        y: 12,
        w: 36,
        h: 76,
        opacity: 0.95,
        visible: true,
        text: 'บรรณารักษ์ (Master)|24 กระดาษ → 1 Emerald|18 Emerald → Mending|1 Emerald → Bookshelf',
        sampleTextI18n: {
          th: 'บรรณารักษ์ (Master)|24 กระดาษ → 1 Emerald|18 Emerald → Mending',
          en: 'Librarian (Master)|24 Paper → 1 Emerald|18 Emerald → Mending',
        },
      },
      {
        id: 'trade_inv',
        label: 'ช่องแลกเปลี่ยน & กระเป๋าผู้เล่น',
        labelI18n: { th: 'ช่องแลกเปลี่ยน & กระเป๋าผู้เล่น', en: 'Trade Slots & Inventory' },
        kind: 'grid',
        x: 45,
        y: 12,
        w: 49,
        h: 76,
        opacity: 0.95,
        visible: true,
        text: 'ช่องแลกเปลี่ยน & กระเป๋า',
        sampleTextI18n: { th: 'ช่องแลกเปลี่ยน & กระเป๋า', en: 'Trade Slots & Inventory' },
      },
    ],
  },
  {
    id: 'smithing_screen',
    category: 'workstations',
    label: { th: 'โต๊ะช่างตีเหล็ก (Smithing)', en: 'Smithing Table' },
    shortLabel: { th: 'Smithing', en: 'Smithing' },
    description: {
      th: 'หน้าต่างอัปเกรดชุดเกราะ Netherite และติด Armor Trim',
      en: 'Smithing Table for Netherite upgrades and Armor Trims',
    },
    bedrockFile: 'ui/smithing_table_2_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_smithing_scr.json',
    bedrockNamespace: 'smithing_table_2',
    nomedesuNamespace: 'nomedesu_smithing',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.54,
    defaultWidgets: [
      {
        id: 'smithing_top',
        label: 'ช่อง Template · อุปกรณ์ · แร่ & พรีวิวเกราะ',
        labelI18n: { th: 'ช่อง Template · อุปกรณ์ · แร่ & พรีวิวเกราะ', en: 'Template · Gear · Ingot & Armor Preview' },
        kind: 'panel',
        x: 20,
        y: 12,
        w: 60,
        h: 38,
        opacity: 0.95,
        visible: true,
        text: 'อัปเกรดอุปกรณ์ (Upgrade Gear)|Smithing Template + Diamond + Netherite → Output',
        sampleTextI18n: {
          th: 'อัปเกรดอุปกรณ์|Template + Diamond + Netherite → Output',
          en: 'Upgrade Gear|Template + Diamond + Netherite → Output',
        },
      },
      {
        id: 'smithing_inv',
        label: 'กระเป๋าผู้เล่น',
        labelI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
        kind: 'grid',
        x: 20,
        y: 54,
        w: 60,
        h: 36,
        opacity: 0.95,
        visible: true,
        text: 'กระเป๋าผู้เล่น',
        sampleTextI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
      },
    ],
  },
  {
    id: 'loom_screen',
    category: 'workstations',
    label: { th: 'กี่ทอผ้า (Loom)', en: 'Loom Screen' },
    shortLabel: { th: 'กี่ทอผ้า', en: 'Loom' },
    description: {
      th: 'หน้าต่างออกแบบลายธง Banner ด้วยสีย้อมและ Pattern',
      en: 'Loom Banner pattern crafting screen',
    },
    bedrockFile: 'ui/loom_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_loom_scr.json',
    bedrockNamespace: 'loom',
    nomedesuNamespace: 'nomedesu_loom',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.54,
    defaultWidgets: [
      {
        id: 'loom_panel',
        label: 'ลายธง & พรีวิว Banner',
        labelI18n: { th: 'ลายธง & พรีวิว Banner', en: 'Banner Patterns & Preview' },
        kind: 'panel',
        x: 20,
        y: 12,
        w: 60,
        h: 38,
        opacity: 0.95,
        visible: true,
        text: 'กี่ทอผ้า (Loom)|ธง + สีย้อม + แม่แบบลาย → ธงลายใหม่',
        sampleTextI18n: { th: 'กี่ทอผ้า (Loom)|ธง + สีย้อม → ลายธง', en: 'Loom|Banner + Dye → Pattern Preview' },
      },
      {
        id: 'loom_inv',
        label: 'กระเป๋าผู้เล่น',
        labelI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
        kind: 'grid',
        x: 20,
        y: 54,
        w: 60,
        h: 36,
        opacity: 0.95,
        visible: true,
        text: 'กระเป๋าผู้เล่น',
        sampleTextI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
      },
    ],
  },
  {
    id: 'stonecutter_screen',
    category: 'workstations',
    label: { th: 'เครื่องตัดหิน (Stonecutter)', en: 'Stonecutter' },
    shortLabel: { th: 'ตัดหิน', en: 'Stonecutter' },
    description: {
      th: 'หน้าต่างตัดบล็อกหินเป็นบันได แผ่น และกำแพง',
      en: 'Stonecutter recipe selector and output screen',
    },
    bedrockFile: 'ui/stonecutter_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_stonecutter_scr.json',
    bedrockNamespace: 'stonecutter',
    nomedesuNamespace: 'nomedesu_stonecutter',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.54,
    defaultWidgets: [
      {
        id: 'stonecutter_top',
        label: 'รายการบล็อกที่ตัดได้',
        labelI18n: { th: 'รายการบล็อกที่ตัดได้', en: 'Stonecutter Recipes' },
        kind: 'grid',
        x: 22,
        y: 12,
        w: 56,
        h: 38,
        opacity: 0.95,
        visible: true,
        text: 'เครื่องตัดหิน (Stonecutter)',
        sampleTextI18n: { th: 'เครื่องตัดหิน (Stonecutter)', en: 'Stonecutter' },
      },
      {
        id: 'stonecutter_inv',
        label: 'กระเป๋าผู้เล่น',
        labelI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
        kind: 'grid',
        x: 22,
        y: 54,
        w: 56,
        h: 36,
        opacity: 0.95,
        visible: true,
        text: 'กระเป๋าผู้เล่น',
        sampleTextI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
      },
    ],
  },
  {
    id: 'cartography_screen',
    category: 'workstations',
    label: { th: 'โต๊ะแผนที่ (Cartography)', en: 'Cartography Table' },
    shortLabel: { th: 'โต๊ะแผนที่', en: 'Cartography' },
    description: {
      th: 'หน้าต่างขยาย คัดลอก และล็อกแผนที่',
      en: 'Cartography Table for zooming, cloning, and locking maps',
    },
    bedrockFile: 'ui/cartography_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_cartography_scr.json',
    bedrockNamespace: 'cartography',
    nomedesuNamespace: 'nomedesu_cartography',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.54,
    defaultWidgets: [
      {
        id: 'cartography_top',
        label: 'ช่องแผนที่ & พรีวิวแผนที่',
        labelI18n: { th: 'ช่องแผนที่ & พรีวิวแผนที่', en: 'Map Slots & Preview' },
        kind: 'panel',
        x: 20,
        y: 12,
        w: 60,
        h: 38,
        opacity: 0.95,
        visible: true,
        text: 'โต๊ะทำแผนที่ (Cartography Table)|แผนที่ + กระดาษ / กระจก → แผนที่ใหม่',
        sampleTextI18n: { th: 'โต๊ะทำแผนที่|แผนที่ + กระดาษ → ขยายแผนที่', en: 'Cartography Table|Map + Paper → Zoom Map' },
      },
      {
        id: 'cartography_inv',
        label: 'กระเป๋าผู้เล่น',
        labelI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
        kind: 'grid',
        x: 20,
        y: 54,
        w: 60,
        h: 36,
        opacity: 0.95,
        visible: true,
        text: 'กระเป๋าผู้เล่น',
        sampleTextI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
      },
    ],
  },
  {
    id: 'grindstone_screen',
    category: 'workstations',
    label: { th: 'หินลับมีด (Grindstone)', en: 'Grindstone' },
    shortLabel: { th: 'หินลับมีด', en: 'Grindstone' },
    description: {
      th: 'หน้าต่างซ่อมอุปกรณ์และถอด Enchant เพื่อรับ XP คืน',
      en: 'Grindstone repair and disenchant screen',
    },
    bedrockFile: 'ui/grindstone_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_grindstone_scr.json',
    bedrockNamespace: 'grindstone',
    nomedesuNamespace: 'nomedesu_grindstone',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.54,
    defaultWidgets: [
      {
        id: 'grindstone_top',
        label: 'ช่องซ่อมและถอด Enchant',
        labelI18n: { th: 'ช่องซ่อมและถอด Enchant', en: 'Repair & Disenchant Slots' },
        kind: 'panel',
        x: 22,
        y: 12,
        w: 56,
        h: 38,
        opacity: 0.95,
        visible: true,
        text: 'หินลับมีด (Repair & Disenchant)|ไอเทม 1 + ไอเทม 2 → ซ่อม / คืน XP',
        sampleTextI18n: { th: 'หินลับมีด|ไอเทม 1 + ไอเทม 2 → ซ่อม / คืน XP', en: 'Grindstone|Item 1 + Item 2 → Repair' },
      },
      {
        id: 'grindstone_inv',
        label: 'กระเป๋าผู้เล่น',
        labelI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
        kind: 'grid',
        x: 22,
        y: 54,
        w: 56,
        h: 36,
        opacity: 0.95,
        visible: true,
        text: 'กระเป๋าผู้เล่น',
        sampleTextI18n: { th: 'กระเป๋าผู้เล่น', en: 'Player Inventory' },
      },
    ],
  },

  // ===================== DIALOGS & OTHER SCREENS =====================
  {
    id: 'achievement_screen',
    category: 'dialogs',
    label: { th: 'ความสำเร็จ (Achievements)', en: 'Achievements' },
    shortLabel: { th: 'ความสำเร็จ', en: 'Achievements' },
    description: {
      th: 'หน้าแสดงรายการความสำเร็จและคะแนน Gamerscore',
      en: 'Achievements list and Gamerscore progress screen',
    },
    bedrockFile: 'ui/achievement_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_achievement_scr.json',
    bedrockNamespace: 'achievements',
    nomedesuNamespace: 'nomedesu_achievements',
    isInGameOverlay: false,
    defaultEnabled: false,
    defaultUseAnimeBg: true,
    defaultBgAlpha: 0.6,
    defaultWidgets: [
      {
        id: 'ach_header',
        label: 'หัวข้อความสำเร็จ',
        labelI18n: { th: 'หัวข้อความสำเร็จ', en: 'Achievements Header' },
        kind: 'badge',
        x: 6,
        y: 6,
        w: 88,
        h: 12,
        opacity: 0.95,
        visible: true,
        text: 'ความสำเร็จ · 42/129 · 1,040G',
        sampleTextI18n: { th: 'ความสำเร็จ · 42/129 · 1,040G', en: 'Achievements · 42/129 · 1,040G' },
      },
      {
        id: 'ach_list',
        label: 'รายการความสำเร็จ',
        labelI18n: { th: 'รายการความสำเร็จ', en: 'Achievements List' },
        kind: 'panel',
        x: 6,
        y: 22,
        w: 88,
        h: 70,
        opacity: 0.94,
        visible: true,
        text: 'Taking Inventory (10G)|Getting Wood (10G)|Diamonds! (20G)|Free the End (50G)',
        sampleTextI18n: {
          th: 'Taking Inventory (10G)|Getting Wood (10G)|Diamonds! (20G)|Free the End (50G)',
          en: 'Taking Inventory (10G)|Getting Wood (10G)|Diamonds! (20G)|Free the End (50G)',
        },
      },
    ],
  },
  {
    id: 'profile_screen',
    category: 'dialogs',
    label: { th: 'ห้องแต่งตัว (Dressing Room)', en: 'Dressing Room' },
    shortLabel: { th: 'แต่งตัว', en: 'Dressing' },
    description: {
      th: 'หน้าเลือกสกิน ผ้าคลุม และตัวละคร Character Creator',
      en: 'Dressing Room character creator and skin wardrobe screen',
    },
    bedrockFile: 'ui/persona_cast_character_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_persona_scr.json',
    bedrockNamespace: 'persona',
    nomedesuNamespace: 'nomedesu_persona',
    isInGameOverlay: false,
    defaultEnabled: false,
    defaultUseAnimeBg: true,
    defaultBgAlpha: 0.55,
    defaultWidgets: [
      {
        id: 'persona_doll',
        label: 'ตัวละคร 3 มิติ',
        labelI18n: { th: 'ตัวละคร 3 มิติ', en: '3D Character Preview' },
        kind: 'avatar',
        x: 36,
        y: 14,
        w: 28,
        h: 64,
        opacity: 0.96,
        visible: true,
        text: 'ตัวละครหลัก',
        sampleTextI18n: { th: 'ตัวละครหลัก', en: 'Active Character' },
      },
      {
        id: 'persona_slots',
        label: 'แถบช่องสกิน',
        labelI18n: { th: 'แถบช่องสกิน', en: 'Character Slots Bar' },
        kind: 'badge',
        x: 16,
        y: 82,
        w: 68,
        h: 11,
        opacity: 0.94,
        visible: true,
        text: 'ช่อง 1 · ช่อง 2 · ช่อง 3 · Classic Skins',
        sampleTextI18n: { th: 'ช่อง 1 · ช่อง 2 · ช่อง 3 · Classic Skins', en: 'Slot 1 · Slot 2 · Slot 3 · Classic Skins' },
      },
    ],
  },
  {
    id: 'store_screen',
    category: 'dialogs',
    label: { th: 'ร้านค้า (Marketplace)', en: 'Marketplace Store' },
    shortLabel: { th: 'ร้านค้า', en: 'Store' },
    description: {
      th: 'หน้าร้านค้า Marketplace และธีมสีปุ่ม/การ์ด',
      en: 'Marketplace store front screen and themed backdrop',
    },
    bedrockFile: 'ui/store_data_driven_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_store_scr.json',
    bedrockNamespace: 'store_data_driven',
    nomedesuNamespace: 'nomedesu_store',
    isInGameOverlay: false,
    defaultEnabled: false,
    defaultUseAnimeBg: true,
    defaultBgAlpha: 0.65,
    defaultWidgets: [
      {
        id: 'store_bar',
        label: 'แถบค้นหาและเหรียญ Minecoins',
        labelI18n: { th: 'แถบค้นหาและเหรียญ Minecoins', en: 'Store Bar & Minecoins' },
        kind: 'badge',
        x: 5,
        y: 6,
        w: 90,
        h: 11,
        opacity: 0.95,
        visible: true,
        text: 'Marketplace · ค้นหาแพ็ก · 1,720 Minecoins',
        sampleTextI18n: { th: 'Marketplace · ค้นหาแพ็ก · 1,720 Minecoins', en: 'Marketplace · Search · 1,720 Minecoins' },
      },
      {
        id: 'store_grid',
        label: 'การ์ดสินค้าแนะนำ',
        labelI18n: { th: 'การ์ดสินค้าแนะนำ', en: 'Featured Packs Grid' },
        kind: 'grid',
        x: 5,
        y: 21,
        w: 90,
        h: 72,
        opacity: 0.94,
        visible: true,
        text: 'แพ็กแนะนำ (Marketplace)',
        sampleTextI18n: { th: 'แพ็กแนะนำ (Marketplace)', en: 'Featured Marketplace Packs' },
      },
    ],
  },
  {
    id: 'command_block_screen',
    category: 'dialogs',
    label: { th: 'บล็อกคำสั่ง (Command Block)', en: 'Command Block' },
    shortLabel: { th: 'Command', en: 'Cmd Block' },
    description: {
      th: 'หน้าต่างตั้งค่าและเขียนคำสั่งใน Command Block',
      en: 'Command Block configuration and command input screen',
    },
    bedrockFile: 'ui/command_block_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_command_block_scr.json',
    bedrockNamespace: 'command_block',
    nomedesuNamespace: 'nomedesu_command_block',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.6,
    defaultWidgets: [
      {
        id: 'cmd_options',
        label: 'ตัวเลือก Impulse / Chain / Repeat',
        labelI18n: { th: 'ตัวเลือก Impulse / Chain / Repeat', en: 'Block Type & Redstone Options' },
        kind: 'panel',
        x: 5,
        y: 12,
        w: 32,
        h: 76,
        opacity: 0.95,
        visible: true,
        text: 'Block Type: Repeat|Condition: Unconditional|Redstone: Always Active',
        sampleTextI18n: {
          th: 'Block Type: Repeat|Condition: Unconditional|Redstone: Always Active',
          en: 'Block Type: Repeat|Condition: Unconditional|Redstone: Always Active',
        },
      },
      {
        id: 'cmd_input',
        label: 'ช่องพิมพ์คำสั่ง & ผลลัพธ์',
        labelI18n: { th: 'ช่องพิมพ์คำสั่ง & ผลลัพธ์', en: 'Command Input & Output' },
        kind: 'chat_box',
        x: 40,
        y: 12,
        w: 55,
        h: 76,
        opacity: 0.95,
        visible: true,
        text: '/execute as @a run title @s actionbar Hello!|Previous Output: Executed successfully',
        sampleTextI18n: {
          th: '/execute as @a run title @s actionbar Hello!|Previous Output: OK',
          en: '/execute as @a run title @s actionbar Hello!|Previous Output: OK',
        },
      },
    ],
  },
  {
    id: 'book_screen',
    category: 'dialogs',
    label: { th: 'สมุด & ปากกา (Book & Quill)', en: 'Book & Quill' },
    shortLabel: { th: 'สมุด', en: 'Book' },
    description: {
      th: 'หน้าอ่านและเขียนสมุดในเกม',
      en: 'Book & Quill reading and writing screen',
    },
    bedrockFile: 'ui/book_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_book_scr.json',
    bedrockNamespace: 'book',
    nomedesuNamespace: 'nomedesu_book',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.5,
    defaultWidgets: [
      {
        id: 'book_pages',
        label: 'หน้าสมุดซ้าย-ขวา',
        labelI18n: { th: 'หน้าสมุดซ้าย-ขวา', en: 'Book Pages Spread' },
        kind: 'panel',
        x: 16,
        y: 10,
        w: 68,
        h: 78,
        opacity: 0.95,
        visible: true,
        text: 'หน้า 1 / 2|บันทึกการผจญภัยใน Minecraft Bedrock...',
        sampleTextI18n: { th: 'หน้า 1 / 2|บันทึกการผจญภัย...', en: 'Page 1 / 2|Adventure journal notes...' },
      },
    ],
  },
  {
    id: 'sign_screen',
    category: 'dialogs',
    label: { th: 'ป้ายข้อความ (Sign)', en: 'Sign Editor' },
    shortLabel: { th: 'ป้าย', en: 'Sign' },
    description: {
      th: 'หน้าต่างพิมพ์ข้อความบนป้ายไม้ / Hanging Sign',
      en: 'Sign and Hanging Sign text editor screen',
    },
    bedrockFile: 'ui/sign_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_sign_scr.json',
    bedrockNamespace: 'sign',
    nomedesuNamespace: 'nomedesu_sign',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.48,
    defaultWidgets: [
      {
        id: 'sign_board',
        label: 'แผ่นป้ายพิมพ์ข้อความ',
        labelI18n: { th: 'แผ่นป้ายพิมพ์ข้อความ', en: 'Sign Text Board' },
        kind: 'panel',
        x: 24,
        y: 22,
        w: 52,
        h: 46,
        opacity: 0.96,
        visible: true,
        textAlign: 'center',
        text: 'แก้ไขข้อความป้าย|บรรทัด 1|บรรทัด 2|บรรทัด 3',
        sampleTextI18n: { th: 'แก้ไขข้อความป้าย|บรรทัด 1|บรรทัด 2', en: 'Edit Sign Message|Line 1|Line 2' },
      },
    ],
  },
  {
    id: 'disconnect_screen',
    category: 'dialogs',
    label: { th: 'หลุดการเชื่อมต่อ (Disconnect)', en: 'Disconnect Screen' },
    shortLabel: { th: 'หลุดเชื่อมต่อ', en: 'Disconnect' },
    description: {
      th: 'หน้าแจ้งเตือนเมื่อหลุดออกจากเซิร์ฟเวอร์หรือโลก Multiplayer',
      en: 'Disconnected from server error dialog screen',
    },
    bedrockFile: 'ui/disconnect_screen.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_disconnect_scr.json',
    bedrockNamespace: 'disconnect',
    nomedesuNamespace: 'nomedesu_disconnect',
    isInGameOverlay: false,
    defaultEnabled: false,
    defaultUseAnimeBg: true,
    defaultBgAlpha: 0.65,
    defaultWidgets: [
      {
        id: 'disconnect_title',
        label: 'ข้อความแจ้งเตือน',
        labelI18n: { th: 'ข้อความแจ้งเตือน', en: 'Disconnect Message' },
        kind: 'title',
        x: 22,
        y: 26,
        w: 56,
        h: 22,
        opacity: 1,
        visible: true,
        textAlign: 'center',
        text: 'ขาดการเชื่อมต่อจากเซิร์ฟเวอร์',
        subtitle: 'Connection timed out',
        sampleTextI18n: { th: 'ขาดการเชื่อมต่อจากเซิร์ฟเวอร์', en: 'Disconnected from Server' },
        sampleSubtitleI18n: { th: 'หมดเวลาเชื่อมต่อ', en: 'Connection timed out' },
      },
      {
        id: 'disconnect_btn',
        label: 'ปุ่มกลับเมนูหลัก',
        labelI18n: { th: 'ปุ่มกลับเมนูหลัก', en: 'Return to Menu Button' },
        kind: 'button_group',
        x: 34,
        y: 56,
        w: 32,
        h: 15,
        opacity: 0.96,
        visible: true,
        buttons: [{ id: 'btn_disc_back', label: 'Back to Menu', action: 'back' }],
        defaultButtonsI18n: [{ id: 'btn_disc_back', label: { th: 'กลับหน้าเมนู', en: 'Back to Menu' }, action: 'back' }],
      },
    ],
  },
  {
    id: 'server_form_screen',
    category: 'dialogs',
    label: { th: 'ฟอร์มเซิร์ฟเวอร์ (Server Form)', en: 'Server Form UI' },
    shortLabel: { th: 'Server Form', en: 'Server Form' },
    description: {
      th: 'หน้าต่างเมนู Modal / Long Form จาก Add-on หรือเซิร์ฟเวอร์',
      en: 'Custom Server & Script API Form dialog screen',
    },
    bedrockFile: 'ui/server_form.json',
    nomedesuFile: 'nomedesu_ui/nomedesu_screen/nomedesu_server_form_scr.json',
    bedrockNamespace: 'server_form',
    nomedesuNamespace: 'nomedesu_server_form',
    isInGameOverlay: true,
    defaultEnabled: false,
    defaultUseAnimeBg: false,
    defaultBgAlpha: 0.56,
    defaultWidgets: [
      {
        id: 'form_panel',
        label: 'หน้าต่าง Server Form',
        labelI18n: { th: 'หน้าต่าง Server Form', en: 'Server Form Dialog' },
        kind: 'panel',
        x: 24,
        y: 12,
        w: 52,
        h: 74,
        opacity: 0.96,
        visible: true,
        text: 'เมนูเซิร์ฟเวอร์ (Server Form)|วาร์ปไปจุดเกิด|ร้านค้าเซิร์ฟเวอร์|ตั้งค่าส่วนตัว',
        sampleTextI18n: {
          th: 'เมนูเซิร์ฟเวอร์ (Server Form)|วาร์ปไปจุดเกิด|ร้านค้าเซิร์ฟเวอร์|ตั้งค่าส่วนตัว',
          en: 'Server Menu (Form)|Teleport to Spawn|Server Shop|Preferences',
        },
      },
    ],
  },
];

export function getScreenMeta(screenId: GuiScreenId): GuiScreenMeta {
  return GUI_SCREEN_CATALOG.find((s) => s.id === screenId) || GUI_SCREEN_CATALOG[0];
}

function getWidgetDef(
  screenId: GuiScreenId,
  widgetId: string,
): GuiWidgetDefaultDef | undefined {
  return getScreenMeta(screenId).defaultWidgets.find((w) => w.id === widgetId);
}

export function getWidgetLocalizedLabel(
  screenId: GuiScreenId,
  widget: GuiWidgetLayout,
  lang: AppLanguage,
): string {
  const def = getWidgetDef(screenId, widget.id);
  return def ? pickText(lang, def.labelI18n) : widget.label;
}

export function getDefaultGridDims(
  screenId: GuiScreenId,
  widgetId: string,
): { cols: number; rows: number } {
  const meta = getScreenMeta(screenId);
  const def = meta.defaultWidgets.find((w) => w.id === widgetId);
  if (def?.gridCols && def?.gridRows) {
    return { cols: def.gridCols, rows: def.gridRows };
  }
  if (widgetId === 'horse_chest') return { cols: 5, rows: 3 };
  if (widgetId === 'recipe_book' || widgetId === 'recipe_book_3x3') return { cols: 5, rows: 4 };
  if (widgetId === 'player_inventory') return { cols: 9, rows: 4 };
  if (widgetId === 'store_grid') return { cols: 4, rows: 2 };
  if (widgetId === 'stonecutter_top') return { cols: 4, rows: 3 };
  if (meta.uiProfile === 'pocket') return { cols: 5, rows: 4 };
  return { cols: 9, rows: 3 };
}

export function getWidgetLocalizedText(
  screenId: GuiScreenId,
  widget: GuiWidgetLayout,
  lang: AppLanguage,
): string {
  const def = getWidgetDef(screenId, widget.id);
  const current = widget.text;
  // Explicitly empty string means the user cleared it so they can type freely!
  if (current === '') return '';
  if (!def?.sampleTextI18n) {
    return current !== undefined ? current : getWidgetLocalizedLabel(screenId, widget, lang);
  }
  if (
    current === undefined ||
    current === def.sampleTextI18n.th ||
    current === def.sampleTextI18n.en ||
    current === 'NomeDesu UI' ||
    current === 'Tip: ขยับตำแหน่งองค์ประกอบทุกหน้าได้ด้วยเมาส์ใน PEADDED'
  ) {
    return pickText(lang, def.sampleTextI18n);
  }
  return current;
}

export function getWidgetLocalizedSubtitle(
  screenId: GuiScreenId,
  widget: GuiWidgetLayout,
  lang: AppLanguage,
): string {
  const def = getWidgetDef(screenId, widget.id);
  if (widget.subtitle === undefined) {
    return def?.sampleSubtitleI18n ? pickText(lang, def.sampleSubtitleI18n) : '';
  }
  // Explicitly empty string means user cleared it — keep it empty!
  if (widget.subtitle === '') return '';
  if (
    def?.sampleSubtitleI18n &&
    (widget.subtitle === def.sampleSubtitleI18n.th || widget.subtitle === def.sampleSubtitleI18n.en)
  ) {
    return pickText(lang, def.sampleSubtitleI18n);
  }
  return widget.subtitle;
}

export function getWidgetLocalizedButtons(
  screenId: GuiScreenId,
  widget: GuiWidgetLayout,
  lang: AppLanguage,
): GuiButtonItem[] {
  const def = getWidgetDef(screenId, widget.id);
  const rawButtons = widget.buttons || [];
  if (rawButtons.length === 0 && widget.kind !== 'button_group') return [];

  const sourceButtons: GuiButtonItem[] =
    rawButtons.length > 0
      ? rawButtons
      : (widget.text || '')
          .split('|')
          .filter(Boolean)
          .map((label, idx) => ({
            id: `btn_${idx}`,
            label,
            action: def?.defaultButtonsI18n?.[idx]?.action || 'none',
          }));

  return sourceButtons.map((btn, idx) => {
    const defBtn =
      def?.defaultButtonsI18n?.find((d) => d.id === btn.id) || def?.defaultButtonsI18n?.[idx];
    if (
      defBtn &&
      (!btn.label || btn.label === defBtn.label.th || btn.label === defBtn.label.en)
    ) {
      return { ...btn, label: pickText(lang, defBtn.label) };
    }
    return btn;
  });
}

function toPlainWidget(def: GuiWidgetDefaultDef, lang: AppLanguage = 'en'): GuiWidgetLayout {
  const buttons = def.defaultButtonsI18n
    ? def.defaultButtonsI18n.map((b) => ({
        id: b.id,
        label: pickText(lang, b.label),
        action: b.action,
      }))
    : undefined;
  return {
    id: def.id,
    label: pickText(lang, def.labelI18n),
    kind: def.kind,
    x: def.x,
    y: def.y,
    w: def.w,
    h: def.h,
    opacity: def.opacity,
    visible: def.visible,
    text: def.sampleTextI18n ? pickText(lang, def.sampleTextI18n) : def.text,
    subtitle: def.sampleSubtitleI18n ? pickText(lang, def.sampleSubtitleI18n) : def.subtitle,
    color: def.color,
    textAlign: def.textAlign,
    textDirection: def.textDirection,
    fontType: def.fontType,
    ...(def.gridCols !== undefined ? { gridCols: def.gridCols } : {}),
    ...(def.gridRows !== undefined ? { gridRows: def.gridRows } : {}),
    ...(def.gridCustomStyle !== undefined ? { gridCustomStyle: def.gridCustomStyle } : {}),
    ...(def.gridSlotSize !== undefined ? { gridSlotSize: def.gridSlotSize } : {}),
    ...(def.gridSlotGap !== undefined ? { gridSlotGap: def.gridSlotGap } : {}),
    ...(def.avatarShowFrame !== undefined ? { avatarShowFrame: def.avatarShowFrame } : {}),
    ...(def.avatarFrameStyle !== undefined ? { avatarFrameStyle: def.avatarFrameStyle } : {}),
    ...(def.avatarNamePosition !== undefined ? { avatarNamePosition: def.avatarNamePosition } : {}),
    ...(def.avatarUseLiveName !== undefined ? { avatarUseLiveName: def.avatarUseLiveName } : {}),
    ...(buttons ? { buttons } : {}),
  };
}

export function createDefaultScreenLayout(
  screenId: GuiScreenId,
  lang: AppLanguage = 'en',
): GuiScreenLayout {
  const meta = getScreenMeta(screenId);
  const widgets: Record<string, GuiWidgetLayout> = {};
  for (const w of meta.defaultWidgets) {
    widgets[w.id] = toPlainWidget(w, lang);
  }
  return {
    enabled: meta.defaultEnabled,
    useAnimeBg: meta.defaultUseAnimeBg,
    bgAlpha: meta.defaultBgAlpha,
    widgets,
  };
}

export function createDefaultScreenLayouts(
  lang: AppLanguage = 'en',
): Record<GuiScreenId, GuiScreenLayout> {
  const result = {} as Record<GuiScreenId, GuiScreenLayout>;
  for (const meta of GUI_SCREEN_CATALOG) {
    result[meta.id] = createDefaultScreenLayout(meta.id, lang);
  }
  return result;
}

export function mergeScreenLayouts(
  saved?: Partial<Record<GuiScreenId, GuiScreenLayout>>,
  lang: AppLanguage = 'en',
): Record<GuiScreenId, GuiScreenLayout> {
  const defaults = createDefaultScreenLayouts(lang);
  if (!saved) return defaults;

  for (const meta of GUI_SCREEN_CATALOG) {
    const incoming = saved[meta.id];
    if (!incoming) continue;
    const base = defaults[meta.id];
    const mergedWidgets: Record<string, GuiWidgetLayout> = {};
    for (const defWidget of meta.defaultWidgets) {
      const plainDef = toPlainWidget(defWidget, lang);
      const savedWidget = incoming.widgets?.[defWidget.id];
      if (!savedWidget) {
        mergedWidgets[defWidget.id] = plainDef;
        continue;
      }

      let resolvedButtons = savedWidget.buttons;
      if (!resolvedButtons && defWidget.defaultButtonsI18n) {
        const parts = (savedWidget.text || '').split('|').filter(Boolean);
        resolvedButtons =
          parts.length > 0
            ? parts.map((lbl, idx) => ({
                id: defWidget.defaultButtonsI18n?.[idx]?.id || `btn_${idx}`,
                label: lbl,
                action: defWidget.defaultButtonsI18n?.[idx]?.action || 'none',
              }))
            : plainDef.buttons;
      }

      mergedWidgets[defWidget.id] = {
        ...plainDef,
        ...savedWidget,
        kind: plainDef.kind,
        x: Number.isFinite(savedWidget.x) ? Math.max(0, Math.min(95, savedWidget.x)) : plainDef.x,
        y: Number.isFinite(savedWidget.y) ? Math.max(0, Math.min(95, savedWidget.y)) : plainDef.y,
        w: Number.isFinite(savedWidget.w) ? Math.max(6, Math.min(100, savedWidget.w)) : plainDef.w,
        h: Number.isFinite(savedWidget.h) ? Math.max(6, Math.min(100, savedWidget.h)) : plainDef.h,
        opacity: Number.isFinite(savedWidget.opacity)
          ? Math.max(0.1, Math.min(1, savedWidget.opacity))
          : plainDef.opacity,
        ...(resolvedButtons ? { buttons: resolvedButtons } : {}),
      };
    }
    defaults[meta.id] = {
      enabled: typeof incoming.enabled === 'boolean' ? incoming.enabled : base.enabled,
      useAnimeBg: typeof incoming.useAnimeBg === 'boolean' ? incoming.useAnimeBg : base.useAnimeBg,
      bgAlpha: Number.isFinite(incoming.bgAlpha)
        ? Math.max(0, Math.min(0.95, incoming.bgAlpha))
        : base.bgAlpha,
      widgets: mergedWidgets,
    };
  }

  return defaults;
}
