import { tr } from '../shared/i18n';
import type { AIEffortLevel, AIModelOption, AIStatus, AppLanguage } from '../shared/types';
import type {
  AIProvider,
  AIProviderChatInput,
  AIProviderChatResult,
  ApiProviderRuntimeConfig,
} from './types';

function normalizeApiBaseUrl(
  rawUrl: string,
  lang: AppLanguage,
): { baseUrl: string; autoAdjustedNote?: string } {
  let clean = rawUrl.trim().replace(/\/+$/, '');
  if (!clean) return { baseUrl: '' };

  if (clean.endsWith('/chat/completions')) {
    clean = clean.slice(0, -'/chat/completions'.length);
  } else if (clean.endsWith('/models')) {
    clean = clean.slice(0, -'/models'.length);
  }

  // Google Gemini native URL missing /openai suffix
  if (/^https:\/\/generativelanguage\.googleapis\.com\/v1(?:beta)?$/i.test(clean)) {
    const fixed = 'https://generativelanguage.googleapis.com/v1beta/openai';
    return {
      baseUrl: fixed,
      autoAdjustedNote: tr(
        lang,
        `ปรับ Base URL เป็น ${fixed} สำหรับรูปแบบ OpenAI-compatible ให้อัตโนมัติ`,
        `Auto-adjusted Base URL to ${fixed} for OpenAI-compatible mode.`,
      ),
    };
  }

  return { baseUrl: clean };
}

