import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { tr } from '../shared/i18n';
import type { AIEffortLevel, AIModelOption, AIStatus, AppLanguage } from '../shared/types';
import type {
  AIProvider,
  AIProviderChatInput,
  AIProviderChatResult,
  AntigravityRuntimeConfig,
} from './types';

type ConcreteEffort = Exclude<AIEffortLevel, ''>;

const EFFORT_ORDER: ConcreteEffort[] = ['low', 'medium', 'high', 'xhigh', 'max'];
const EFFORT_SUFFIX_RE = /-(low|medium|high|xhigh|max)$/i;
const LABEL_EFFORT_SUFFIX_RE = /\s*\((low|medium|high|xhigh|max)\)\s*$/i;
const MAX_CLI_PROMPT_CHARS = 24_000;

interface CachedModelsEntry {
  models: AIModelOption[];
  fetchedAt: number;
}

const modelCache = new Map<string, CachedModelsEntry>();
const MODEL_CACHE_TTL_MS = 5 * 60 * 1000;

function candidateAgyPaths(configuredPath: string): string[] {
  const localAppData =
    process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const candidates = [
    configuredPath.trim(),
    path.join(localAppData, 'agy', 'bin', 'agy.exe'),
    path.join(localAppData, 'Antigravity', 'bin', 'agy.exe'),
    path.join(os.homedir(), '.local', 'bin', 'agy.exe'),
    path.join(os.homedir(), '.local', 'bin', 'agy'),
  ].filter(Boolean);
  return Array.from(new Set(candidates));
}

function runCommand(
  command: string,
  args: string[],
  timeoutMs: number,
  options?: { stdinText?: string; cwd?: string },
): Promise<{ code: number; stdout: string; stderr: string; timedOut: boolean }> {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let settled = false;

    const child = spawn(command, args, {
      windowsHide: true,
      cwd: options?.cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, NO_COLOR: '1' },
    });

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill();
        resolve({ code: -1, stdout, stderr, timedOut: true });
      }
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve({ code: -1, stdout, stderr: err.message, timedOut: false });
      }
    });
    child.on('close', (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve({ code: code ?? 1, stdout, stderr, timedOut: false });
      }
    });

    if (options?.stdinText !== undefined) {
      child.stdin.write(options.stdinText);
    }
    child.stdin.end();
  });
}

async function resolveAgyBinary(configuredPath: string): Promise<string | null> {
  for (const candidate of candidateAgyPaths(configuredPath)) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
    } catch {
      // keep checking
    }
  }

  const lookup = await runCommand(
    process.platform === 'win32' ? 'where.exe' : 'which',
    ['agy'],
    3000,
  );
  if (lookup.code === 0) {
    const first = lookup.stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0 && fs.existsSync(line));
    if (first) return first;
  }
  return null;
}

function normalizeConcreteEffort(raw: string): ConcreteEffort | null {
  const lower = raw.trim().toLowerCase();
  return (EFFORT_ORDER as string[]).includes(lower) ? (lower as ConcreteEffort) : null;
}

function parseModelList(stdout: string): AIModelOption[] {
  const grouped = new Map<
    string,
    { id: string; label: string; efforts: Set<ConcreteEffort> }
  >();
  const order: string[] = [];

  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('Fetching')) continue;

    const parts = line.split('\t');
    const rawId = parts[0]?.trim() || '';
    const rawLabel = (parts[1] || rawId).trim();
    if (!rawId || !/^[a-z0-9._-]+$/i.test(rawId)) continue;

    const suffixMatch = rawId.match(EFFORT_SUFFIX_RE);
    const detectedEffort = suffixMatch ? normalizeConcreteEffort(suffixMatch[1]) : null;
    const baseId = detectedEffort ? rawId.replace(EFFORT_SUFFIX_RE, '') : rawId;
    const baseLabel = detectedEffort
      ? rawLabel.replace(LABEL_EFFORT_SUFFIX_RE, '').trim() || baseId
      : rawLabel;

    let entry = grouped.get(baseId);
    if (!entry) {
      entry = { id: baseId, label: baseLabel, efforts: new Set<ConcreteEffort>() };
      grouped.set(baseId, entry);
      order.push(baseId);
    }
    if (detectedEffort) {
      entry.efforts.add(detectedEffort);
    }
  }

  return order.map((baseId) => {
    const entry = grouped.get(baseId)!;
    const sortedEfforts = EFFORT_ORDER.filter((e) => entry.efforts.has(e));
    return {
      id: entry.id,
      label: entry.label,
      efforts: sortedEfforts,
    };
  });
}

