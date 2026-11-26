import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  FileCode2,
  FileDiff,
  FilePlus2,
  FileText,
  FileX2,
  FolderOpen,
  Gauge,
  Loader2,
  Music,
  Paperclip,
  Plus,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Trash2,
  Undo2,
  X,
  XCircle,
} from 'lucide-react';
import { tr } from '../shared/i18n';
import type {
  AIEffortLevel,
  AIModelOption,
  AIProposedFileEdit,
  AIProviderConfig,
  AIProviderConfigPatch,
  AIProviderId,
  AIStatus,
  AppLanguage,
  ChatAttachment,
  ChatMessage,
} from '../shared/types';

export interface AiChatPanelProps {
  variant: 'drawer' | 'full';
  lang: AppLanguage;
  open?: boolean;
  config: AIProviderConfig;
  status: AIStatus | null;
  testing: boolean;
  sending: boolean;
  applyingEditMsgId: string | null;
  messages: ChatMessage[];
  attachments: ChatAttachment[];
  draft: string;
  targetDir: string | null;
  targetLabel: string | null;
  onDraftChange: (v: string) => void;
  onClose?: () => void;
  onUpdateConfig: (patch: AIProviderConfigPatch) => Promise<void>;
  onTestConnection: (provider: AIProviderId) => Promise<void>;
  onPickTargetFolder: () => Promise<void>;
  onPickAttachments: () => Promise<void>;
  onRemoveAttachment: (id: string) => void;
  onSend: (overridePrompt?: string) => Promise<void>;
  onApplyEdits: (messageId: string, selectedEditIds: string[]) => Promise<void>;
  onDeclineEdits: (messageId: string) => void;
  onUndoEdits: (messageId: string) => Promise<void>;
  onClearMessages: () => void;
}

const API_PRESETS: Array<{ label: string; baseUrl: string; model: string }> = [
  {
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-2.5-flash',
  },
  {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
  {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'google/gemini-2.5-flash',
  },
  {
    label: 'Ollama',
    baseUrl: 'http://127.0.0.1:11434/v1',
    model: 'llama3.2',
  },
];

const API_POPULAR_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  'gpt-4o-mini',
  'gpt-4.1',
  'o4-mini',
  'claude-sonnet-4-5',
  'llama3.2',
];

const FALLBACK_AGY_MODELS: AIModelOption[] = [
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon', efforts: ['low', 'medium', 'high', 'xhigh'] },
  { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon', efforts: ['low', 'medium', 'high'] },
  { id: 'gemini-4-argon', label: 'Gemini 4 Argon', efforts: ['low', 'medium', 'high'] },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', efforts: ['low', 'medium', 'high', 'xhigh'] },
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash', efforts: ['low', 'medium', 'high'] },
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5', efforts: ['low', 'medium', 'high'] },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', efforts: ['low', 'medium', 'high'] },
  { id: 'gpt-oss-120b', label: 'GPT-OSS 120B', efforts: ['medium'] },
  { id: 'gemini-pro-orchestrator-neon', label: 'Orchestrator (Neon)', efforts: [] },
];

const ALL_EFFORTS: Array<{ value: AIEffortLevel; label: string; thLabel: string }> = [
  { value: '', label: 'Auto', thLabel: 'อัตโนมัติ (Auto)' },
  { value: 'low', label: 'Low', thLabel: 'Low (เร็ว)' },
  { value: 'medium', label: 'Medium', thLabel: 'Medium (สมดุล)' },
  { value: 'high', label: 'High', thLabel: 'High (ละเอียด)' },
  { value: 'xhigh', label: 'XHigh', thLabel: 'XHigh (ลึกพิเศษ)' },
  { value: 'max', label: 'Max', thLabel: 'Max (สูงสุด)' },
];

const EFFORT_SUFFIX_RE = /-(low|medium|high|xhigh|max)$/i;

interface DiffLine {
  kind: 'same' | 'add' | 'del';
  text: string;
}