function stripModelPrefix(id: string): string {
  return id.replace(/^models\//i, '').trim();
}

function isAntigravityOnlyModel(model: string): boolean {
  return /^(gemini-4-|gemini-3\.8-|gemini-pro-orchestrator|claude-(?:opus|sonnet)-5-)/i.test(
    model.trim(),
  );
}

function extractProviderError(rawText: string, lang: AppLanguage): string {
  const trimmed = rawText.trim();
  if (!trimmed) return '';

  if (/^<!doctype html|^<html/i.test(trimmed)) {
    return tr(
      lang,
      'เซิร์ฟเวอร์ตอบกลับเป็นหน้า HTML แทน JSON (Base URL หรือเส้นทาง API อาจไม่ถูกต้อง)',
      'Server returned HTML instead of JSON (check your Base URL or API path).',
    );
  }

  try {
    const parsed: unknown = JSON.parse(trimmed);
    const target = Array.isArray(parsed) ? parsed[0] : parsed;
    if (target && typeof target === 'object') {
      const obj = target as Record<string, unknown>;
      if (typeof obj.error === 'string' && obj.error.trim()) {
        return obj.error.trim();
      }
      if (obj.error && typeof obj.error === 'object') {
        const errObj = obj.error as Record<string, unknown>;
        const parts = [
          typeof errObj.message === 'string' ? errObj.message.trim() : '',
          typeof errObj.status === 'string' ? errObj.status.trim() : '',
          typeof errObj.type === 'string' ? errObj.type.trim() : '',
        ].filter(Boolean);
        if (parts.length > 0) return parts.join(' · ');
      }
      if (typeof obj.message === 'string' && obj.message.trim()) {
        return obj.message.trim();
      }
      if (typeof obj.detail === 'string' && obj.detail.trim()) {
        return obj.detail.trim();
      }
    }
  } catch {
    // Non-JSON error body
  }

  return trimmed.slice(0, 260);
}

function diagnoseHttpFailure(
  status: number,
  serverMsg: string,
  cfg: ApiProviderRuntimeConfig,
  endpoint: string,
): { statusText: string; detail: string } {
  const lang = cfg.lang;
  const lower = serverMsg.toLowerCase();
  const model = cfg.model.trim() || 'gpt-4o-mini';

  const isKeyError =
    status === 401 ||
    status === 403 ||
    lower.includes('api key') ||
    lower.includes('invalid_api_key') ||
    lower.includes('incorrect api key') ||
    lower.includes('authentication') ||
    lower.includes('unauthorized') ||
    lower.includes('permission_denied');

  if (isKeyError) {
    return {
      statusText: tr(lang, `API Key ไม่ถูกต้อง (HTTP ${status})`, `Invalid API Key (HTTP ${status})`),
      detail: [
        tr(
          lang,
          'สาเหตุ: API Key ไม่ถูกต้อง หมดอายุ หรือไม่มีสิทธิ์เรียกปลายทางนี้',
          'Cause: API Key is invalid, expired, or lacks permission for this endpoint.',
        ),
        serverMsg ? `${tr(lang, 'เซิร์ฟเวอร์แจ้ง', 'Server')}: ${serverMsg}` : '',
        tr(
          lang,
          'วิธีแก้: ตรวจคีย์จากผู้ให้บริการ (เช่น Google AI Studio / OpenAI) แล้ววางใหม่และกด "บันทึกและทดสอบ"',
          'Fix: Check your key from the provider (Google AI Studio / OpenAI), paste it again, and click "Save & Test".',
        ),
      ]
        .filter(Boolean)
        .join('\n'),
    };
  }

  const isModelNotFound =
    lower.includes('model') &&
    (status === 404 ||
      status === 400 ||
      lower.includes('not found') ||
      lower.includes('not_found') ||
      lower.includes('does not exist') ||
      lower.includes('not supported'));

  if (isModelNotFound || (status === 404 && isAntigravityOnlyModel(model))) {
    const agyHint = isAntigravityOnlyModel(model)
      ? tr(
          lang,
          `ชื่อโมเดล "${model}" เป็นชื่อโมเดลของ Antigravity ภายในเครื่อง ไม่ใช่โมเดลสาธารณะของ API นี้`,
          `Model "${model}" belongs to local Antigravity, not this public API.`,
        )
      : tr(
          lang,
          `ไม่พบโมเดล "${model}" บนเซิร์ฟเวอร์ ${cfg.baseUrl}`,
          `Model "${model}" was not found on ${cfg.baseUrl}.`,
        );

    return {
      statusText: tr(lang, `ไม่พบโมเดล "${model}" (HTTP ${status})`, `Model "${model}" not found (HTTP ${status})`),
      detail: [
        `${tr(lang, 'สาเหตุ', 'Cause')}: ${agyHint}`,
        serverMsg ? `${tr(lang, 'เซิร์ฟเวอร์แจ้ง', 'Server')}: ${serverMsg}` : '',
        isAntigravityOnlyModel(model)
          ? tr(
              lang,
              'วิธีแก้: สลับแหล่ง AI ด้านบนเป็น "Antigravity ภายในเครื่อง" หรือพิมพ์ชื่อโมเดลรุ่นที่ API รองรับ (เช่น gemini-2.5-flash)',
              'Fix: Switch AI source to "Local Antigravity" above, or type a supported API model name (e.g. gemini-2.5-flash).',
            )
          : tr(
              lang,
              'วิธีแก้: ตรวจสอบและพิมพ์ชื่อโมเดลให้ตรงกับที่ผู้ให้บริการ API รองรับ แล้วกด "บันทึกและทดสอบ"',
              'Fix: Check and type an exact model name supported by your API provider, then click "Save & Test".',
            ),
      ]
        .filter(Boolean)
        .join('\n'),
    };
  }

  if (status === 404) {
    return {
      statusText: tr(lang, 'ไม่พบปลายทาง API (HTTP 404)', 'API endpoint not found (HTTP 404)'),
      detail: [
        tr(
          lang,
          `สาเหตุ: Base URL หรือชื่อโมเดลไม่ถูกต้อง (เรียกไปที่ ${endpoint})`,
          `Cause: Base URL or model name is incorrect (requested ${endpoint}).`,
        ),
        serverMsg ? `${tr(lang, 'เซิร์ฟเวอร์แจ้ง', 'Server')}: ${serverMsg}` : '',
        tr(
          lang,
          'วิธีแก้: ตรวจ Base URL (เช่น Google Gemini ใช้ https://generativelanguage.googleapis.com/v1beta/openai และ OpenAI ใช้ https://api.openai.com/v1)',
          'Fix: Check Base URL (Google Gemini: https://generativelanguage.googleapis.com/v1beta/openai, OpenAI: https://api.openai.com/v1).',
        ),
      ]
        .filter(Boolean)
        .join('\n'),
    };
  }

  if (
    status === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate limit') ||
    lower.includes('quota')
  ) {
    return {
      statusText: tr(lang, 'เกินโควตา / Rate Limit (HTTP 429)', 'Quota / Rate Limit Exceeded (HTTP 429)'),
      detail: [
        tr(
          lang,
          'สาเหตุ: API Key นี้ใช้งานเกินโควตาหรือส่งคำขอถี่เกินกำหนด',
          'Cause: This API Key exceeded its quota or rate limit.',
        ),
        serverMsg ? `${tr(lang, 'เซิร์ฟเวอร์แจ้ง', 'Server')}: ${serverMsg}` : '',
        tr(
          lang,
          'วิธีแก้: รอสักครู่ ตรวจสอบ Billing/Quota หรือสลับไปใช้โมเดลอื่น / Antigravity ภายในเครื่อง',
          'Fix: Wait a moment, check billing/quota, or switch to another model / Local Antigravity.',
        ),
      ]
        .filter(Boolean)
        .join('\n'),
    };
  }

  if (status >= 500) {
    return {
      statusText: tr(lang, `เซิร์ฟเวอร์ API ขัดข้อง (HTTP ${status})`, `API Server Error (HTTP ${status})`),
      detail: [
        tr(
          lang,
          'สาเหตุ: ฝั่งเซิร์ฟเวอร์ของผู้ให้บริการ API ขัดข้องชั่วคราว',
          'Cause: Temporary error on the API provider side.',
        ),
        serverMsg ? `${tr(lang, 'เซิร์ฟเวอร์แจ้ง', 'Server')}: ${serverMsg}` : '',
        tr(
          lang,
          'วิธีแก้: ลองส่งใหม่อีกครั้ง หรือสลับไปใช้ Antigravity ภายในเครื่องชั่วคราว',
          'Fix: Retry shortly or switch to Local Antigravity temporarily.',
        ),
      ]
        .filter(Boolean)
        .join('\n'),
    };
  }

  return {
    statusText: tr(lang, `เรียก API ไม่สำเร็จ (HTTP ${status})`, `API request failed (HTTP ${status})`),
    detail: [
      tr(
        lang,
        `สาเหตุ: คำขอถูกปฏิเสธด้วยสถานะ HTTP ${status}`,
        `Cause: Request rejected with HTTP ${status}.`,
      ),
      serverMsg ? `${tr(lang, 'เซิร์ฟเวอร์แจ้ง', 'Server')}: ${serverMsg}` : '',
      tr(
        lang,
        'วิธีแก้: ตรวจสอบ Base URL, ชื่อโมเดล และ API Key แล้วกด "บันทึกและทดสอบ"',
        'Fix: Check Base URL, model name, and API Key, then click "Save & Test".',
      ),
    ]
      .filter(Boolean)
      .join('\n'),
  };
}

function formatNetworkError(
  err: unknown,
  baseUrl: string,
  lang: AppLanguage,
): { statusText: string; detail: string } {
  const errObj = err as {
    name?: string;
    message?: string;
    cause?: {
      code?: string;
      message?: string;
      errors?: Array<{ code?: string; message?: string }>;
    };
  };
  const msg = errObj?.message || String(err);
  const firstAgg = errObj?.cause?.errors?.[0];
  const causeCode = errObj?.cause?.code || firstAgg?.code || '';
  const causeMsg = errObj?.cause?.message || firstAgg?.message || '';
  const combined = `${msg} ${causeCode} ${causeMsg}`.toLowerCase();

  if (errObj?.name === 'AbortError' || combined.includes('abort')) {
    return {
      statusText: tr(lang, 'หมดเวลาเชื่อมต่อ', 'Connection timed out'),
      detail: tr(
        lang,
        `สาเหตุ: เซิร์ฟเวอร์ ${baseUrl} ไม่ตอบกลับภายในเวลาที่กำหนด — ตรวจอินเทอร์เน็ต Proxy หรือ Base URL`,
        `Cause: Server ${baseUrl} did not respond in time — check internet, proxy, or Base URL.`,
      ),
    };
  }

  if (combined.includes('enotfound') || combined.includes('eai_again')) {
    return {
      statusText: tr(lang, 'ไม่พบโดเมนปลายทาง (DNS)', 'Host not found (DNS)'),
      detail: tr(
        lang,
        `สาเหตุ: แปลงชื่อโดเมนของ ${baseUrl} ไม่ได้ (${causeCode || msg}) — ตรวจการเชื่อมต่ออินเทอร์เน็ตหรือสะกด Base URL ให้ถูก`,
        `Cause: Could not resolve ${baseUrl} (${causeCode || msg}) — check connection or Base URL spelling.`,
      ),
    };
  }

  if (combined.includes('econnrefused')) {
    return {
      statusText: tr(lang, 'ปลายทางปฏิเสธการเชื่อมต่อ', 'Connection refused'),
      detail: tr(
        lang,
        `สาเหตุ: ไม่มีเซิร์ฟเวอร์เปิดรับที่ ${baseUrl} (${causeCode}) — หากใช้ Ollama/Local API ให้เปิดโปรแกรมเซิร์ฟเวอร์ก่อน`,
        `Cause: No server listening at ${baseUrl} (${causeCode}) — start Ollama or your local API server first.`,
      ),
    };
  }

  if (combined.includes('cert') || combined.includes('ssl') || combined.includes('tls')) {
    return {
      statusText: tr(lang, 'ปัญหาใบรับรอง SSL/TLS', 'SSL/TLS certificate error'),
      detail: tr(
        lang,
        `สาเหตุ: เชื่อมต่อ HTTPS ไม่ผ่าน (${causeCode || causeMsg || msg}) — ตรวจ Proxy, VPN หรือวันเวลาในเครื่อง`,
        `Cause: HTTPS handshake failed (${causeCode || causeMsg || msg}) — check proxy, VPN, or system clock.`,
      ),
    };
  }

  return {
    statusText: tr(lang, 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้', 'Unable to connect'),
    detail: `${tr(lang, 'สาเหตุ', 'Cause')}: ${causeCode ? `${causeCode}: ` : ''}${causeMsg || msg}`,
  };
}

function parseModelsPayload(rawText: string): AIModelOption[] {
  try {
    const json = JSON.parse(rawText) as {
      data?: Array<{ id?: string }>;
      models?: Array<{ id?: string; name?: string }>;
    };
    const rawList = Array.isArray(json.data)
      ? json.data.map((m) => m?.id || '')
      : Array.isArray(json.models)
        ? json.models.map((m) => m?.id || m?.name || '')
        : [];

    const seen = new Set<string>();
    const out: AIModelOption[] = [];
    for (const rawId of rawList) {
      const id = stripModelPrefix(rawId);
      if (!id || seen.has(id)) continue;
      if (/embedding|imagen|veo|aqa|tts|whisper|moderation/i.test(id)) continue;
      seen.add(id);
      out.push({ id, label: id });
    }
    return out.slice(0, 60);
  } catch {
    return [];
  }
}

function buildUserMessage(input: AIProviderChatInput, lang: AppLanguage): string {
  const parts: string[] = [];
  if (input.contextSummary) {
    parts.push(`[${tr(lang, 'บริบทโปรเจกต์', 'Project Context')}]\n${input.contextSummary}`);
  }
  if (input.attachments.length > 0) {
    const attachmentLines = input.attachments.map((att) => {
      const header = `- ${att.name} (${att.kind}, ${att.size} bytes)`;
      return att.textPreview ? `${header}\n\`\`\`\n${att.textPreview}\n\`\`\`` : header;
    });
    parts.push(`[${tr(lang, 'ไฟล์แนบ', 'Attachments')}]\n${attachmentLines.join('\n')}`);
  }
  parts.push(input.prompt.trim());
  return parts.join('\n\n');
}

function extractAssistantReply(
  rawText: string,
  lang: AppLanguage,
): { content: string; emptyReason?: string } {
  const data = JSON.parse(rawText) as {
    choices?: Array<{
      finish_reason?: string;
      message?: {
        content?: string | Array<{ type?: string; text?: string }>;
      };
    }>;
  };
  const choice = data.choices?.[0];
  const rawContent = choice?.message?.content;

  let text = '';
  if (typeof rawContent === 'string') {
    text = rawContent.trim();
  } else if (Array.isArray(rawContent)) {
    text = rawContent
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('\n')
      .trim();
  }

  if (text) return { content: text };

  const reason = choice?.finish_reason;
  if (reason === 'content_filter' || reason === 'SAFETY') {
    return {
      content: '',
      emptyReason: tr(
        lang,
        'คำตอบถูกระบบกรองความปลอดภัยของโมเดลบล็อกไว้',
        'Response was blocked by the model safety filter.',
      ),
    };
  }
  return {
    content: '',
    emptyReason: tr(
      lang,
      'API ตอบกลับข้อความว่างเปล่า — ลองเปลี่ยนโมเดลหรือส่งใหม่อีกครั้ง',
      'API returned an empty response — try another model or retry.',
    ),
  };
}

export class ApiAIProvider implements AIProvider {
  readonly id = 'api' as const;
  private readonly cfg: ApiProviderRuntimeConfig;

  constructor(cfg: ApiProviderRuntimeConfig) {
    this.cfg = cfg;
  }

  async checkStatus(): Promise<AIStatus> {
    const lang = this.cfg.lang;
    const { baseUrl } = normalizeApiBaseUrl(this.cfg.baseUrl, lang);
    if (!baseUrl) {
      return {
        provider: 'api',
        connected: false,
        statusText: tr(lang, 'ยังไม่ระบุ Base URL', 'Base URL required'),
        detail: tr(
          lang,
          'กรอก Base URL ของผู้ให้บริการ API เช่น https://generativelanguage.googleapis.com/v1beta/openai หรือ https://api.openai.com/v1',
          'Enter your API Base URL, e.g. https://generativelanguage.googleapis.com/v1beta/openai or https://api.openai.com/v1',
        ),
      };
    }

    const isLocalHost = baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1');
    if (!this.cfg.apiKey.trim() && !isLocalHost) {
      return {
        provider: 'api',
        connected: false,
        statusText: tr(lang, 'ยังไม่มี API Key', 'API Key missing'),
        detail: tr(
          lang,
          'กรอก API Key แล้วกด "บันทึกและทดสอบ" (ระบบเข้ารหัสเก็บไว้ในเครื่อง)',
          'Enter your API Key and click "Save & Test" (stored encrypted locally).',
        ),
      };
    }

    const model = this.cfg.model.trim();
    if (!model) {
      return {
        provider: 'api',
        connected: false,
        statusText: tr(lang, 'ยังไม่ระบุชื่อโมเดล', 'Model required'),
        detail: tr(
          lang,
          'ระบุชื่อโมเดลที่ต้องการใช้ เช่น gemini-2.5-flash หรือ gpt-4o-mini',
          'Enter a model name, e.g. gemini-2.5-flash or gpt-4o-mini.',
        ),
      };
    }

    if (
      baseUrl.includes('generativelanguage.googleapis.com') &&
      isAntigravityOnlyModel(model)
    ) {
      return {
        provider: 'api',
        connected: false,
        statusText: tr(lang, 'ชื่อโมเดลไม่ตรงกับ API', 'Model mismatch'),
        detail: tr(
          lang,
          `โมเดล "${model}" เป็นโมเดลของ Antigravity ภายในเครื่อง ไม่ใช่โมเดลของ Google Gemini API — พิมพ์ชื่อโมเดลที่ API รองรับ (เช่น gemini-2.5-flash) หรือสลับไปใช้ Antigravity ภายในเครื่อง`,
          `Model "${model}" is a local Antigravity model, not a Google Gemini API model. Type a valid API model name (e.g. gemini-2.5-flash) or switch to Local Antigravity.`,
        ),
      };
    }

    const effortSuffix = this.cfg.effort ? ` · ${this.cfg.effort}` : '';

    return {
      provider: 'api',
      connected: true,
      statusText: tr(lang, `พร้อมใช้งาน (${model}${effortSuffix})`, `Ready (${model}${effortSuffix})`),
      detail: tr(
        lang,
        `${baseUrl} · กดทดสอบการเชื่อมต่อเพื่อตรวจสิทธิ์คีย์และโมเดลที่พิมพ์ไว้`,
        `${baseUrl} · Click Test Connection to verify key access and your typed model.`,
      ),
    };
  }

  async testConnection(): Promise<AIStatus> {
    const lang = this.cfg.lang;
    const { baseUrl, autoAdjustedNote } = normalizeApiBaseUrl(this.cfg.baseUrl, lang);
    if (!baseUrl) {
      return {
        provider: 'api',
        connected: false,
        statusText: tr(lang, 'ยังไม่ระบุ Base URL', 'Base URL required'),
        detail: tr(lang, 'กรอก Base URL ก่อนทดสอบการเชื่อมต่อ', 'Enter a Base URL before testing.'),
      };
    }

    const isLocalHost = baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1');
    if (!this.cfg.apiKey.trim() && !isLocalHost) {
      return {
        provider: 'api',
        connected: false,
        statusText: tr(lang, 'ยังไม่มี API Key', 'API Key missing'),
        detail: tr(lang, 'กรอก API Key แล้วกด "บันทึกและทดสอบ"', 'Enter your API Key and click "Save & Test".'),
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);
    const headers: Record<string, string> = {};
    if (this.cfg.apiKey.trim()) {
      headers.Authorization = `Bearer ${this.cfg.apiKey.trim()}`;
    }

    try {
      const modelsUrl = `${baseUrl}/models`;
      const res = await fetch(modelsUrl, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });
      const rawText = await res.text();

      if (res.ok) {
        const models = parseModelsPayload(rawText);
        const configuredModel = stripModelPrefix(this.cfg.model);

        if (models.length > 0 && configuredModel) {
          const exists = models.some((m) => m.id.toLowerCase() === configuredModel.toLowerCase());
          if (!exists) {
            // Probe chat/completions once in case the proxy/provider supports unlisted or alias model names
            const chatUrl = `${baseUrl}/chat/completions`;
            try {
              const probeRes = await fetch(chatUrl, {
                method: 'POST',
                headers: { ...headers, 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  model: configuredModel,
                  messages: [{ role: 'user', content: 'ping' }],
                  max_tokens: 1,
                }),
                signal: controller.signal,
              });
              if (probeRes.ok) {
                return {
                  provider: 'api',
                  connected: true,
                  statusText: tr(lang, 'เชื่อมต่อแล้ว', 'Connected'),
                  detail: [
                    tr(
                      lang,
                      `เชื่อมต่อ ${baseUrl} สำเร็จ (โมเดล: ${configuredModel})`,
                      `Connected to ${baseUrl} (model: ${configuredModel})`,
                    ),
                    autoAdjustedNote || '',
                  ]
                    .filter(Boolean)
                    .join('\n'),
                };
              }
            } catch {
              // fall through to diagnostic message below
            }

            const suggested = models.slice(0, 4).map((m) => m.id).join(', ');
            const agyNote = isAntigravityOnlyModel(configuredModel)
              ? tr(
                  lang,
                  `โมเดล "${configuredModel}" เป็นโมเดลของ Antigravity ภายในเครื่อง ไม่ใช่ของ API นี้`,
                  `model "${configuredModel}" is for local Antigravity, not this API.`,
                )
              : tr(
                  lang,
                  `ไม่พบโมเดล "${configuredModel}" ในบัญชี API นี้`,
                  `model "${configuredModel}" is not available on this API account.`,
                );
            return {
              provider: 'api',
              connected: false,
              statusText: tr(lang, 'ไม่พบโมเดลนี้ใน API', 'Model not found'),
              detail: [
                tr(lang, `สาเหตุ: API Key เชื่อมต่อผ่าน แต่${agyNote}`, `Cause: API Key connected, but ${agyNote}`),
                tr(
                  lang,
                  `ตัวอย่างโมเดลที่ใช้ได้บน API นี้: ${suggested}`,
                  `Example models available on this API: ${suggested}`,
                ),
                tr(
                  lang,
                  'วิธีแก้: พิมพ์ชื่อโมเดลที่ถูกต้องในช่อง Model แล้วกด "บันทึกและทดสอบ"',
                  'Fix: Type a valid model name in the Model field and click "Save & Test".',
                ),
              ].join('\n'),
            };
          }
        }

        return {
          provider: 'api',
          connected: true,
          statusText: tr(lang, 'เชื่อมต่อแล้ว', 'Connected'),
          detail: [
            tr(
              lang,
              `เชื่อมต่อ ${baseUrl} สำเร็จ (โมเดล: ${configuredModel || 'ไม่ระบุ'})`,
              `Connected to ${baseUrl} (model: ${configuredModel || 'unset'})`,
            ),
            autoAdjustedNote || '',
          ]
            .filter(Boolean)
            .join('\n'),
        };
      }

      if (res.status === 404 || res.status === 405) {
        const chatUrl = `${baseUrl}/chat/completions`;
        const probeRes = await fetch(chatUrl, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: stripModelPrefix(this.cfg.model) || 'gpt-4o-mini',
            messages: [{ role: 'user', content: 'ping' }],
            max_tokens: 1,
          }),
          signal: controller.signal,
        });
        const probeText = await probeRes.text();
        if (probeRes.ok) {
          return {
            provider: 'api',
            connected: true,
            statusText: tr(lang, 'เชื่อมต่อแล้ว', 'Connected'),
            detail: tr(lang, `เชื่อมต่อ ${baseUrl} สำเร็จ`, `Connected to ${baseUrl}`),
          };
        }
        const diag = diagnoseHttpFailure(
          probeRes.status,
          extractProviderError(probeText, lang),
          this.cfg,
          chatUrl,
        );
        return {
          provider: 'api',
          connected: false,
          statusText: diag.statusText,
          detail: diag.detail,
        };
      }

      const diag = diagnoseHttpFailure(
        res.status,
        extractProviderError(rawText, lang),
        this.cfg,
        modelsUrl,
      );
      return {
        provider: 'api',
        connected: false,
        statusText: diag.statusText,
        detail: diag.detail,
      };
    } catch (err) {
      const net = formatNetworkError(err, baseUrl, lang);
      return {
        provider: 'api',
        connected: false,
        statusText: net.statusText,
        detail: net.detail,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async chat(input: AIProviderChatInput): Promise<AIProviderChatResult> {
    const lang = this.cfg.lang;
    const { baseUrl } = normalizeApiBaseUrl(this.cfg.baseUrl, lang);
    if (!baseUrl) {
      return {
        ok: false,
        content: '',
        error: tr(
          lang,
          'สาเหตุ: ยังไม่ระบุ Base URL ของ API\nวิธีแก้: กดไอคอนตั้งค่าในแผง AI แล้วกรอก Base URL',
          'Cause: API Base URL is empty.\nFix: Open settings in the AI panel and enter a Base URL.',
        ),
      };
    }

    const isLocalHost = baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1');
    if (!this.cfg.apiKey.trim() && !isLocalHost) {
      return {
        ok: false,
        content: '',
        error: tr(
          lang,
          'สาเหตุ: ยังไม่ได้ใส่ API Key\nวิธีแก้: กดไอคอนตั้งค่าในแผง AI กรอก API Key แล้วกด "บันทึกและทดสอบ"',
          'Cause: API Key is missing.\nFix: Open settings in the AI panel, enter your API Key, and click "Save & Test".',
        ),
      };
    }

    const model = stripModelPrefix(this.cfg.model) || 'gpt-4o-mini';
    const endpoint = `${baseUrl}/chat/completions`;
    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      { role: 'system', content: input.systemPrompt },
      ...input.history.slice(-10).map((m) => ({
        role: m.role,
        content: m.content,
      })),
      { role: 'user', content: buildUserMessage(input, lang) },
    ];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 75000);

    const resolveApiEffort = (effort: AIEffortLevel): string | undefined => {
      if (!effort) return undefined;
      if (effort === 'max' || effort === 'xhigh') return 'high';
      return effort;
    };

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (this.cfg.apiKey.trim()) {
        headers.Authorization = `Bearer ${this.cfg.apiKey.trim()}`;
      }

      let apiEffort = resolveApiEffort(this.cfg.effort);
      const sendRequest = async (reasoningEffort?: string) => {
        const bodyObj: Record<string, unknown> = {
          model,
          messages,
          temperature: 0.3,
        };
        if (reasoningEffort) {
          bodyObj.reasoning_effort = reasoningEffort;
        }
        return fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify(bodyObj),
          signal: controller.signal,
        });
      };

      let res = await sendRequest(apiEffort);
      let rawText = await res.text();

      // If this API/model does not accept reasoning_effort, seamlessly retry once without it
      if (!res.ok && res.status === 400 && apiEffort) {
        const lowerErr = rawText.toLowerCase();
        if (
          lowerErr.includes('reasoning_effort') ||
          lowerErr.includes('reasoning') ||
          lowerErr.includes('unknown field') ||
          lowerErr.includes('unrecognized') ||
          lowerErr.includes('not supported') ||
          lowerErr.includes('invalid argument')
        ) {
          apiEffort = undefined;
          res = await sendRequest(undefined);
          rawText = await res.text();
        }
      }

      if (!res.ok) {
        const serverMsg = extractProviderError(rawText, lang);
        const diag = diagnoseHttpFailure(
          res.status,
          serverMsg,
          { ...this.cfg, baseUrl, model },
          endpoint,
        );
        return {
          ok: false,
          content: '',
          error: `${diag.statusText}\n${diag.detail}`,
        };
      }

      const extracted = extractAssistantReply(rawText, lang);
      if (!extracted.content) {
        return {
          ok: false,
          content: '',
          error: extracted.emptyReason || tr(lang, 'API ตอบกลับว่างเปล่า', 'API returned empty response'),
        };
      }
      return {
        ok: true,
        content: extracted.content,
        modelUsed: model,
        effortUsed: (apiEffort as AIEffortLevel | undefined) || '',
      };
    } catch (err) {
      const net = formatNetworkError(err, baseUrl, lang);
      return {
        ok: false,
        content: '',
        error: `${net.statusText}\n${net.detail}`,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