function clampEffortToAvailable(
  requested: ConcreteEffort,
  available: ConcreteEffort[],
): ConcreteEffort | '' {
  if (available.length === 0) return '';
  if (available.includes(requested)) return requested;
  const reqIdx = EFFORT_ORDER.indexOf(requested);
  // Prefer closest lower effort first (e.g. max -> xhigh -> high), otherwise closest higher
  for (let i = reqIdx - 1; i >= 0; i--) {
    if (available.includes(EFFORT_ORDER[i])) return EFFORT_ORDER[i];
  }
  for (let i = reqIdx + 1; i < EFFORT_ORDER.length; i++) {
    if (available.includes(EFFORT_ORDER[i])) return EFFORT_ORDER[i];
  }
  return available[0];
}

function resolveModelAndEffort(
  configuredModel: string,
  configuredEffort: AIEffortLevel,
  knownModels?: AIModelOption[],
): { modelArg: string; effortArg: AIEffortLevel } {
  let model = configuredModel.trim();
  let effort: AIEffortLevel = configuredEffort || '';

  const suffixMatch = model.match(EFFORT_SUFFIX_RE);
  if (suffixMatch) {
    if (effort) {
      // Strip embedded effort suffix so --model and --effort never conflict
      model = model.replace(EFFORT_SUFFIX_RE, '');
    } else {
      // Preserve explicit suffixed model when effort is Auto
      return { modelArg: model, effortArg: '' };
    }
  }

  if (model && effort && knownModels && knownModels.length > 0) {
    const matched = knownModels.find((m) => m.id.toLowerCase() === model.toLowerCase());
    if (matched && Array.isArray(matched.efforts)) {
      effort = clampEffortToAvailable(effort, matched.efforts);
    }
  }

  // Known non-effort models (e.g. Orchestrator)
  if (model && /^gemini-pro-orchestrator/i.test(model)) {
    effort = '';
  }

  return { modelArg: model, effortArg: effort };
}

function parseAvailableEffortsFromStderr(stderr: string): ConcreteEffort[] {
  const match = stderr.match(/available:\s*([a-z,\s]+)\)/i);
  if (!match) return [];
  return match[1]
    .split(',')
    .map((s) => normalizeConcreteEffort(s))
    .filter((e): e is ConcreteEffort => Boolean(e));
}

function buildCliPrompt(input: AIProviderChatInput, lang: AppLanguage): string {
  const sections: string[] = [input.systemPrompt];

  if (input.contextSummary) {
    sections.push(`${tr(lang, 'บริบทโปรเจกต์', 'Project context')}:\n${input.contextSummary}`);
  }

  if (input.history.length > 0) {
    const recent = input.history
      .slice(-6)
      .map(
        (m) =>
          `${m.role === 'user' ? tr(lang, 'ผู้ใช้', 'User') : tr(lang, 'ผู้ช่วย', 'Assistant')}: ${m.content}`,
      )
      .join('\n');
    sections.push(`${tr(lang, 'บทสนทนาก่อนหน้า', 'Previous conversation')}:\n${recent}`);
  }

  if (input.attachments.length > 0) {
    const attText = input.attachments
      .map((a) =>
        a.textPreview
          ? `${tr(lang, 'ไฟล์', 'File')} ${a.name} (${a.kind}):\n${a.textPreview}`
          : `${tr(lang, 'ไฟล์', 'File')} ${a.name} (${a.kind}, ${a.size} bytes)`,
      )
      .join('\n\n');
    sections.push(`${tr(lang, 'ไฟล์แนบ', 'Attachments')}:\n${attText}`);
  }

  sections.push(`${tr(lang, 'คำถามล่าสุด', 'Latest request')}:\n${input.prompt.trim()}`);
  const full = sections.join('\n\n---\n\n');

  if (full.length <= MAX_CLI_PROMPT_CHARS) {
    return full;
  }

  // Keep system prompt + start of context and full latest request safely within Windows CLI limit
  const headBudget = 12_000;
  const tailBudget = MAX_CLI_PROMPT_CHARS - headBudget - 120;
  return `${full.slice(0, headBudget)}\n\n... [context truncated for CLI limit] ...\n\n${full.slice(-tailBudget)}`;
}

