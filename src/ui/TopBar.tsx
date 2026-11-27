import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Bot,
  History,
  MessageSquare,
  Minus,
  Search,
  Square,
  X,
} from 'lucide-react';
import { MODE_LABELS, pickText, tr } from '../shared/i18n';
import type {
  ActivityItem,
  AppLanguage,
  ChatMessage,
  ModeId,
  NotificationItem,
  ProjectRecord,
} from '../shared/types';
import { formatRelativeTime } from '../renderer/utils/format';

interface TopBarProps {
  lang: AppLanguage;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  projects: ProjectRecord[];
  activities: ActivityItem[];
  notifications: NotificationItem[];
  messages: ChatMessage[];
  aiPanelOpen: boolean;
  onToggleAiPanel: () => void;
  onNavigateMode: (mode: ModeId) => void;
  onOpenProject: (project: ProjectRecord) => void;
  onMarkNotificationsRead: () => void;
  onClearHistory: () => void;
}

const MODE_SEARCH_KEYWORDS: Array<{ id: ModeId; keywords: string }> = [
  { id: 'dashboard', keywords: 'หน้าหลัก สถิติ dashboard home stats' },
  { id: 'gui_creator', keywords: 'สร้าง gui grangglamtud nomedesu anime ธีม ลาก เมาส์ หน้าจอ hud video gif green screen button' },
  { id: 'music_editor', keywords: 'เพลง เสียง ogg mp3 wav waveform music โปรเจกต์ audio editor' },
  { id: 'mcpe_music', keywords: 'เปลี่ยนเพลงในเกม mcpe แผ่นเสียง nether reset รีเซ็ต disc studio' },
  { id: 'error_checker', keywords: 'ตรวจ error สแกน แก้ไข bug manifest checker scan fix' },
  { id: 'ai_agent', keywords: 'ai antigravity api แชท assistant chat' },
  { id: 'projects', keywords: 'โปรเจกต์ แพ็ก mcpack ไฟล์ คลัง assets addon icon' },
  { id: 'settings', keywords: 'ตั้งค่า minecraft ธีม api key ภาษา language settings' },
  { id: 'help', keywords: 'คู่มือ ช่วยเหลือ grangglamtud nomedesu help guide' },
];

