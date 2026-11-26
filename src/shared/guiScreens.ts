import type { AppLanguage } from './types';
import type { BilingualText } from './i18n';
import { pickText } from './i18n';

export type GuiScreenId =
  | 'start_screen'
  | 'play_screen'
  | 'settings_screen'
  | 'hud_screen'
  | 'pause_screen'
  | 'inventory_screen'
  | 'chest_screen'
  | 'chat_screen'
  | 'death_screen'
  | 'progress_screen';

export type GuiWidgetKind =
  | 'title'
  | 'button_group'
  | 'panel'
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
    label: { th: 'ร้านค้า (Marketplace)', en: 'Marketplace Store' },
    shortTarget: { th: 'ร้านค้า', en: 'Store' },
  },
  {
    id: 'dressing_room',
    bedrockButtonName: 'button.to_profile_screen',
    icon: 'skin',
    label: { th: 'ห้องแต่งตัว / สกิน (Dressing Room)', en: 'Dressing Room / Skins' },
    shortTarget: { th: 'แต่งตัว', en: 'Skins' },
  },
  {
    id: 'achievements_screen',
    bedrockButtonName: 'button.menu_achievements',
    icon: 'achievements',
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
  color?: string;
  buttons?: GuiButtonItem[];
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
  defaultButtonsI18n?: Array<{
    id: string;
    label: BilingualText;
    action: GuiButtonActionId;
  }>;
}

