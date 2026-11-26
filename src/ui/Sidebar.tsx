import {
  Bot,
  ChevronLeft,
  ChevronRight,
  Disc3,
  FolderKanban,
  Globe,
  HelpCircle,
  LayoutDashboard,
  Layers,
  LogOut,
  Moon,
  Music,
  Settings,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import { MODE_LABELS, pickText, tr } from '../shared/i18n';
import type { AppLanguage, ModeId, ThemeMode, UserProfile } from '../shared/types';

interface SidebarProps {
  version: string;
  activeMode: ModeId;
  collapsed: boolean;
  theme: ThemeMode;
  lang: AppLanguage;
  profile: UserProfile;
  totalErrors: number;
  onSelectMode: (mode: ModeId) => void;
  onToggleCollapse: () => void;
  onToggleTheme: () => void;
  onToggleLanguage: () => void;
  onSignOut: () => void;
}

const GROUPS: Array<{
  id: string;
  title: { th: string; en: string };
  short: { th: string; en: string };
  items: Array<{ id: ModeId; icon: typeof LayoutDashboard }>;
}> = [
  {
    id: 'general',
    title: { th: 'ทั่วไป', en: 'GENERAL' },
    short: { th: 'หลัก', en: 'GEN' },
    items: [
      { id: 'dashboard', icon: LayoutDashboard },
      { id: 'projects', icon: FolderKanban },
    ],
  },
  {
    id: 'tools',
    title: { th: 'เครื่องมือ', en: 'TOOLS' },
    short: { th: 'มือ', en: 'TLS' },
    items: [
      { id: 'gui_creator', icon: Layers },
      { id: 'music_editor', icon: Music },
      { id: 'mcpe_music', icon: Disc3 },
      { id: 'error_checker', icon: ShieldAlert },
      { id: 'ai_agent', icon: Bot },
    ],
  },
  {
    id: 'settings',
    title: { th: 'ตั้งค่า', en: 'SETTINGS' },
    short: { th: 'ตั้ง', en: 'SET' },
    items: [
      { id: 'settings', icon: Settings },
      { id: 'help', icon: HelpCircle },
    ],
  },
];

export function Sidebar({
  version,
  activeMode,
  collapsed,
  theme,
  lang,
  profile,
  totalErrors,
  onSelectMode,
  onToggleCollapse,
  onToggleTheme,
  onToggleLanguage,
  onSignOut,
}: SidebarProps) {
  const initial = (profile.name || 'P').trim().slice(0, 1).toUpperCase();

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        {!collapsed && (
          <div className="brand-mark">
            <div className="brand-logo">PE</div>
            <div className="brand-meta">
              <span className="brand-title">PEADDED</span>
              <span className="brand-ver">v{version}</span>
            </div>
          </div>
        )}
        <button
          type="button"
          className="icon-btn-plain"
          onClick={onToggleCollapse}
          title={
            collapsed
              ? tr(lang, 'ขยายแถบข้าง', 'Expand sidebar')
              : tr(lang, 'ย่อแถบข้าง', 'Collapse sidebar')
          }
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          {collapsed ? (
            <ChevronRight size={17} strokeWidth={1.75} />
          ) : (
            <ChevronLeft size={17} strokeWidth={1.75} />
          )}
        </button>
      </div>

      <nav className="sidebar-nav">
        {GROUPS.map((group) => (
          <div key={group.id} className="nav-group">
            <div className="nav-group-label">
              {collapsed ? pickText(lang, group.short) : pickText(lang, group.title)}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeMode === item.id;
              const label = pickText(lang, MODE_LABELS[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => onSelectMode(item.id)}
                  title={collapsed ? label : undefined}
                >
                  <Icon size={18} strokeWidth={1.75} />
                  {!collapsed && <span>{label}</span>}
                  {!collapsed && item.id === 'error_checker' && totalErrors > 0 && (
                    <span className="nav-badge">{totalErrors}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button
          type="button"
          className="theme-switch-row"
          onClick={onToggleLanguage}
          title={tr(lang, 'สลับภาษาเป็น English (EN)', 'Switch language to ภาษาไทย (TH)')}
        >
          <span className="theme-switch-label">
            <Globe size={16} strokeWidth={1.75} />
            {!collapsed && <span>{lang === 'th' ? 'ภาษาไทย' : 'English'}</span>}
          </span>
          {!collapsed && (
            <span className="lang-pill-badge">{lang === 'th' ? 'TH' : 'EN'}</span>
          )}
        </button>

        <button
          type="button"
          className="theme-switch-row"
          onClick={onToggleTheme}
          title={
            theme === 'dark'
              ? tr(lang, 'สลับเป็นโหมดสว่าง', 'Switch to Light Mode')
              : tr(lang, 'สลับเป็นโหมดมืด', 'Switch to Dark Mode')
          }
        >
          <span className="theme-switch-label">
            {theme === 'dark' ? (
              <Moon size={16} strokeWidth={1.75} />
            ) : (
              <Sun size={16} strokeWidth={1.75} />
            )}
            {!collapsed && (
              <span>
                {theme === 'dark'
                  ? tr(lang, 'โหมดมืด', 'Dark Mode')
                  : tr(lang, 'โหมดสว่าง', 'Light Mode')}
              </span>
            )}
          </span>
          {!collapsed && (
            <span className={`switch-track ${theme === 'dark' ? 'on' : ''}`}>
              <span className="switch-thumb" />
            </span>
          )}
        </button>

        <div className="profile-card" title={collapsed ? profile.name : undefined}>
          <div className="profile-avatar">{initial}</div>
          {!collapsed && (
            <div className="profile-info">
              <div className="profile-name">{profile.name}</div>
              <div className="profile-role">
                {profile.role === 'Pack Creator'
                  ? tr(lang, 'ผู้สร้างแพ็ก', 'Pack Creator')
                  : profile.role}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          className="btn-signout"
          onClick={onSignOut}
          title={tr(lang, 'ออกจากระบบ', 'Sign Out')}
        >
          <LogOut size={16} strokeWidth={1.75} />
          {!collapsed && <span>{tr(lang, 'ออกจากระบบ', 'Sign Out')}</span>}
        </button>
      </div>
    </aside>
  );
}