export function TopBar({
  lang,
  searchQuery,
  onSearchChange,
  projects,
  activities,
  notifications,
  messages,
  aiPanelOpen,
  onToggleAiPanel,
  onNavigateMode,
  onOpenProject,
  onMarkNotificationsRead,
  onClearHistory,
}: TopBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [openPopover, setOpenPopover] = useState<'history' | 'messages' | 'notifications' | null>(
    null,
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      } else if (e.key === 'Escape') {
        setSearchFocused(false);
        setOpenPopover(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const q = searchQuery.trim().toLowerCase();

  const matchedModes = q
    ? MODE_SEARCH_KEYWORDS.filter((m) => {
        const lbl = MODE_LABELS[m.id];
        return (
          lbl.th.toLowerCase().includes(q) ||
          lbl.en.toLowerCase().includes(q) ||
          m.keywords.toLowerCase().includes(q)
        );
      })
    : [];
  const matchedProjects = q
    ? projects.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 5)
    : [];

  const togglePopover = (key: 'history' | 'messages' | 'notifications') => {
    setOpenPopover((prev) => {
      const next = prev === key ? null : key;
      if (next === 'notifications' && unreadCount > 0) {
        onMarkNotificationsRead();
      }
      return next;
    });
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="search-box">
          <Search size={15} strokeWidth={1.75} />
          <input
            ref={inputRef}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
            placeholder={tr(
              lang,
              'ค้นหาโหมด โปรเจกต์ หรือคำสั่ง...',
              'Search modes, projects, or actions...',
            )}
          />
          {searchQuery ? (
            <button
              type="button"
              className="icon-btn-plain"
              onClick={() => onSearchChange('')}
              style={{ width: 22, height: 22 }}
            >
              <X size={13} strokeWidth={1.75} />
            </button>
          ) : (
            <span className="kbd-hint">Ctrl+F</span>
          )}
        </div>

        {searchFocused && q.length > 0 && (
          <div className="search-dropdown">
            {matchedModes.length === 0 && matchedProjects.length === 0 ? (
              <div style={{ padding: '10px 12px', fontSize: 12, color: 'var(--text-muted)' }}>
                {tr(lang, `ไม่พบรายการที่ตรงกับ "${searchQuery}"`, `No matches for "${searchQuery}"`)}
              </div>
            ) : (
              <>
                {matchedModes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="search-result-item"
                    onMouseDown={() => {
                      onNavigateMode(m.id);
                      onSearchChange('');
                    }}
                  >
                    <span style={{ fontSize: 13, fontWeight: 500 }}>
                      {pickText(lang, MODE_LABELS[m.id])}
                    </span>
                    <span className="tag tag-neutral">{tr(lang, 'โหมด', 'Mode')}</span>
                  </button>
                ))}
                {matchedProjects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="search-result-item"
                    onMouseDown={() => {
                      onOpenProject(p);
                      onSearchChange('');
                    }}
                  >
                    <span style={{ fontSize: 13, fontWeight: 500 }}>{p.name}</span>
                    <span className="tag tag-accent">{tr(lang, 'โปรเจกต์', 'Project')}</span>
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      <div className="topbar-right">
        <div className="popover-anchor">
          <button
            type="button"
            className={`icon-btn ${openPopover === 'history' ? 'active' : ''}`}
            onClick={() => togglePopover('history')}
            title={tr(lang, 'ประวัติการใช้งาน', 'Activity History')}
          >
            <History size={16} strokeWidth={1.75} />
          </button>
          {openPopover === 'history' && (
            <div className="popover-card">
              <div className="popover-header">
                <span>{tr(lang, 'ประวัติล่าสุด', 'Recent History')}</span>
                {activities.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      onClearHistory();
                      setOpenPopover(null);
                    }}
                  >
                    {tr(lang, 'ล้าง', 'Clear')}
                  </button>
                )}
              </div>
              {activities.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '8px 0' }}>
                  {tr(lang, 'ยังไม่มีประวัติการทำงาน', 'No recent activity')}
                </div>
              ) : (
                activities.slice(0, 8).map((item) => (
                  <div key={item.id} className="popover-row">
                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>{item.title}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{item.detail}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {formatRelativeTime(item.timestamp, lang)}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="popover-anchor">
          <button
            type="button"
            className={`icon-btn ${openPopover === 'messages' ? 'active' : ''}`}
            onClick={() => togglePopover('messages')}
            title={tr(lang, 'ข้อความ AI ล่าสุด', 'Recent AI Messages')}
          >
            <MessageSquare size={16} strokeWidth={1.75} />
          </button>
          {openPopover === 'messages' && (
            <div className="popover-card">
              <div className="popover-header">
                <span>{tr(lang, 'ข้อความล่าสุด', 'Recent Messages')}</span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setOpenPopover(null);
                    if (!aiPanelOpen) onToggleAiPanel();
                  }}
                >
                  {tr(lang, 'เปิดแชท', 'Open Chat')}
                </button>
              </div>
              {messages.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '8px 0' }}>
                  {tr(lang, 'ยังไม่มีข้อความในรอบนี้', 'No messages in this session')}
                </div>
              ) : (
                messages.slice(-5).map((m) => (
                  <div key={m.id} className="popover-row">
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {m.role === 'user'
                        ? tr(lang, 'คุณ', 'You')
                        : m.provider === 'antigravity'
                          ? 'Antigravity'
                          : 'API'}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-primary)' }}>
                      {m.content.slice(0, 120)}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="popover-anchor">
          <button
            type="button"
            className={`icon-btn ${openPopover === 'notifications' ? 'active' : ''}`}
            onClick={() => togglePopover('notifications')}
            title={tr(lang, 'แจ้งเตือน', 'Notifications')}
          >
            <Bell size={16} strokeWidth={1.75} />
            {unreadCount > 0 && <span className="notif-dot" />}
          </button>
          {openPopover === 'notifications' && (
            <div className="popover-card">
              <div className="popover-header">
                <span>{tr(lang, 'การแจ้งเตือน', 'Notifications')}</span>
              </div>
              {notifications.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '8px 0' }}>
                  {tr(lang, 'ไม่มีการแจ้งเตือนใหม่', 'No notifications')}
                </div>
              ) : (
                notifications.slice(0, 8).map((n) => (
                  <div key={n.id} className="popover-row">
                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>{n.title}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{n.body}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {formatRelativeTime(n.timestamp, lang)}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          className="btn-ai-toggle"
          onClick={onToggleAiPanel}
          title={tr(lang, 'เปิด/ปิดแผงผู้ช่วย AI', 'Toggle AI Assistant panel')}
        >
          <Bot size={16} strokeWidth={1.75} />
          <span>{tr(lang, 'ผู้ช่วย AI', 'AI Assistant')}</span>
        </button>

        <div className="window-controls">
          <button
            type="button"
            className="icon-btn-plain"
            onClick={() => window.peadded.windowMinimize()}
            title={tr(lang, 'ย่อหน้าต่าง', 'Minimize')}
          >
            <Minus size={15} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className="icon-btn-plain"
            onClick={() => window.peadded.windowMaximize()}
            title={tr(lang, 'ขยาย/คืนขนาด', 'Maximize / Restore')}
          >
            <Square size={13} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className="icon-btn-plain danger"
            onClick={() => window.peadded.windowClose()}
            title={tr(lang, 'ปิดแอป', 'Close')}
          >
            <X size={15} strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </header>
  );
}
