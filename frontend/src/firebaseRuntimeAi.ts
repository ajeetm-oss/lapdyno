import { GoogleGenAI } from '@google/genai';
import type { FrontierProviderConfig } from './types';

export const FIREBASE_WEB_CONFIG = {
  projectId: 'trackdyno-cf096',
  appId: '1:121209912266:web:7204e881239decd0ad2d33',
  storageBucket: 'trackdyno-cf096.firebasestorage.app',
  apiKey: 'AIzaSyCt9SJF5WOS3R5aiZmIjcd8dkTKJzG0Zh0',
  authDomain: 'trackdyno-cf096.firebaseapp.com',
  messagingSenderId: '121209912266',
};

export const LATEST_GEMINI_MODEL_ALIAS = 'latest';
export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

const KNOWN_LATEST_GEMINI_CANDIDATES = [
  'gemini-4-hydrogen',
  'gemini-4-argon',
  'gemini-4-carbon',
  'gemini-3.5-flash-lite',
];

export interface RuntimeChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

// Server-side AI proxy handles background Gemini credentials; no VITE_* secret keys are ever bundled client-side.
export function hasBackgroundGeminiKey(): boolean {
  return true;
}

export function hasActiveGeminiKey(providerConfig?: FrontierProviderConfig): boolean {
  if (providerConfig?.mode === 'openai') return Boolean(providerConfig.apiKey?.trim());
  return true;
}

function buildProxyHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (typeof window !== 'undefined') {
    try {
      const sbUid = window.localStorage.getItem('trackdyno_sandbox_uid_v1');
      if (sbUid) headers['X-TrackDyno-Sandbox-Uid'] = sbUid;
      const host = window.location.hostname;
      if (host === 'localhost' || host === '127.0.0.1') {
        const preview = window.localStorage.getItem('trackdyno_preview_tier_v1');
        if (preview === 'free' || preview === 'consumer' || preview === 'business') {
          headers['X-TrackDyno-Preview-Tier'] = preview;
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  return headers;
}

function parseLooseJson<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
  }
  return JSON.parse(cleaned) as T;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Runtime AI request timed out')), timeoutMs);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

const genAiClientCache = new Map<string, GoogleGenAI>();

function getExplicitGenAiClient(apiKey: string): GoogleGenAI {
  let client = genAiClientCache.get(apiKey);
  if (!client) {
    client = new GoogleGenAI({ apiKey });
    genAiClientCache.set(apiKey, client);
  }
  return client;
}

async function runExplicitUserGeminiKey(opts: {
  apiKey: string;
  requestedModel?: string | null;
  systemInstruction: string;
  input: string;
  jsonOutput?: boolean;
  timeoutMs: number;
}): Promise<{ text: string; modelUsed: string } | null> {
  const client = getExplicitGenAiClient(opts.apiKey);
  const trimmed = (opts.requestedModel || '').trim();
  const candidates =
    trimmed && trimmed !== LATEST_GEMINI_MODEL_ALIAS && trimmed !== 'offline-edge-v1'
      ? [trimmed, ...KNOWN_LATEST_GEMINI_CANDIDATES]
      : KNOWN_LATEST_GEMINI_CANDIDATES;

  for (const modelName of candidates.slice(0, 3)) {
    try {
      const interaction = await withTimeout(
        client.interactions.create({
          model: modelName,
          system_instruction: opts.systemInstruction,
          input: opts.jsonOutput
            ? `${opts.input}\n\nReturn ONLY valid JSON with no markdown fences.`
            : opts.input,
          generation_config: { thinking_level: 'low' },
          store: false,
        }),
        opts.timeoutMs
      );
      const out = (interaction.output_text || '').trim();
      if (out) return { text: out, modelUsed: modelName };
    } catch {
      // try next candidate
    }
  }
  return null;
}

export async function generateRuntimeJson<T>(
  prompt: string,
  systemInstruction: string,
  providerConfig?: FrontierProviderConfig,
  timeoutMs = 9500
): Promise<{ data: T; engineBadge: string } | null> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  // 1. Server-side tier-gated Gemini proxy (primary)
  try {
    const resp = await withTimeout(
      fetch('/api/ai/text', {
        method: 'POST',
        headers: buildProxyHeaders(),
        body: JSON.stringify({
          prompt,
          system_instruction: systemInstruction,
          json_output: true,
          requested_model: providerConfig?.modelName || null,
        }),
      }),
      timeoutMs
    );
    if (resp.ok) {
      const j = (await resp.json()) as {
        available?: boolean;
        text?: string;
        engine_badge?: string;
      };
      if (j.available && j.text) {
        return {
          data: parseLooseJson<T>(j.text),
          engineBadge: j.engine_badge || 'Gemini Cloud',
        };
      }
    }
  } catch {
    // Fall through to explicit BYOK if user provided one
  }

  // 2. Optional user-supplied BYOK key (Consumer / Business)
  const explicitGeminiKey =
    providerConfig?.mode !== 'openai' ? providerConfig?.apiKey?.trim() || '' : '';
  if (explicitGeminiKey) {
    try {
      const res = await runExplicitUserGeminiKey({
        apiKey: explicitGeminiKey,
        requestedModel: providerConfig?.modelName,
        systemInstruction,
        input: prompt,
        jsonOutput: true,
        timeoutMs,
      });
      if (res) {
        return {
          data: parseLooseJson<T>(res.text),
          engineBadge: `Gemini BYOK • ${res.modelUsed}`,
        };
      }
    } catch {
      // ignore
    }
  }

  return null;
}

export async function generateRuntimeChatMarkdown(
  userQuestion: string,
  systemInstruction: string,
  history: RuntimeChatTurn[] = [],
  providerConfig?: FrontierProviderConfig,
  timeoutMs = 22000,
  topic?: string
): Promise<{ text: string; engineBadge: string } | null> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  const trimmedHistory = history.slice(-6);
  const fullPrompt =
    trimmedHistory.length > 0
      ? [
          'Conversation context so far:',
          ...trimmedHistory.map(
            (t) => `${t.role === 'assistant' ? 'Assistant' : 'User'}: ${t.content}`
          ),
          '',
          `User question: ${userQuestion}`,
        ].join('\n')
      : userQuestion;

  // 1. Server-side tier-gated Gemini proxy
  try {
    const resp = await withTimeout(
      fetch('/api/ai/text', {
        method: 'POST',
        headers: buildProxyHeaders(),
        body: JSON.stringify({
          prompt: fullPrompt,
          system_instruction: systemInstruction,
          json_output: false,
          requested_model: providerConfig?.modelName || null,
          topic: topic || null,
        }),
      }),
      timeoutMs
    );
    if (resp.ok) {
      const j = (await resp.json()) as {
        available?: boolean;
        text?: string;
        engine_badge?: string;
      };
      if (j.available && j.text) {
        return {
          text: j.text.trim(),
          engineBadge: j.engine_badge || 'Gemini Cloud',
        };
      }
    }
  } catch {
    // Fall through cleanly
  }

  // 2. Optional user-supplied BYOK key
  const explicitGeminiKey =
    providerConfig?.mode !== 'openai' ? providerConfig?.apiKey?.trim() || '' : '';
  if (explicitGeminiKey) {
    const res = await runExplicitUserGeminiKey({
      apiKey: explicitGeminiKey,
      requestedModel: providerConfig?.modelName,
      systemInstruction,
      input: fullPrompt,
      jsonOutput: false,
      timeoutMs,
    });
    if (res) {
      return {
        text: res.text,
        engineBadge: `Gemini BYOK • ${res.modelUsed}`,
      };
    }
  }

  return null;
}

export async function generateRuntimeVisionJson<T>(
  prompt: string,
  systemInstruction: string,
  imageDataUrls: string[],
  providerConfig?: FrontierProviderConfig,
  timeoutMs = 22000
): Promise<{ data: T; engineBadge: string } | null> {
  if (
    (typeof navigator !== 'undefined' && navigator.onLine === false) ||
    imageDataUrls.length === 0
  ) {
    return null;
  }

  try {
    const resp = await withTimeout(
      fetch('/api/ai/vision', {
        method: 'POST',
        headers: buildProxyHeaders(),
        body: JSON.stringify({
          prompt,
          system_instruction: systemInstruction,
          image_data_urls: imageDataUrls.slice(0, 4),
          requested_model: providerConfig?.modelName || null,
        }),
      }),
      timeoutMs
    );
    if (resp.ok) {
      const j = (await resp.json()) as {
        available?: boolean;
        text?: string;
        engine_badge?: string;
      };
      if (j.available && j.text) {
        return {
          data: parseLooseJson<T>(j.text),
          engineBadge: j.engine_badge || 'Gemini Vision Cloud',
        };
      }
    }
  } catch {
    // Fall through cleanly
  }

  return null;
}
