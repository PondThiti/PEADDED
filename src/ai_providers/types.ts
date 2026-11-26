import type {
  AIEffortLevel,
  AIProviderId,
  AIStatus,
  AppLanguage,
  ChatAttachment,
} from '../shared/types';

export interface AIProviderChatInput {
  systemPrompt: string;
  prompt: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  attachments: ChatAttachment[];
  contextSummary?: string;
}

export interface AIProviderChatResult {
  ok: boolean;
  content: string;
  error?: string;
  modelUsed?: string;
  effortUsed?: AIEffortLevel;
}

export interface AIProvider {
  readonly id: AIProviderId;
  checkStatus(): Promise<AIStatus>;
  testConnection(): Promise<AIStatus>;
  chat(input: AIProviderChatInput): Promise<AIProviderChatResult>;
}

export interface ApiProviderRuntimeConfig {
  baseUrl: string;
  model: string;
  effort: AIEffortLevel;
  apiKey: string;
  lang: AppLanguage;
}

export interface AntigravityRuntimeConfig {
  binaryPath: string;
  model: string;
  effort: AIEffortLevel;
  lang: AppLanguage;
}