async function fetchModelsCached(
  binary: string,
  forceRefresh = false,
): Promise<{ ok: boolean; timedOut: boolean; models: AIModelOption[]; stderr: string }> {
  const cached = modelCache.get(binary);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < MODEL_CACHE_TTL_MS) {
    return { ok: true, timedOut: false, models: cached.models, stderr: '' };
  }

  const res = await runCommand(binary, ['models'], 15000);
  if (res.timedOut) {
    return { ok: false, timedOut: true, models: cached?.models || [], stderr: res.stderr };
  }

  const models = parseModelList(res.stdout);
  if (res.code === 0 || models.length > 0) {
    modelCache.set(binary, { models, fetchedAt: Date.now() });
    return { ok: true, timedOut: false, models, stderr: '' };
  }

  return { ok: false, timedOut: false, models: cached?.models || [], stderr: res.stderr };
}

export class AntigravityAIProvider implements AIProvider {
  readonly id = 'antigravity' as const;
  private readonly cfg: AntigravityRuntimeConfig;

  constructor(cfg: AntigravityRuntimeConfig) {
    this.cfg = cfg;
  }

  async checkStatus(): Promise<AIStatus> {
    const lang = this.cfg.lang;
    const binary = await resolveAgyBinary(this.cfg.binaryPath);
    if (!binary) {
      return {
        provider: 'antigravity',
        connected: false,
        statusText: tr(lang, 'ไม่พบโปรแกรม', 'Not found'),
        detail: tr(
          lang,
          'ไม่พบ Antigravity (agy.exe) ในเครื่อง — ตรวจการติดตั้งหรือระบุพาธในตั้งค่า',
          'Antigravity (agy.exe) not found on this machine — check installation or set the path in Settings.',
        ),
      };
    }

    const fetched = await fetchModelsCached(binary, false);
    const activeModelLabel = this.cfg.model.trim()
      ? `${this.cfg.model.trim()}${this.cfg.effort ? ` · ${this.cfg.effort}` : ''}`
      : this.cfg.effort
        ? `default · ${this.cfg.effort}`
        : '';

    return {
      provider: 'antigravity',
      connected: true,
      statusText: activeModelLabel
        ? tr(lang, `พร้อมใช้ (${activeModelLabel})`, `Ready (${activeModelLabel})`)
        : tr(lang, 'เชื่อมต่อแล้ว', 'Connected'),
      detail:
        fetched.models.length > 0
          ? tr(
              lang,
              `${binary} (พบ ${fetched.models.length} โมเดล)`,
              `${binary} (${fetched.models.length} models available)`,
            )
          : binary,
      models: fetched.models,
    };
  }

  async testConnection(): Promise<AIStatus> {
    const lang = this.cfg.lang;
    const binary = await resolveAgyBinary(this.cfg.binaryPath);
    if (!binary) {
      return {
        provider: 'antigravity',
        connected: false,
        statusText: tr(lang, 'ไม่พบโปรแกรม', 'Not found'),
        detail: tr(
          lang,
          'ไม่พบไฟล์ agy.exe — ติดตั้ง Antigravity หรือสลับไปใช้โหมด API แทน',
          'agy.exe not found — install Antigravity or switch to API mode.',
        ),
      };
    }

    const fetched = await fetchModelsCached(binary, true);
    if (fetched.timedOut) {
      return {
        provider: 'antigravity',
        connected: false,
        statusText: tr(lang, 'ไม่ตอบสนอง', 'Timed out'),
        detail: tr(
          lang,
          'Antigravity ใช้เวลาตรวจสอบนานเกิน 15 วินาที',
          'Antigravity took longer than 15s to respond.',
        ),
      };
    }

    if (fetched.ok) {
      return {
        provider: 'antigravity',
        connected: true,
        statusText: tr(lang, 'เชื่อมต่อแล้ว', 'Connected'),
        detail: tr(
          lang,
          `${binary} (พบ ${fetched.models.length} โมเดล)`,
          `${binary} (${fetched.models.length} models found)`,
        ),
        models: fetched.models,
      };
    }

    return {
      provider: 'antigravity',
      connected: false,
      statusText: tr(lang, 'เชื่อมต่อไม่สำเร็จ', 'Connection failed'),
      detail:
        fetched.stderr.trim().slice(0, 260) ||
        tr(
          lang,
          'ตรวจสอบการล็อกอินของ Antigravity CLI',
          'Check your Antigravity CLI sign-in status.',
        ),
    };
  }