function buildCompactDiff(beforeText: string, afterText: string, action: 'write' | 'delete'): DiffLine[] {
  const beforeLines = beforeText ? beforeText.split(/\r?\n/) : [];
  const afterLines = action === 'delete' ? [] : afterText.split(/\r?\n/);

  if (action === 'delete') {
    return beforeLines.slice(0, 40).map((text) => ({ kind: 'del', text }));
  }
  if (beforeLines.length === 0) {
    return afterLines.slice(0, 50).map((text) => ({ kind: 'add', text }));
  }

  // Simple line-level LCS diff for concise previews (capped for large files)
  if (beforeLines.length > 250 || afterLines.length > 250) {
    const preview: DiffLine[] = [];
    const maxLen = Math.min(Math.max(beforeLines.length, afterLines.length), 60);
    for (let i = 0; i < maxLen; i++) {
      if (beforeLines[i] === afterLines[i]) {
        if (beforeLines[i] !== undefined) preview.push({ kind: 'same', text: beforeLines[i] });
      } else {
        if (beforeLines[i] !== undefined) preview.push({ kind: 'del', text: beforeLines[i] });
        if (afterLines[i] !== undefined) preview.push({ kind: 'add', text: afterLines[i] });
      }
    }
    return preview.slice(0, 80);
  }

  const m = beforeLines.length;
  const n = afterLines.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] =
        beforeLines[i] === afterLines[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const full: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (beforeLines[i] === afterLines[j]) {
      full.push({ kind: 'same', text: beforeLines[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      full.push({ kind: 'del', text: beforeLines[i] });
      i++;
    } else {
      full.push({ kind: 'add', text: afterLines[j] });
      j++;
    }
  }
  while (i < m) full.push({ kind: 'del', text: beforeLines[i++] });
  while (j < n) full.push({ kind: 'add', text: afterLines[j++] });

  // Show only changed lines + 1 line of surrounding context
  const changedIndices = new Set<number>();
  full.forEach((line, idx) => {
    if (line.kind !== 'same') {
      changedIndices.add(idx - 1);
      changedIndices.add(idx);
      changedIndices.add(idx + 1);
    }
  });
  const compact = full.filter((_, idx) => changedIndices.has(idx));
  return (compact.length > 0 ? compact : full).slice(0, 80);
}

interface EditProposalCardProps {
  lang: AppLanguage;
  msg: ChatMessage;
  applying: boolean;
  onApply: (selectedIds: string[]) => void;
  onDecline: () => void;
  onUndo: () => void;
}

function EditProposalCard({
  lang,
  msg,
  applying,
  onApply,
  onDecline,
  onUndo,
}: EditProposalCardProps) {
  const edits = msg.proposedEdits || [];
  const [selectedIds, setSelectedIds] = useState<string[]>(() => edits.map((e) => e.id));
  const [expandedDiffId, setExpandedDiffId] = useState<string | null>(edits[0]?.id ?? null);

  useEffect(() => {
    setSelectedIds(edits.map((e) => e.id));
  }, [msg.id]);

  const status = msg.editStatus || 'pending';
  const toggleEdit = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const renderFileActionBadge = (edit: AIProposedFileEdit) => {
    if (edit.action === 'delete') {
      return (
        <span className="tag tag-error">
          <FileX2 size={11} strokeWidth={1.75} />
          {tr(lang, 'ลบไฟล์', 'Delete')}
        </span>
      );
    }
    if (!edit.existedBefore) {
      return (
        <span className="tag tag-success">
          <FilePlus2 size={11} strokeWidth={1.75} />
          {tr(lang, 'สร้างใหม่', 'Create')}
        </span>
      );
    }
    return (
      <span className="tag tag-accent">
        <FileDiff size={11} strokeWidth={1.75} />
        {tr(lang, 'แก้ไข', 'Edit')}
      </span>
    );
  };

  return (
    <div className={`ai-edit-card status-${status}`}>
      <div className="ai-edit-card-head">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
            <FileDiff size={14} strokeWidth={1.9} />
            <span>
              {status === 'pending'
                ? tr(
                    lang,
                    `AI เสนอแก้ไข ${edits.length} ไฟล์ — ต้องการให้แก้เลยไหม?`,
                    `AI wants to edit ${edits.length} file(s) — Apply now?`,
                  )
                : status === 'applied'
                  ? tr(
                      lang,
                      `แก้ไขไฟล์เรียบร้อยแล้ว (${msg.editAppliedFiles?.length ?? edits.length} ไฟล์)`,
                      `Applied edits (${msg.editAppliedFiles?.length ?? edits.length} file(s))`,
                    )
                  : status === 'undone'
                    ? tr(lang, 'ย้อนกลับไฟล์เดิมแล้ว', 'Changes reverted to backup')
                    : tr(lang, 'ยกเลิกการแก้ไขไฟล์แล้ว', 'File edits declined')}
            </span>
          </div>
          {msg.editTargetLabel && (
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {tr(lang, 'โฟลเดอร์ปลายทาง', 'Target folder')}: {msg.editTargetLabel}
            </div>
          )}
        </div>
      </div>

      <div className="ai-edit-file-list">
        {edits.map((edit) => {
          const isChecked = selectedIds.includes(edit.id);
          const isExpanded = expandedDiffId === edit.id;
          const diffLines = isExpanded
            ? buildCompactDiff(edit.originalContent || '', edit.content, edit.action)
            : [];

          return (
            <div key={edit.id} className="ai-edit-file-item">
              <div className="ai-edit-file-row">
                <label className="ai-edit-file-check">
                  {status === 'pending' && (
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleEdit(edit.id)}
                    />
                  )}
                  {renderFileActionBadge(edit)}
                  <span className="ai-edit-file-path" title={edit.relPath}>
                    {edit.relPath}
                  </span>
                </label>

                <button
                  type="button"
                  className="shortcut-chip"
                  style={{ height: 22, padding: '0 7px', fontSize: 10.5 }}
                  onClick={() => setExpandedDiffId(isExpanded ? null : edit.id)}
                >
                  {isExpanded ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
                  <span>{tr(lang, 'ดู Diff', 'Diff')}</span>
                </button>
              </div>

              {edit.summary && (
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', paddingLeft: 2 }}>
                  {edit.summary}
                </div>
              )}

              {isExpanded && (
                <div className="ai-diff-box">
                  {diffLines.length === 0 ? (
                    <div className="ai-diff-line same">
                      {tr(lang, '(ไม่มีความเปลี่ยนแปลง)', '(No changes)')}
                    </div>
                  ) : (
                    diffLines.map((line, idx) => (
                      <div key={idx} className={`ai-diff-line ${line.kind}`}>
                        <span className="ai-diff-sign">
                          {line.kind === 'add' ? '+' : line.kind === 'del' ? '-' : ' '}
                        </span>
                        <span>{line.text || ' '}</span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {status === 'pending' && (
        <div className="ai-edit-actions">
          <button
            type="button"
            className="btn btn-sm"
            disabled={applying}
            onClick={onDecline}
          >
            <X size={13} strokeWidth={1.75} />
            <span>{tr(lang, 'ไม่แก้', 'Cancel')}</span>
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={applying || selectedIds.length === 0}
            onClick={() => onApply(selectedIds)}
          >
            {applying ? (
              <Loader2 size={13} strokeWidth={1.75} className="spin" />
            ) : (
              <Check size={13} strokeWidth={2} />
            )}
            <span>
              {tr(
                lang,
                `แก้ไฟล์เลย (${selectedIds.length} ไฟล์)`,
                `Apply Changes (${selectedIds.length})`,
              )}
            </span>
          </button>
        </div>
      )}

      {status === 'applied' && msg.editUndoId && (
        <div className="ai-edit-actions">
          <button
            type="button"
            className="btn btn-sm"
            disabled={applying}
            onClick={onUndo}
          >
            <Undo2 size={13} strokeWidth={1.75} />
            <span>{tr(lang, 'ย้อนกลับไฟล์เดิม (Undo)', 'Undo Changes')}</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function AiChatPanel({
  variant,
  lang,
  open = true,
  config,
  status,
  testing,
  sending,
  applyingEditMsgId,
  messages,
  attachments,
  draft,
  targetDir,
  targetLabel,
  onDraftChange,
  onClose,
  onUpdateConfig,
  onTestConnection,
  onPickTargetFolder,
  onPickAttachments,
  onRemoveAttachment,
  onSend,
  onApplyEdits,
  onDeclineEdits,
  onUndoEdits,
  onClearMessages,
}: AiChatPanelProps) {
  const [showConfigForm, setShowConfigForm] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [baseUrlInput, setBaseUrlInput] = useState(config.api.baseUrl);
  const [modelInput, setModelInput] = useState(config.api.model);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setBaseUrlInput(config.api.baseUrl);
    setModelInput(config.api.model);
  }, [config.api.baseUrl, config.api.model]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const shortcuts = [
    {
      label: tr(lang, 'ตรวจ Error ให้', 'Check Errors'),
      prompt: tr(
        lang,
        'ช่วยตรวจไฟล์ในโปรเจกต์ปัจจุบัน ถ้าพบ Error ให้เสนอแก้ไฟล์ให้พร้อมถามยืนยันก่อนแก้',
        'Inspect the current project files. If you find errors, propose direct file fixes and ask before applying.',
      ),
    },
    {
      label: tr(lang, 'แก้ manifest.json', 'Fix manifest.json'),
      prompt: tr(
        lang,
        'ช่วยตรวจและปรับปรุง manifest.json ให้ถูกต้องตามมาตรฐาน Minecraft Bedrock v2 พร้อมเสนอแก้ไฟล์ให้เลย',
        'Check and fix manifest.json to meet Minecraft Bedrock v2 standards and propose the file edit.',
      ),
    },
    {
      label: tr(lang, 'ช่วยปรับแต่ง GUI', 'Tune GUI'),
      prompt: tr(
        lang,
        'แนะนำการตั้งค่า NomeDesu_UI (พื้นหลังวิดีโอ/GIF อนิเมชัน Green Screen และปุ่มหน้าแรก) ให้ลื่นและขนาดไฟล์เล็ก',
        'Suggest optimal NomeDesu_UI settings (video/GIF background, Green Screen animation, and button routing) for smooth FPS and small pack size.',
      ),
    },
    {
      label: tr(lang, 'ช่วยเรื่องเพลง .ogg', 'Music Tips'),
      prompt: tr(
        lang,
        'ตรวจ sounds/sound_definitions.json และแนะนำการเตรียมไฟล์เพลง .ogg ให้ลูปเนียนและไม่กินแรม',
        'Check sounds/sound_definitions.json and recommend best practices for smooth, low-memory .ogg loops.',
      ),
    },
  ];

  const activeProvider = config.activeProvider;
  const activeStatus = status?.provider === activeProvider ? status : null;
  const connected = activeStatus ? activeStatus.connected : false;
  const statusLabel = activeStatus
    ? activeStatus.statusText
    : activeProvider === 'antigravity'
      ? tr(lang, 'กำลังตรวจ...', 'Checking...')
      : config.api.hasKey
        ? tr(lang, 'บันทึกคีย์แล้ว', 'Key saved')
        : tr(lang, 'ยังไม่ได้ตั้งค่า', 'Not configured');

  // Resolve available Antigravity models & efforts cleanly
  const agyModels: AIModelOption[] =
    activeProvider === 'antigravity' && activeStatus?.models && activeStatus.models.length > 0
      ? activeStatus.models
      : FALLBACK_AGY_MODELS;

  const rawAgyModel = config.antigravity.model.trim();
  const normalizedAgyModel = rawAgyModel.replace(EFFORT_SUFFIX_RE, '');
  const matchedAgyModel = agyModels.find(
    (m) =>
      m.id.toLowerCase() === rawAgyModel.toLowerCase() ||
      m.id.toLowerCase() === normalizedAgyModel.toLowerCase(),
  );
  const selectedAgyModelValue = matchedAgyModel ? matchedAgyModel.id : rawAgyModel;
  const agySupportedEfforts = matchedAgyModel?.efforts;
  const agyEffortUnsupported =
    activeProvider === 'antigravity' &&
    Array.isArray(agySupportedEfforts) &&
    agySupportedEfforts.length === 0;

  const visibleEffortOptions =
    activeProvider === 'antigravity'
      ? ALL_EFFORTS.filter(
          (opt) =>
            opt.value === '' ||
            !agySupportedEfforts ||
            agySupportedEfforts.includes(opt.value),
        )
      : ALL_EFFORTS.filter((opt) => opt.value !== 'max');

  const currentEffort: AIEffortLevel =
    activeProvider === 'antigravity'
      ? agyEffortUnsupported
        ? ''
        : config.antigravity.effort || ''
      : config.api.effort || '';

  const apiServerModels =
    activeProvider === 'api' && activeStatus?.models && activeStatus.models.length > 0
      ? activeStatus.models
      : [];

  const savePendingApiEditsIfNeeded = async () => {
    const dirty =
      apiKeyInput.trim().length > 0 ||
      baseUrlInput.trim() !== config.api.baseUrl.trim() ||
      modelInput.trim() !== config.api.model.trim();
    if (!dirty) return;
    await onUpdateConfig({
      api: {
        baseUrl: baseUrlInput,
        model: modelInput,
        ...(apiKeyInput.trim() ? { apiKey: apiKeyInput.trim() } : {}),
      },
    });
    setApiKeyInput('');
  };

  const handleSaveApiConfig = async () => {
    await onUpdateConfig({
      api: {
        baseUrl: baseUrlInput,
        model: modelInput,
        ...(apiKeyInput.trim() ? { apiKey: apiKeyInput.trim() } : {}),
      },
    });
    setApiKeyInput('');
    await onTestConnection('api');
  };

  const handleTestClick = async () => {
    if (activeProvider === 'api') {
      await savePendingApiEditsIfNeeded();
    }
    await onTestConnection(activeProvider);
  };

  const handleChangeModelQuick = async (nextModel: string) => {
    if (activeProvider === 'antigravity') {
      const nextMeta = agyModels.find((m) => m.id === nextModel);
      let nextEffort: AIEffortLevel = config.antigravity.effort || '';
      if (nextMeta && Array.isArray(nextMeta.efforts)) {
        if (nextMeta.efforts.length === 0) {
          nextEffort = '';
        } else if (nextEffort && !nextMeta.efforts.includes(nextEffort)) {
          nextEffort = nextMeta.efforts[nextMeta.efforts.length - 1] || '';
        }
      }
      await onUpdateConfig({
        antigravity: { model: nextModel, effort: nextEffort },
      });
    } else {
      setModelInput(nextModel);
      await onUpdateConfig({ api: { model: nextModel } });
    }
  };

  const handleChangeEffortQuick = async (nextEffort: AIEffortLevel) => {
    if (activeProvider === 'antigravity') {
      await onUpdateConfig({
        antigravity: {
          model: selectedAgyModelValue,
          effort: nextEffort,
        },
      });
    } else {
      await onUpdateConfig({ api: { effort: nextEffort } });
    }
  };

  const renderAttachmentIcon = (kind: ChatAttachment['kind']) => {
    if (kind === 'audio') return <Music size={12} strokeWidth={1.75} />;
    if (kind === 'log') return <FileText size={12} strokeWidth={1.75} />;
    return <FileCode2 size={12} strokeWidth={1.75} />;
  };

  const inner = (
    <div className={variant === 'drawer' ? 'ai-panel-inner' : 'ai-panel-full'}>
      <div className="ai-panel-head">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <span style={{ fontSize: 15, fontWeight: 700, flexShrink: 0 }}>
              {tr(lang, 'ผู้ช่วย AI', 'AI Agent')}
            </span>
            <span
              className={`tag ${connected ? 'tag-success' : 'tag-error'}`}
              style={{ maxWidth: 205, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              title={statusLabel}
            >
              {connected ? (
                <CheckCircle2 size={12} strokeWidth={1.75} />
              ) : (
                <XCircle size={12} strokeWidth={1.75} />
              )}
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{statusLabel}</span>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
            {messages.length > 0 && (
              <button
                type="button"
                className="icon-btn-plain"
                onClick={onClearMessages}
                title={tr(lang, 'ล้างข้อความ', 'Clear chat')}
              >
                <Trash2 size={15} strokeWidth={1.75} />
              </button>
            )}
            <button
              type="button"
              className="icon-btn-plain"
              onClick={() => setShowConfigForm((v) => !v)}
              title={tr(lang, 'ตั้งค่าแหล่ง AI', 'Configure AI source')}
            >
              <SlidersHorizontal size={15} strokeWidth={1.75} />
            </button>
            {variant === 'drawer' && onClose && (
              <button
                type="button"
                className="icon-btn-plain"
                onClick={onClose}
                title={tr(lang, 'ปิดแผง AI', 'Close panel')}
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>

        {/* Row 1: Provider + Test */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select
            className="select"
            value={activeProvider}
            onChange={(e) => {
              const next = e.target.value as AIProviderId;
              void onUpdateConfig({ activeProvider: next });
            }}
            style={{ flex: 1 }}
          >
            <option value="antigravity">
              {tr(lang, 'Antigravity ภายในเครื่อง', 'Local Antigravity')}
            </option>
            <option value="api">
              {tr(lang, 'API (กำหนด Key / โมเดล / URL)', 'API (Key / Model / Base URL)')}
            </option>
          </select>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => void handleTestClick()}
            disabled={testing}
            style={{ height: 36 }}
          >
            {testing ? (
              <Loader2 size={14} strokeWidth={1.75} className="spin" />
            ) : (
              <RefreshCw size={14} strokeWidth={1.75} />
            )}
            <span>{tr(lang, 'ทดสอบ', 'Test')}</span>
          </button>
        </div>

        {/* Row 2: Always-accessible Model & Effort Controls */}
        <div className="ai-quick-controls">
          <div className="ai-quick-field">
            <label className="ai-quick-label">
              <Cpu size={11} strokeWidth={1.8} />
              <span>{tr(lang, 'โมเดล (Model)', 'Model')}</span>
            </label>
            {activeProvider === 'antigravity' ? (
              <select
                className="select ai-quick-select"
                value={selectedAgyModelValue}
                onChange={(e) => void handleChangeModelQuick(e.target.value)}
              >
                <option value="">{tr(lang, 'ค่าเริ่มต้นของเครื่อง', 'System Default')}</option>
                {selectedAgyModelValue &&
                  !agyModels.some((m) => m.id === selectedAgyModelValue) && (
                    <option value={selectedAgyModelValue}>{selectedAgyModelValue}</option>
                  )}
                {agyModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            ) : apiServerModels.length > 0 ? (
              <select
                className="select ai-quick-select"
                value={modelInput}
                onChange={(e) => void handleChangeModelQuick(e.target.value)}
              >
                {modelInput && !apiServerModels.some((m) => m.id === modelInput) && (
                  <option value={modelInput}>{modelInput}</option>
                )}
                {apiServerModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            ) : (
              <>
                <input
                  className="input ai-quick-select"
                  list="peadded-api-models"
                  value={modelInput}
                  onChange={(e) => setModelInput(e.target.value)}
                  onBlur={() => {
                    if (modelInput.trim() !== config.api.model.trim()) {
                      void onUpdateConfig({ api: { model: modelInput } });
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && modelInput.trim() !== config.api.model.trim()) {
                      void onUpdateConfig({ api: { model: modelInput } });
                    }
                  }}
                  placeholder="gemini-2.5-flash"
                />
                <datalist id="peadded-api-models">
                  {API_POPULAR_MODELS.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </>
            )}
          </div>

          <div className="ai-quick-field" style={{ flex: '0 0 128px' }}>
            <label className="ai-quick-label">
              <Gauge size={11} strokeWidth={1.8} />
              <span>Effort</span>
            </label>
            <select
              className="select ai-quick-select"
              value={currentEffort}
              disabled={agyEffortUnsupported}
              title={
                agyEffortUnsupported
                  ? tr(lang, 'โมเดลนี้ไม่รองรับการปรับ Effort', 'This model does not support custom effort')
                  : tr(lang, 'ระดับความลึกในการคิดของ AI', 'Reasoning effort level')
              }
              onChange={(e) => void handleChangeEffortQuick(e.target.value as AIEffortLevel)}
            >
              {agyEffortUnsupported ? (
                <option value="">N/A</option>
              ) : (
                visibleEffortOptions.map((opt) => (
                  <option key={opt.value || 'auto'} value={opt.value}>
                    {lang === 'th' ? opt.thLabel : opt.label}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Row 3: Workspace Folder Bar for Direct File Editing */}
        <div className="ai-workspace-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <FolderOpen size={13} strokeWidth={1.75} style={{ flexShrink: 0, color: 'var(--accent)' }} />
            <span className="ai-workspace-text" title={targetDir || ''}>
              {targetDir
                ? tr(
                    lang,
                    `โฟลเดอร์แก้ไข: ${targetLabel || targetDir}`,
                    `Workspace: ${targetLabel || targetDir}`,
                  )
                : tr(
                    lang,
                    'ยังไม่เลือกโฟลเดอร์ (เลือกเพื่อให้ AI แก้ไฟล์ได้)',
                    'No folder selected (pick one for AI file edits)',
                  )}
            </span>
          </div>
          <button
            type="button"
            className="shortcut-chip"
            style={{ height: 24, padding: '0 8px', flexShrink: 0 }}
            onClick={() => void onPickTargetFolder()}
          >
            {tr(lang, 'เลือกโฟลเดอร์', 'Select Folder')}
          </button>
        </div>

        {(showConfigForm || !connected) && (
          <div className="ai-provider-config">
            {activeProvider === 'api' ? (
              <>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {API_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      className="shortcut-chip"
                      onClick={() => {
                        setBaseUrlInput(preset.baseUrl);
                        setModelInput(preset.model);
                      }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="field">
                  <label className="field-label">
                    <span>API Key</span>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {config.api.hasKey
                        ? tr(lang, 'เข้ารหัสเก็บในเครื่องแล้ว', 'Stored encrypted locally')
                        : tr(lang, 'ยังไม่บันทึก', 'Not saved')}
                    </span>
                  </label>
                  <input
                    type="password"
                    className="input"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder={
                      config.api.hasKey
                        ? tr(lang, '•••••••• (กรอกใหม่เพื่อเปลี่ยน)', '•••••••• (enter new key to replace)')
                        : 'AIza... / sk-...'
                    }
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div className="field">
                    <label className="field-label">{tr(lang, 'โมเดล', 'Model')}</label>
                    <input
                      className="input"
                      value={modelInput}
                      onChange={(e) => setModelInput(e.target.value)}
                      placeholder="gemini-2.5-flash"
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">Base URL</label>
                    <input
                      className="input"
                      value={baseUrlInput}
                      onChange={(e) => setBaseUrlInput(e.target.value)}
                      placeholder="https://api.openai.com/v1"
                    />
                  </div>
                </div>

                {activeStatus?.detail && (
                  <div
                    className={`ai-diag-box ${activeStatus.connected ? 'ok' : 'err'}`}
                    role="status"
                  >
                    {activeStatus.detail}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
                  {config.api.hasKey ? (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => void onUpdateConfig({ api: { clearKey: true } })}
                    >
                      {tr(lang, 'ลบคีย์', 'Clear Key')}
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={testing}
                    onClick={() => void handleSaveApiConfig()}
                  >
                    {tr(lang, 'บันทึกและทดสอบ', 'Save & Test')}
                  </button>
                </div>
              </>
            ) : (
              <div className={`ai-diag-box ${connected ? 'ok' : 'err'}`}>
                {activeStatus?.detail ||
                  tr(
                    lang,
                    'เชื่อมต่อผ่าน Antigravity CLI ที่ติดตั้งในเครื่อง — เปลี่ยน Model และ Effort ได้ทันทีจากด้านบน',
                    'Connected via local Antigravity CLI — switch Model & Effort directly above.',
                  )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="ai-shortcuts">
        {shortcuts.map((sc) => (
          <button
            key={sc.label}
            type="button"
            className="shortcut-chip"
            disabled={sending}
            onClick={() => void onSend(sc.prompt)}
          >
            {sc.label}
          </button>
        ))}
      </div>

      <div className="ai-messages" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="empty-state" style={{ marginTop: 24 }}>
            <Paperclip size={20} strokeWidth={1.75} />
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
              {tr(
                lang,
                'สั่งให้ AI ตรวจ/แก้ไขไฟล์แพ็กได้โดยตรง (ถามยืนยันก่อนแก้ทุกครั้ง)',
                'Ask AI to inspect & edit pack files directly (always confirms before writing)',
              )}
            </div>
            <div style={{ fontSize: 12 }}>
              {tr(
                lang,
                'เลือก Model กับ Effort ด้านบน หรือกดปุ่ม + ด้านล่างเพื่อแนบไฟล์ .json / .log / เพลง',
                'Choose Model & Effort above, or click + below to attach .json, .log, or audio files.',
              )}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`chat-bubble ${msg.role} ${msg.isError ? 'error' : ''}`}
            >
              {msg.attachments && msg.attachments.length > 0 && (
                <div className="att-list" style={{ marginBottom: 6 }}>
                  {msg.attachments.map((att) => (
                    <span
                      key={att.id}
                      className="att-chip"
                      style={{
                        background:
                          msg.role === 'user' ? 'rgba(255,255,255,0.16)' : 'var(--bg-surface)',
                        borderColor: 'transparent',
                        color: 'inherit',
                      }}
                    >
                      {renderAttachmentIcon(att.kind)}
                      <span>{att.name}</span>
                    </span>
                  ))}
                </div>
              )}

              <div>{msg.content}</div>

              {msg.proposedEdits && msg.proposedEdits.length > 0 && (
                <EditProposalCard
                  lang={lang}
                  msg={msg}
                  applying={applyingEditMsgId === msg.id}
                  onApply={(selectedIds) => void onApplyEdits(msg.id, selectedIds)}
                  onDecline={() => onDeclineEdits(msg.id)}
                  onUndo={() => void onUndoEdits(msg.id)}
                />
              )}

              {msg.role === 'assistant' && !msg.isError && (msg.modelUsed || msg.effortUsed) && (
                <div className="ai-msg-meta">
                  <span>{msg.provider === 'antigravity' ? 'Antigravity' : 'API'}</span>
                  {msg.modelUsed && <span>· {msg.modelUsed}</span>}
                  {msg.effortUsed && <span>· effort: {msg.effortUsed}</span>}
                </div>
              )}
            </div>
          ))
        )}

        {sending && (
          <div className="chat-bubble assistant" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Loader2 size={14} strokeWidth={1.75} className="spin" />
            <span>{tr(lang, 'กำลังวิเคราะห์และเตรียมคำตอบ...', 'Thinking...')}</span>
          </div>
        )}
      </div>

      <div className="ai-composer">
        {attachments.length > 0 && (
          <div className="att-list">
            {attachments.map((att) => (
              <span key={att.id} className="att-chip">
                {renderAttachmentIcon(att.kind)}
                <span>{att.name}</span>
                <button
                  type="button"
                  className="icon-btn-plain"
                  style={{ width: 16, height: 16 }}
                  onClick={() => onRemoveAttachment(att.id)}
                >
                  <X size={11} strokeWidth={1.75} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="composer-row">
          <button
            type="button"
            className="icon-btn"
            onClick={() => void onPickAttachments()}
            title={tr(lang, 'แนบไฟล์ UI / เพลง / Log Error', 'Attach UI / Audio / Error Log')}
            style={{ width: 38, height: 38 }}
          >
            <Plus size={17} strokeWidth={1.75} />
          </button>
          <textarea
            className="composer-input"
            rows={1}
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void onSend();
              }
            }}
            placeholder={tr(
              lang,
              'พิมพ์คำสั่งให้ AI ตอบหรือแก้ไขไฟล์...',
              'Ask AI or tell it which pack file to edit...',
            )}
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={sending || (!draft.trim() && attachments.length === 0)}
            onClick={() => void onSend()}
            style={{ height: 38, padding: '0 14px' }}
          >
            <Send size={15} strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </div>
  );

  if (variant === 'full') return inner;

  return <aside className={`ai-drawer ${open ? '' : 'closed'}`}>{inner}</aside>;
}
