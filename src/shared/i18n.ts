import type { AnimePresetId, AppLanguage, ModeId } from './types';

export interface BilingualText {
  th: string;
  en: string;
}

export function tr(lang: AppLanguage, th: string, en: string): string {
  return lang === 'en' ? en : th;
}

export function pickText(lang: AppLanguage, text: BilingualText): string {
  return lang === 'en' ? text.en : text.th;
}

export const MODE_LABELS: Record<ModeId, BilingualText> = {
  dashboard: { th: 'หน้าหลัก', en: 'Dashboard' },
  projects: { th: 'คลัง & โปรเจกต์', en: 'Assets / Projects' },
  gui_creator: { th: 'สร้าง GUI', en: 'GUI Creator' },
  music_editor: { th: 'แต่งเพลงโปรเจกต์', en: 'Music Editor' },
  mcpe_music: { th: 'สตูดิโอเพลง MCPE', en: 'MCPE Music Studio' },
  error_checker: { th: 'ตรวจเช็ค Error', en: 'Error Checker' },
  ai_agent: { th: 'ผู้ช่วย AI', en: 'AI Agent' },
  settings: { th: 'ตั้งค่า', en: 'Settings' },
  help: { th: 'คู่มือใช้งาน', en: 'Help Center' },
};

export const ANIME_PRESET_META: Array<{
  id: AnimePresetId;
  label: BilingualText;
  dot: string;
}> = [
  { id: 'sakura_drift', label: { th: 'ซากุระปลิว', en: 'Sakura Drift' }, dot: '#f4a7c1' },
  { id: 'night_sky', label: { th: 'ท้องฟ้ายามค่ำ', en: 'Night Sky' }, dot: '#93c5fd' },
  { id: 'amber_dusk', label: { th: 'แสงเย็นสีอำพัน', en: 'Amber Dusk' }, dot: '#f6b974' },
  { id: 'snow_petals', label: { th: 'เกล็ดหิมะ', en: 'Snow Petals' }, dot: '#dbeafe' },
  { id: 'static_custom', label: { th: 'ภาพนิ่ง / สื่อเอง', en: 'Static / Custom' }, dot: '#94a3b8' },
];

export function getPresetLabel(lang: AppLanguage, preset: AnimePresetId): string {
  const found = ANIME_PRESET_META.find((p) => p.id === preset);
  return found ? pickText(lang, found.label) : preset;
}