  async chat(input: AIProviderChatInput): Promise<AIProviderChatResult> {
    const lang = this.cfg.lang;
    const binary = await resolveAgyBinary(this.cfg.binaryPath);
    if (!binary) {
      return {
        ok: false,
        content: '',
        error: tr(
          lang,
          'ไม่พบ Antigravity ภายในเครื่อง (agy.exe) — สลับไปเลือก API ที่ด้านบน หรือระบุพาธ agy.exe ในตั้งค่า',
          'Local Antigravity (agy.exe) not found — switch to API mode above or configure agy.exe path in Settings.',
        ),
      };
    }

    const cachedModels = modelCache.get(binary)?.models;
    const resolved = resolveModelAndEffort(this.cfg.model, this.cfg.effort, cachedModels);
    const fullPrompt = buildCliPrompt(input, lang);

    const buildArgs = (modelArg: string, effortArg: AIEffortLevel): { args: string[]; timeoutMs: number } => {
      const highEffort = effortArg === 'high' || effortArg === 'xhigh' || effortArg === 'max';
      const timeoutSec = highEffort ? 120 : 90;
      const args = [
        '--output-format',
        'text',
        '--disable-slash-commands',
        '--sandbox',
        '--print-timeout',
        `${timeoutSec}s`,
      ];
      if (modelArg) {
        args.push('--model', modelArg);
      }
      if (effortArg) {
        args.push('--effort', effortArg);
      }
      // Attach prompt directly to --print=<prompt> so agy never misreads other flags as the prompt
      args.push(`--print=${fullPrompt}`);
      return { args, timeoutMs: (timeoutSec + 10) * 1000 };
    };

    let usedModel = resolved.modelArg;
    let usedEffort = resolved.effortArg;
    let attempt = buildArgs(usedModel, usedEffort);
    let res = await runCommand(binary, attempt.args, attempt.timeoutMs, { cwd: os.tmpdir() });

    // Graceful retry if the chosen model rejects --effort or only allows a narrower effort range
    if (
      !res.timedOut &&
      res.code !== 0 &&
      usedEffort &&
      /--effort is not supported|conflicts with --effort|has no ".*" effort/i.test(res.stderr)
    ) {
      const available = parseAvailableEffortsFromStderr(res.stderr);
      const fallbackEffort: AIEffortLevel =
        available.length > 0 ? clampEffortToAvailable(usedEffort, available) : '';
      const fallbackModel = usedModel.replace(EFFORT_SUFFIX_RE, '');
      usedModel = fallbackModel;
      usedEffort = fallbackEffort;
      attempt = buildArgs(usedModel, usedEffort);
      res = await runCommand(binary, attempt.args, attempt.timeoutMs, { cwd: os.tmpdir() });
    }

    if (res.timedOut) {
      return {
        ok: false,
        content: '',
        error: tr(
          lang,
          'Antigravity ใช้เวลาตอบเกินกำหนด — ลองลดระดับ Effort หรือเปลี่ยนเป็นโมเดลที่เร็วขึ้น',
          'Antigravity timed out — try lowering Effort or switching to a faster model.',
        ),
      };
    }

    const reply = res.stdout.trim();
    if (res.code === 0 && reply) {
      return {
        ok: true,
        content: reply,
        modelUsed: usedModel || 'default',
        effortUsed: usedEffort,
      };
    }

    return {
      ok: false,
      content: '',
      error:
        res.stderr.trim().slice(0, 360) ||
        tr(
          lang,
          'Antigravity ไม่สามารถตอบกลับได้ — กดทดสอบการเชื่อมต่อเพื่อตรวจสอบสถานะ',
          'Antigravity failed to reply — click Test Connection to diagnose.',
        ),
    };
  }
}