export interface GuiScreenMeta {
  id: GuiScreenId;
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
  {
    id: 'start_screen',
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
        text: 'NomeDesu UI',
        sampleTextI18n: { th: 'NomeDesu UI', en: 'NomeDesu UI' },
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
        text: 'Chunk: 0, 4, -2',
        sampleTextI18n: { th: 'Chunk: 0, 4, -2', en: 'Chunk: 0, 4, -2' },
      },
    ],
  },
  {
    id: 'play_screen',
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
    label: { th: 'ตั้งค่า', en: 'Settings Screen' },
    shortLabel: { th: 'ตั้งค่า', en: 'Settings' },
    description: {
      th: 'หน้าตั้งค่าระบบ แถบหมวดหมู่ซ้าย และแผงตัวเลือกด้านขวา',
      en: 'Game settings screen with left category sidebar and right options panel',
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
        y: 5,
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
        x: 23,
        y: 5,
        w: 36,
        h: 10,
        opacity: 1,
        visible: true,
        text: 'ตั้งค่า',
        sampleTextI18n: { th: 'ตั้งค่า', en: 'Settings' },
      },
      {
        id: 'nav_sidebar',
        label: 'แถบหมวดหมู่ซ้าย',
        labelI18n: { th: 'แถบหมวดหมู่ซ้าย', en: 'Category Sidebar' },
        kind: 'button_group',
        x: 4,
        y: 19,
        w: 28,
        h: 74,
        opacity: 0.94,
        visible: true,
        text: 'ทั่วไป|ภาพ|เสียง|แพ็กทรัพยากร',
        sampleTextI18n: { th: 'ทั่วไป|ภาพ|เสียง|แพ็กทรัพยากร', en: 'General|Video|Audio|Global Resources' },
        buttons: [
          { id: 'cat_general', label: 'General', action: 'none' },
          { id: 'cat_video', label: 'Video', action: 'none' },
          { id: 'cat_audio', label: 'Audio', action: 'none' },
          { id: 'cat_resources', label: 'Global Resources', action: 'none' },
        ],
        defaultButtonsI18n: [
          { id: 'cat_general', label: { th: 'ทั่วไป', en: 'General' }, action: 'none' },
          { id: 'cat_video', label: { th: 'ภาพ', en: 'Video' }, action: 'none' },
          { id: 'cat_audio', label: { th: 'เสียง', en: 'Audio' }, action: 'none' },
          { id: 'cat_resources', label: { th: 'แพ็กทรัพยากร', en: 'Global Resources' }, action: 'none' },
        ],
      },
      {
        id: 'content_panel',
        label: 'แผงตัวเลือกด้านขวา',
        labelI18n: { th: 'แผงตัวเลือกด้านขวา', en: 'Options Panel' },
        kind: 'panel',
        x: 35,
        y: 19,
        w: 61,
        h: 74,
        opacity: 0.94,
        visible: true,
        text: 'มุมมอง · ระยะการมองเห็น · ขนาด UI',
        sampleTextI18n: {
          th: 'มุมมอง · ระยะการมองเห็น · ขนาด UI',
          en: 'FOV · Render Distance · UI Scale',
        },
      },
    ],
  },
  {
    id: 'hud_screen',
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
        label: 'ตัวละครมุมจอ',
        labelI18n: { th: 'ตัวละครมุมจอ', en: 'Corner Paper Doll' },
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
        text: 'Alex เข้าร่วมเกมแล้ว|ยินดีต้อนรับสู่ NomeDesu',
        sampleTextI18n: {
          th: 'Alex เข้าร่วมเกมแล้ว|ยินดีต้อนรับสู่ NomeDesu',
          en: 'Alex joined the game|Welcome to NomeDesu',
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
    id: 'pause_screen',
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
    id: 'inventory_screen',
    label: { th: 'กระเป๋า', en: 'Inventory Screen' },
    shortLabel: { th: 'กระเป๋า', en: 'Inventory' },
    description: {
      th: 'หน้ากระเป๋า สมุดสูตรคราฟต์ ชุดเกราะ และช่องเก็บไอเทม',
      en: 'Inventory screen with recipe book, armor slots, and crafting grid',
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
        label: 'แท็บหมวดหมู่ไอเทม',
        labelI18n: { th: 'แท็บหมวดหมู่ไอเทม', en: 'Item Category Tabs' },
        kind: 'badge',
        x: 6,
        y: 8,
        w: 40,
        h: 10,
        opacity: 0.95,
        visible: true,
        text: 'ก่อสร้าง · อุปกรณ์ · ไอเทม',
        sampleTextI18n: {
          th: 'ก่อสร้าง · อุปกรณ์ · ไอเทม',
          en: 'Construction · Equipment · Items',
        },
      },
      {
        id: 'recipe_book',
        label: 'สมุดสูตรคราฟต์',
        labelI18n: { th: 'สมุดสูตรคราฟต์', en: 'Recipe Book' },
        kind: 'grid',
        x: 6,
        y: 21,
        w: 40,
        h: 70,
        opacity: 0.94,
        visible: true,
        text: 'สมุดสูตรคราฟต์',
        sampleTextI18n: { th: 'สมุดสูตรคราฟต์', en: 'Recipe Book' },
      },
      {
        id: 'player_inventory',
        label: 'ช่องกระเป๋า & คราฟต์ 2x2',
        labelI18n: { th: 'ช่องกระเป๋า & คราฟต์ 2x2', en: 'Inventory & 2x2 Crafting' },
        kind: 'grid',
        x: 49,
        y: 12,
        w: 45,
        h: 79,
        opacity: 0.96,
        visible: true,
        text: 'ช่องเก็บไอเทม',
        sampleTextI18n: { th: 'ช่องเก็บไอเทม', en: 'Inventory Slots' },
      },
    ],
  },
  {
    id: 'chest_screen',
    label: { th: 'กล่องเก็บของ', en: 'Chest Screen' },
    shortLabel: { th: 'กล่อง', en: 'Chest' },
    description: {
      th: 'หน้าต่างกล่องเก็บของ ช่องด้านบน และช่องกระเป๋าด้านล่าง',
      en: 'Storage container screen with top chest grid and bottom player inventory',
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
        label: 'แถบชื่อกล่อง & ปุ่มปิด',
        labelI18n: { th: 'แถบชื่อกล่อง & ปุ่มปิด', en: 'Chest Header & Close' },
        kind: 'badge',
        x: 22,
        y: 8,
        w: 56,
        h: 10,
        opacity: 0.95,
        visible: true,
        text: 'กล่องเก็บของ',
        sampleTextI18n: { th: 'กล่องเก็บของ', en: 'Chest Storage' },
      },
      {
        id: 'chest_grid',
        label: 'ช่องไอเทมในกล่อง',
        labelI18n: { th: 'ช่องไอเทมในกล่อง', en: 'Chest Item Grid' },
        kind: 'grid',
        x: 22,
        y: 21,
        w: 56,
        h: 32,
        opacity: 0.95,
        visible: true,
        text: 'กล่อง (27 ช่อง)',
        sampleTextI18n: { th: 'กล่อง (27 ช่อง)', en: 'Chest (27 Slots)' },
      },
      {
        id: 'player_grid',
        label: 'ช่องกระเป๋าผู้เล่น',
        labelI18n: { th: 'ช่องกระเป๋าผู้เล่น', en: 'Player Inventory Grid' },
        kind: 'grid',
        x: 22,
        y: 56,
        w: 56,
        h: 35,
        opacity: 0.95,
        visible: true,
        text: 'กระเป๋าผู้เล่น',
        sampleTextI18n: { th: 'กระเป๋าผู้เล่น', en: 'Inventory' },
      },
    ],
  },
  {
    id: 'chat_screen',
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
        text: '[เซิร์ฟเวอร์] พร้อมใช้งาน|Steve: หวัดดี!|Alex: UI สวยมาก',
        sampleTextI18n: {
          th: '[เซิร์ฟเวอร์] พร้อมใช้งาน|Steve: หวัดดี!|Alex: UI สวยมาก',
          en: '[Server] Ready|Steve: Hello!|Alex: Nice NomeDesu UI',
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
        text: 'พิมพ์ข้อความหรือ /คำสั่ง...',
        sampleTextI18n: {
          th: 'พิมพ์ข้อความหรือ /คำสั่ง...',
          en: 'Type message or /command...',
        },
      },
    ],
  },
  {
    id: 'death_screen',
    label: { th: 'หน้าจอตาย', en: 'Death Screen' },
    shortLabel: { th: 'ตาย', en: 'Death' },
    description: {
      th: 'หน้าจอเมื่อผู้เล่นตาย แสดงหัวข้อ คะแนน และปุ่มเกิดใหม่',
      en: 'Screen shown on player death with title, score, and Respawn / Main Menu buttons',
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
        label: 'ข้อความตาย & คะแนน',
        labelI18n: { th: 'ข้อความตาย & คะแนน', en: 'Death Title & Score' },
        kind: 'title',
        x: 24,
        y: 22,
        w: 52,
        h: 22,
        opacity: 1,
        visible: true,
        text: 'คุณตายแล้ว!',
        sampleTextI18n: { th: 'คุณตายแล้ว!', en: 'You Died!' },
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
    label: { th: 'หน้าโหลดเข้าโลก', en: 'Loading Screen' },
    shortLabel: { th: 'โหลดโลก', en: 'Loading' },
    description: {
      th: 'หน้าโหลดเข้าโลกพร้อมแถบโหลดแอนิเมชันและข้อความทิป',
      en: 'World loading screen with animated progress bar and tip box',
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
        id: 'loading_title',
        label: 'หัวข้อกำลังโหลดโลก',
        labelI18n: { th: 'หัวข้อกำลังโหลดโลก', en: 'Loading Title' },
        kind: 'title',
        x: 25,
        y: 28,
        w: 50,
        h: 15,
        opacity: 1,
        visible: true,
        text: 'กำลังโหลดโลก...',
        sampleTextI18n: { th: 'กำลังโหลดโลก...', en: 'Loading World...' },
      },
      {
        id: 'progress_bar',
        label: 'แถบโหลดแอนิเมชัน',
        labelI18n: { th: 'แถบโหลดแอนิเมชัน', en: 'Animated Progress Bar' },
        kind: 'progress_bar',
        x: 22,
        y: 49,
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
        y: 66,
        w: 60,
        h: 13,
        opacity: 0.9,
        visible: true,
        text: 'ทิป: ลากปรับตำแหน่งชิ้นส่วนทุกหน้าด้วยเมาส์ใน PEADDED ได้เลย',
        sampleTextI18n: {
          th: 'ทิป: ลากปรับตำแหน่งชิ้นส่วนทุกหน้าด้วยเมาส์ใน PEADDED ได้เลย',
          en: 'Tip: Drag elements on any screen with your mouse in PEADDED',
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

export function getWidgetLocalizedText(
  screenId: GuiScreenId,
  widget: GuiWidgetLayout,
  lang: AppLanguage,
): string {
  const def = getWidgetDef(screenId, widget.id);
  const current = widget.text;
  if (!def?.sampleTextI18n) return current || getWidgetLocalizedLabel(screenId, widget, lang);
  // If text is untouched (matches default TH, default EN, or legacy v0.3.2 default), show active language sample text
  if (
    !current ||
    current === def.sampleTextI18n.th ||
    current === def.sampleTextI18n.en ||
    current === 'Tip: ขยับตำแหน่งองค์ประกอบทุกหน้าได้ด้วยเมาส์ใน PEADDED'
  ) {
    return pickText(lang, def.sampleTextI18n);
  }
  return current;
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
    color: def.color,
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
        // Hydrate buttons from legacy pipe-separated text if migrating from v0.3.2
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
