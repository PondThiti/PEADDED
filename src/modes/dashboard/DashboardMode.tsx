import {
  ArrowUpRight,
  Clock,
  Disc3,
  FolderKanban,
  Layers,
  Music,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { MODE_LABELS, pickText, tr } from '../../shared/i18n';
import type {
  ActivityItem,
  AppLanguage,
  DashboardStats,
  ModeId,
  UserProfile,
} from '../../shared/types';
import { formatRelativeTime } from '../../renderer/utils/format';
import { HeroAnimeBanner } from './HeroAnimeBanner';

interface DashboardModeProps {
  version: string;
  lang: AppLanguage;
  profile: UserProfile;
  stats: DashboardStats;
  activities: ActivityItem[];
  onNavigate: (mode: ModeId) => void;
}

const QUICK_LAUNCH: Array<{
  mode: ModeId;
  desc: { th: string; en: string };
  icon: typeof Layers;
}> = [
  {
    mode: 'gui_creator',
    desc: {
      th: 'แก้ GUI ครบ 10 หน้า ลากด้วยเมาส์ ใส่วิดีโอ/GIF อนิเมชัน Green Screen และตั้งหน้าปลายทางของปุ่ม',
      en: 'Edit all 10 screens by mouse, add Video/GIF backgrounds, Green Screen animations, and button targets.',
    },
    icon: Layers,
  },
  {
    mode: 'mcpe_music',
    desc: {
      th: 'แทนที่เพลงไหนในเกม MCPE ก็ได้ทันที พร้อมปุ่ม Reset รายเพลงและทั้งหมดกันพลาด',
      en: 'Replace any Minecraft Bedrock soundtrack or disc with per-track & global Reset + Undo.',
    },
    icon: Disc3,
  },
  {
    mode: 'music_editor',
    desc: {
      th: 'เลือกเปลี่ยนหรือไม่เปลี่ยนเพลงในโปรเจกต์ GUI ตัดช่วง ปรับ Loop และแปลงเป็น .ogg',
      en: 'Choose to replace or keep GUI project music, trim waveform, loop, and encode to .ogg.',
    },
    icon: Music,
  },
  {
    mode: 'error_checker',
    desc: {
      th: 'สแกน JSON UI, manifest และเสียง พร้อมขั้นตอนแก้และแก้ไขอัตโนมัติ',
      en: 'Scan JSON UI, manifest, and audio files with step-by-step fixes and Fix All + Undo.',
    },
    icon: ShieldAlert,
  },
];

export function DashboardMode({
  version,
  lang,
  profile,
  stats,
  activities,
  onNavigate,
}: DashboardModeProps) {
  return (
    <div className="page-wrap">
      <HeroAnimeBanner
        version={version}
        lang={lang}
        userName={profile.name}
        projectCount={stats.projectCount}
        onGetStarted={() => onNavigate('gui_creator')}
        onNavigate={onNavigate}
      />

      <section className="stats-grid" aria-label={tr(lang, 'สถิติโปรเจกต์', 'Project Statistics')}>
        <div className="stat-card blue">
          <div className="stat-icon-box">
            <FolderKanban size={16} strokeWidth={1.75} />
          </div>
          <div>
            <div className="stat-value">{stats.projectCount}</div>
            <div className="stat-label">{tr(lang, 'โปรเจกต์ทั้งหมด', 'Projects')}</div>
          </div>
        </div>

        <div className="stat-card green">
          <div className="stat-icon-box">
            <Layers size={16} strokeWidth={1.75} />
          </div>
          <div>
            <div className="stat-value">{stats.guiCreatedCount}</div>
            <div className="stat-label">{tr(lang, 'GUI ที่สร้าง', 'GUIs Created')}</div>
          </div>
        </div>

        <div className="stat-card yellow">
          <div className="stat-icon-box">
            <Music size={16} strokeWidth={1.75} />
          </div>
          <div>
            <div className="stat-value">{stats.musicEditedCount}</div>
            <div className="stat-label">{tr(lang, 'เพลงที่แก้', 'Tracks Edited')}</div>
          </div>
        </div>

        <div className="stat-card purple">
          <div className="stat-icon-box">
            <ShieldCheck size={16} strokeWidth={1.75} />
          </div>
          <div>
            <div className="stat-value">{stats.errorsFixedCount}</div>
            <div className="stat-label">{tr(lang, 'Error ที่แก้แล้ว', 'Errors Fixed')}</div>
          </div>
        </div>
      </section>

      <section className="dashboard-split">
        <div className="card">
          <div className="card-title-row">
            <h2 className="card-title">{tr(lang, 'ทางลัดโหมด', 'Quick Launch')}</h2>
            <span className="tag tag-neutral">{tr(lang, '4 โหมดหลัก', '4 Core Modes')}</span>
          </div>
          <div className="quick-launch-grid">
            {QUICK_LAUNCH.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.mode}
                  type="button"
                  className="launch-card"
                  onClick={() => onNavigate(item.mode)}
                >
                  <div className="launch-card-head">
                    <Icon size={18} strokeWidth={1.75} />
                    <ArrowUpRight size={15} strokeWidth={1.75} />
                  </div>
                  <div className="launch-card-title">{pickText(lang, MODE_LABELS[item.mode])}</div>
                  <div className="launch-card-desc">{pickText(lang, item.desc)}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="card">
          <div className="card-title-row">
            <h2 className="card-title">{tr(lang, 'กิจกรรมล่าสุด', 'Recent Activity')}</h2>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {tr(lang, `${activities.length} รายการ`, `${activities.length} items`)}
            </span>
          </div>

          {activities.length === 0 ? (
            <div className="empty-state">
              <Clock size={20} strokeWidth={1.75} />
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                {tr(lang, 'ยังไม่มีประวัติงาน', 'No activity yet')}
              </div>
              <div style={{ fontSize: 12 }}>
                {tr(
                  lang,
                  'เมื่อคุณสร้าง GUI แก้เพลง หรือถาม AI รายการจะแสดงที่นี่',
                  'Your GUI builds, music edits, and AI sessions will appear here.',
                )}
              </div>
            </div>
          ) : (
            <div className="activity-list">
              {activities.slice(0, 6).map((act) => (
                <div key={act.id} className="activity-row">
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {act.title}
                    </div>
                    <div
                      style={{
                        fontSize: 11.5,
                        color: 'var(--text-secondary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {act.detail}
                    </div>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-end',
                      gap: 4,
                      flexShrink: 0,
                    }}
                  >
                    {act.aiTag && (
                      <span
                        className={`tag ${
                          act.aiTag === 'Antigravity'
                            ? 'tag-success'
                            : act.aiTag === 'API'
                              ? 'tag-accent'
                              : 'tag-neutral'
                        }`}
                      >
                        {act.aiTag === 'Local' ? tr(lang, 'ในเครื่อง', 'Local') : act.aiTag}
                      </span>
                    )}
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {formatRelativeTime(act.timestamp, lang)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
