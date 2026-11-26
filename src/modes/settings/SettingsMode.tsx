import { useState } from 'react';
import { FolderOpen, Save } from 'lucide-react';
import { tr } from '../../shared/i18n';
import type {
  AIEffortLevel,
  AIProviderConfigPatch,
  AppLanguage,
  AppSettings,
  MinecraftInstallProfile,
} from '../../shared/types';

interface SettingsModeProps {
  section: 'settings' | 'help';
  lang: AppLanguage;
  version: string;
  settings: AppSettings;
  profiles: MinecraftInstallProfile[];
  onUpdateSettings: (patch: Partial<Omit<AppSettings, 'ai'>>) => Promise<void>;
  onUpdateAI: (patch: AIProviderConfigPatch) => Promise<void>;
  onToast: (msg: string) => void;
}

export function SettingsMode({
  section,
  lang,
  version,
  settings,
  profiles,
  onUpdateSettings,
  onUpdateAI,
  onToast,
}: SettingsModeProps) {
  const [profileName, setProfileName] = useState(settings.profile.name);
  const [profileRole, setProfileRole] = useState(settings.profile.role);
  const [agyPath, setAgyPath] = useState(settings.ai.antigravity.binaryPath);

  if (section === 'help') {
    return (
      <div className="page-wrap">
        <div className="page-header">
          <div>
            <h1 className="page-title">{tr(lang, 'คู่มือใช้งาน', 'Help Center')}</h1>
            <p className="page-sub">
              {tr(
                lang,
                `คู่มือการใช้งาน PEADDED v${version} · NomeDesu_UI Studio`,
                `Usage Guide for PEADDED v${version} · NomeDesu_UI Studio`,
              )}
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h2 className="card-title">
              {tr(
                lang,
                '1. สร้าง GUI ใส่วิดีโอ/GIF และอนิเมชัน Green Screen',
                '1. GUI Creator: Video/GIF & Green Screen FX',
              )}
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {tr(
                lang,
                'แก้ไขได้ครบ 10 หน้าจอ ลากย้าย-ย่อขยายด้วยเมาส์ ตั้งข้อความปุ่มและเลือกหน้าปลายทางในเกมได้ทุกปุ่ม อัปโหลดวิดีโอ (.mp4/.webm) หรือ GIF เป็นพื้นหลัง และใส่อนิเมชันเองได้โดยต้องใช้พื้นหลังสีเขียว (Green Screen #00FF00) เพื่อให้ระบบตัดพื้นหลังโปร่งใส',
                'Edit all 10 screens by mouse drag & resize, assign display text and in-game target screen per button, upload Video (.mp4/.webm) or GIF backgrounds, and add custom animations using a Green Screen (#00FF00) backdrop for chroma-key transparency.',
              )}
            </p>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h2 className="card-title">
              {tr(
                lang,
                '2. เปลี่ยนเพลงในเกม MCPE และรูปหน้าปกโปรเจกต์',
                '2. MCPE Music Studio & Custom Pack Images',
              )}
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {tr(
                lang,
                'ใช้สตูดิโอเพลง MCPE แทนที่เพลงไหนในเกมก็ได้ (เมนู โอเวอร์เวิลด์ ไบโอม เนเธอร์ ดิเอนด์ แผ่นเสียง) แปลงเป็น .ogg 44.1kHz อัตโนมัติ พร้อม Reset รายเพลง/ทั้งหมด + Undo และตั้งรูปหน้าปก (pack_icon.png) ได้ทั้งโปรเจกต์ GUI และเพลง',
                'Use MCPE Music Studio to replace any in-game track or disc with automatic 44.1kHz .ogg encoding, per-track & global Reset + Undo, and upload custom pack_icon.png images for both GUI and Music projects.',
              )}
            </p>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h2 className="card-title">
              {tr(lang, '3. การตรวจเช็ค Error และ Undo', '3. Error Checker & Auto-Fix Undo')}
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {tr(
                lang,
                'โหมดตรวจเช็ค Error สแกน JSON syntax, UUID ใน manifest.json, ไฟล์ที่หายใน _ui_defs.json, ช่วงค่าสีใน config.json และไฟล์เสียงที่ไม่ใช่ .ogg ก่อนกดแก้ทั้งหมดระบบจะขอยืนยันและสำรองไฟล์เดิมให้กด Undo ได้',
                'Error Checker validates JSON syntax, manifest UUIDs, missing _ui_defs.json files, config.json ranges, and non-.ogg audio. Fix All always asks for confirmation and creates backups for one-click Undo.',
              )}
            </p>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h2 className="card-title">
              {tr(lang, '4. การเชื่อมต่อผู้ช่วย AI และสลับภาษา TH/EN', '4. AI Agent & TH/EN Language Switch')}
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {tr(
                lang,
                'สลับแหล่ง AI ได้ระหว่าง Antigravity ภายในเครื่อง (ตรวจจับ agy.exe อัตโนมัติ) หรือ API (เข้ารหัส Key เก็บในเครื่อง) และสลับภาษา TH ↔ EN ได้ทันทีจากแถบข้างหรือหน้าตั้งค่า',
                'Switch between Local Antigravity (auto-detects agy.exe) and external APIs (API Key encrypted locally). Switch between TH and EN anytime from the sidebar or Settings.',
              )}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const handleSaveProfile = async () => {
    await onUpdateSettings({
      profile: {
        ...settings.profile,
        name: profileName.trim() || 'Creator',
        role: profileRole.trim() || 'Pack Creator',
      },
    });
    onToast(tr(lang, 'บันทึกข้อมูลโปรไฟล์แล้ว', 'Profile saved'));
  };

  const handlePickCustomFolder = async () => {
    const picked = await window.peadded.pickMinecraftFolder();
    if (!picked) return;
    await onUpdateSettings({
      customMinecraftPath: picked,
      selectedProfileId: 'custom',
    });
    onToast(tr(lang, 'อัปเดตโฟลเดอร์ Minecraft แล้ว', 'Minecraft folder updated'));
  };

  const handleSaveAgyPath = async () => {
    await onUpdateAI({ antigravity: { binaryPath: agyPath } });
    onToast(tr(lang, 'บันทึกพาธ Antigravity แล้ว', 'Antigravity path saved'));
  };

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <h1 className="page-title">{tr(lang, 'ตั้งค่า', 'Settings')}</h1>
          <p className="page-sub">
            {tr(
              lang,
              `ตั้งค่าภาษา ธีม โฟลเดอร์ Minecraft โปรไฟล์ และแหล่ง AI (PEADDED v${version})`,
              `Configure language, theme, Minecraft folder, profile, and AI source (PEADDED v${version})`,
            )}
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 className="card-title">{tr(lang, 'โปรไฟล์ ภาษา และธีม', 'Profile, Language & Theme')}</h2>

          <div className="field">
            <label className="field-label">{tr(lang, 'ภาษาแอป (Language)', 'App Language')}</label>
            <select
              className="select"
              value={settings.language}
              onChange={(e) =>
                void onUpdateSettings({ language: e.target.value as AppLanguage })
              }
            >
              <option value="th">ภาษาไทย (TH)</option>
              <option value="en">English (EN)</option>
            </select>
          </div>

          <div className="field">
            <label className="field-label">{tr(lang, 'ชื่อผู้ใช้', 'Display Name')}</label>
            <input
              className="input"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
            />
          </div>

          <div className="field">
            <label className="field-label">{tr(lang, 'บทบาท / ป้ายกำกับ', 'Role / Label')}</label>
            <input
              className="input"
              value={profileRole}
              onChange={(e) => setProfileRole(e.target.value)}
            />
          </div>

          <div className="toggle-row">
            <span>{tr(lang, 'โหมดสีเข้ม (Dark Mode)', 'Dark Mode')}</span>
            <input
              type="checkbox"
              checked={settings.theme === 'dark'}
              onChange={(e) =>
                void onUpdateSettings({ theme: e.target.checked ? 'dark' : 'light' })
              }
            />
          </div>

          <div>
            <button type="button" className="btn btn-primary" onClick={() => void handleSaveProfile()}>
              <Save size={15} strokeWidth={1.75} />
              <span>{tr(lang, 'บันทึกโปรไฟล์', 'Save Profile')}</span>
            </button>
          </div>
        </section>

        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 className="card-title">{tr(lang, 'ปลายทาง Minecraft Bedrock', 'Minecraft Bedrock Destination')}</h2>

          <div className="field">
            <label className="field-label">{tr(lang, 'โปรไฟล์เกมที่ตรวจพบ', 'Detected Game Profile')}</label>
            <select
              className="select"
              value={settings.selectedProfileId}
              onChange={(e) => void onUpdateSettings({ selectedProfileId: e.target.value })}
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} {p.exists ? '' : tr(lang, '(ยังไม่พบโฟลเดอร์)', '(folder not found)')}
                </option>
              ))}
            </select>
          </div>

          <div className="toggle-row">
            <span>
              {tr(
                lang,
                'ติดตั้งลง development_resource_packs',
                'Install to development_resource_packs',
              )}
            </span>
            <input
              type="checkbox"
              checked={settings.useDevFolders}
              onChange={(e) => void onUpdateSettings({ useDevFolders: e.target.checked })}
            />
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={() => void handlePickCustomFolder()}>
              <FolderOpen size={15} strokeWidth={1.75} />
              <span>{tr(lang, 'เลือกโฟลเดอร์ com.mojang เอง', 'Browse com.mojang Folder')}</span>
            </button>
          </div>
        </section>
      </div>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 680 }}>
        <h2 className="card-title">{tr(lang, 'Antigravity ภายในเครื่อง & AI Effort', 'Local Antigravity & AI Effort')}</h2>
        <div className="field">
          <label className="field-label">
            <span>
              {tr(
                lang,
                'พาธไฟล์ agy.exe (เว้นว่างเพื่อให้ตรวจจับอัตโนมัติ)',
                'Path to agy.exe (leave blank for auto-detection)',
              )}
            </span>
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              value={agyPath}
              onChange={(e) => setAgyPath(e.target.value)}
              placeholder="C:\Users\...\AppData\Local\agy\bin\agy.exe"
            />
            <button type="button" className="btn btn-primary" onClick={() => void handleSaveAgyPath()}>
              {tr(lang, 'บันทึก', 'Save')}
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div className="field">
            <label className="field-label">
              {tr(lang, 'ระดับ Effort (Antigravity)', 'Effort Level (Antigravity)')}
            </label>
            <select
              className="select"
              value={settings.ai.antigravity.effort || ''}
              onChange={(e) =>
                void onUpdateAI({
                  antigravity: { effort: e.target.value as AIEffortLevel },
                })
              }
            >
              <option value="">{tr(lang, 'อัตโนมัติ (Auto)', 'Auto')}</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="xhigh">XHigh</option>
              <option value="max">Max</option>
            </select>
          </div>

          <div className="field">
            <label className="field-label">
              {tr(lang, 'ระดับ Effort (API)', 'Effort Level (API)')}
            </label>
            <select
              className="select"
              value={settings.ai.api.effort || ''}
              onChange={(e) =>
                void onUpdateAI({
                  api: { effort: e.target.value as AIEffortLevel },
                })
              }
            >
              <option value="">{tr(lang, 'อัตโนมัติ (Auto)', 'Auto')}</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="xhigh">XHigh</option>
            </select>
          </div>
        </div>
      </section>
    </div>
  );
}
