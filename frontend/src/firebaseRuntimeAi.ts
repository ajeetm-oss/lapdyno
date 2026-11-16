import { GoogleGenAI } from '@google/genai';
import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai';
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
const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';

// Priority list of current Gemini 4 frontier models (plus high-throughput 3.5 fallback)
const KNOWN_LATEST_GEMINI_CANDIDATES = [
  'gemini-4-hydrogen',
  'gemini-4-argon',
  'gemini-4-carbon',
  'gemini-3.5-flash-lite',
];

// Background API key injected at build/dev time from frontend/.env.local (never rendered in UI inputs)
const BACKGROUND_GEMINI_API_KEY = (
  (import.meta.env.VITE_GEMINI_API_KEY as string | undefined) ||
  (import.meta.env.VITE_GOOGLE_API_KEY as string | undefined) ||
  ''
).trim();

export function hasBackgroundGeminiKey(): boolean {
  return BACKGROUND_GEMINI_API_KEY.length > 0;
}

export function hasActiveGeminiKey(providerConfig?: FrontierProviderConfig): boolean {
  if (providerConfig?.mode === 'openai') return false;
  return Boolean(providerConfig?.apiKey?.trim() || BACKGROUND_GEMINI_API_KEY);
}

function getEffectiveGeminiKey(providerConfig?: FrontierProviderConfig): string {
  if (providerConfig?.mode === 'openai') return '';
  return providerConfig?.apiKey?.trim() || BACKGROUND_GEMINI_API_KEY;
}

let cachedFirebaseApp: FirebaseApp | null = null;
let firebaseAiOperational: boolean | null = null;
let firebaseVisionOperational: boolean | null = null;

// Cache discovered live model rankings per key fingerprint so we only list models once per session
const discoveredModelCache = new Map<string, string[]>();
const genAiClientCache = new Map<string, GoogleGenAI>();

function getGenAiClient(apiKey: string): GoogleGenAI {
  let client = genAiClientCache.get(apiKey);
  if (!client) {
    client = new GoogleGenAI({ apiKey });
    genAiClientCache.set(apiKey, client);
  }
  return client;
}

function getTrackDynoFirebaseApp(): FirebaseApp {
  if (cachedFirebaseApp) return cachedFirebaseApp;
  const existing = getApps();
  cachedFirebaseApp = existing.length > 0 ? existing[0] : initializeApp(FIREBASE_WEB_CONFIG);
  return cachedFirebaseApp;
}

const EXCLUDED_SPECIALIZED_MODEL_TOKENS = [
  'tts',
  'image',
  'banana',
  'embedding',
  'transcribe',
  'omni',
  'imagen',
  'veo',
  'lyria',
  'aqa',
  'decision',
  'robotics',
  'computer-use',
  'live',
];

function scoreDiscoveredGeminiModel(modelId: string): number {
  const lower = modelId.toLowerCase();
  if (!lower.startsWith('gemini-')) return -1;
  if (lower.startsWith('gemini-1.') || lower.startsWith('gemini-2.')) return -1;
  if (EXCLUDED_SPECIALIZED_MODEL_TOKENS.some((tok) => lower.includes(tok))) return -1;

  const verMatch = lower.match(/^gemini-(\d+(?:\.\d+)?)/);
  const versionNum = verMatch ? parseFloat(verMatch[1]) : 0;
  if (!Number.isFinite(versionNum) || versionNum < 3) return -1;

  // Higher generation wins automatically (e.g. Gemini 4.5 / Gemini 5 > Gemini 4 > Gemini 3.5)
  let score = versionNum * 1000;

  // Within the same major/minor generation, prefer fast interactive flagship general-purpose models first
  if (lower.includes('hydrogen')) score += 90;
  else if (lower.includes('argon')) score += 80;
  else if (lower.includes('carbon')) score += 70;
  else if (lower.includes('pro') && !lower.includes('preview')) score += 65;
  else if (lower.includes('flash') && !lower.includes('lite')) score += 60;
  else if (lower.includes('flash-lite')) score += 40;

  // Prefer GA models slightly over dated experimental snapshots within the same tier
  if (lower.includes('exp') || lower.includes('preview')) score -= 8;

  return score;
}

async function discoverLatestGeminiModelsForKey(apiKey: string): Promise<string[]> {
  const fingerprint = apiKey.slice(0, 8) + ':' + apiKey.length;
  const cached = discoveredModelCache.get(fingerprint);
  if (cached) return cached;

  try {
    const resp = await withTimeout(
      fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100', {
        headers: { 'x-goog-api-key': apiKey },
      }),
      2600
    );
    if (resp.ok) {
      const json = (await resp.json()) as {
        models?: Array<{
          name?: string;
          supportedGenerationMethods?: string[];
        }>;
      };
      const ranked = (json.models || [])
        .map((m) => ({
          id: (m.name || '').replace(/^models\//, ''),
          methods: m.supportedGenerationMethods || [],
        }))
        .filter(
          (m) =>
            m.id.length > 0 &&
            (m.methods.length === 0 || m.methods.includes('generateContent'))
        )
        .map((m) => ({ id: m.id, score: scoreDiscoveredGeminiModel(m.id) }))
        .filter((m) => m.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((m) => m.id);

      const merged = Array.from(new Set([...ranked, ...KNOWN_LATEST_GEMINI_CANDIDATES]));
      discoveredModelCache.set(fingerprint, merged);
      return merged;
    }
  } catch {
    // Fall back to known latest Gemini 4 model order
  }

  discoveredModelCache.set(fingerprint, KNOWN_LATEST_GEMINI_CANDIDATES);
  return KNOWN_LATEST_GEMINI_CANDIDATES;
}

async function resolveGeminiCandidateChain(
  apiKey: string,
  requestedModel?: string | null
): Promise<string[]> {
  const trimmed = (requestedModel || '').trim();
  const isAutoLatest =
    !trimmed ||
    trimmed === LATEST_GEMINI_MODEL_ALIAS ||
    trimmed === 'offline-edge-v1' ||
    trimmed.startsWith('gemini-2.') ||
    trimmed.startsWith('gemini-1.');

  const discovered = await discoverLatestGeminiModelsForKey(apiKey);
  if (isAutoLatest) {
    return discovered;
  }
  return Array.from(new Set([trimmed, ...discovered]));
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

async function runGeminiTextInteraction(opts: {
  apiKey: string;
  requestedModel?: string | null;
  systemInstruction: string;
  input: string;
  jsonOutput?: boolean;
  timeoutMs: number;
}): Promise<{ text: string; modelUsed: string } | null> {
  const client = getGenAiClient(opts.apiKey);
  const candidates = await resolveGeminiCandidateChain(opts.apiKey, opts.requestedModel);

  for (const modelName of candidates.slice(0, 4)) {
    try {
      // 1. Primary modern Interactions API (`@google/genai` >= 3.2)
      const interaction = await withTimeout(
        client.interactions.create({
          model: modelName,
          system_instruction: opts.systemInstruction,
          input: opts.jsonOutput
            ? `${opts.input}\n\nReturn ONLY valid JSON with no markdown fences.`
            : opts.input,
          generation_config: {
            thinking_level: 'low',
          },
          store: false,
        }),
        opts.timeoutMs
      );
      const out = (interaction.output_text || '').trim();
      if (out) {
        return { text: out, modelUsed: modelName };
      }
    } catch {
      // Fallback check via v1beta generateContent in case a specific model SKU only exposes generateContent
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelName
        )}:generateContent`;
        const resp = await withTimeout(
          fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': opts.apiKey,
            },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: opts.systemInstruction }] },
              contents: [{ role: 'user', parts: [{ text: opts.input }] }],
              generationConfig: opts.jsonOutput
                ? { temperature: 0.2, responseMimeType: 'application/json' }
                : { temperature: 0.25, maxOutputTokens: 1400 },
            }),
          }),
          opts.timeoutMs
        );
        if (resp.ok) {
          const j = await resp.json();
          const text = (j?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
          if (text) {
            return { text, modelUsed: modelName };
          }
        }
      } catch {
        // Try next latest candidate model
      }
    }
  }

  return null;
}

export async function generateRuntimeJson<T>(
  prompt: string,
  systemInstruction: string,
  providerConfig?: FrontierProviderConfig,
  timeoutMs = 7500
): Promise<{ data: T; engineBadge: string } | null> {
  const isOffline =
    typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isOffline) return null;

  const geminiKey = getEffectiveGeminiKey(providerConfig);
  if (geminiKey) {
    try {
      const res = await runGeminiTextInteraction({
        apiKey: geminiKey,
        requestedModel: providerConfig?.modelName,
        systemInstruction,
        input: prompt,
        jsonOutput: true,
        timeoutMs,
      });
      if (res) {
        return {
          data: parseLooseJson<T>(res.text),
          engineBadge: `Gemini • ${res.modelUsed}`,
        };
      }
    } catch {
      // Fall through cleanly
    }
  }

  const openAiKey = providerConfig?.mode === 'openai' ? providerConfig.apiKey?.trim() : '';
  if (openAiKey) {
    try {
      const modelName = providerConfig?.modelName?.trim() || 'gpt-4o-mini';
      const resp = await withTimeout(
        fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify({
            model: modelName,
            temperature: 0.2,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: systemInstruction },
              { role: 'user', content: prompt },
            ],
          }),
        }),
        timeoutMs
      );
      if (resp.ok) {
        const j = await resp.json();
        const text = j?.choices?.[0]?.message?.content || '';
        if (text) {
          return {
            data: parseLooseJson<T>(text),
            engineBadge: `OpenAI • ${modelName}`,
          };
        }
      }
    } catch {
      // Fall through cleanly
    }
  }

  // Zero-key Serverless Firebase AI Logic fallback
  if (firebaseAiOperational !== false) {
    const app = getTrackDynoFirebaseApp();
    const ai = getAI(app, { backend: new GoogleAIBackend() });
    for (const candidateModel of [DEFAULT_GEMINI_MODEL, FALLBACK_GEMINI_MODEL]) {
      try {
        const model = getGenerativeModel(ai, {
          model: candidateModel,
          systemInstruction,
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        });
        const result = await withTimeout(model.generateContent(prompt), timeoutMs);
        const rawText = result.response.text();
        if (rawText) {
          const parsed = parseLooseJson<T>(rawText);
          firebaseAiOperational = true;
          return {
            data: parsed,
            engineBadge: `Firebase AI • ${candidateModel}`,
          };
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('config not found') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY')) {
          firebaseAiOperational = false;
          break;
        }
      }
    }
  }

  return null;
}

export interface RuntimeChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Generates a natural-language Markdown response for AI Mode (summaries, clarifications, Q&A, disputes).
 * Defaults to the latest Gemini model using the background (or explicit) Gemini API key,
 * then Firebase AI Logic, or returns null so the caller can use the deterministic physics responder.
 */
export async function generateRuntimeChatMarkdown(
  userQuestion: string,
  systemInstruction: string,
  history: RuntimeChatTurn[] = [],
  providerConfig?: FrontierProviderConfig,
  timeoutMs = 22000
): Promise<{ text: string; engineBadge: string } | null> {
  const isOffline =
    typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isOffline) return null;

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

  // 1. Default: Latest Gemini model via background key (`VITE_GEMINI_API_KEY`) or explicit user key
  const geminiKey = getEffectiveGeminiKey(providerConfig);
  if (geminiKey) {
    const res = await runGeminiTextInteraction({
      apiKey: geminiKey,
      requestedModel: providerConfig?.modelName,
      systemInstruction,
      input: fullPrompt,
      jsonOutput: false,
      timeoutMs,
    });
    if (res) {
      return {
        text: res.text,
        engineBadge: `Gemini • ${res.modelUsed}`,
      };
    }
  }

  // 2. Optional explicit OpenAI API key
  const openAiKey = providerConfig?.mode === 'openai' ? providerConfig.apiKey?.trim() : '';
  if (openAiKey) {
    try {
      const modelName = providerConfig?.modelName?.trim() || 'gpt-4o';
      const resp = await withTimeout(
        fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify({
            model: modelName,
            temperature: 0.25,
            max_tokens: 1200,
            messages: [
              { role: 'system', content: systemInstruction },
              ...trimmedHistory.map((t) => ({ role: t.role, content: t.content })),
              { role: 'user', content: userQuestion },
            ],
          }),
        }),
        timeoutMs
      );
      if (resp.ok) {
        const j = await resp.json();
        const text = (j?.choices?.[0]?.message?.content || '').trim();
        if (text) {
          return {
            text,
            engineBadge: `OpenAI • ${modelName}`,
          };
        }
      }
    } catch {
      // Fall through cleanly
    }
  }

  // 3. Zero-key Serverless Firebase AI Logic fallback
  if (firebaseAiOperational !== false) {
    const app = getTrackDynoFirebaseApp();
    const ai = getAI(app, { backend: new GoogleAIBackend() });
    for (const candidateModel of [DEFAULT_GEMINI_MODEL, FALLBACK_GEMINI_MODEL]) {
      try {
        const model = getGenerativeModel(ai, {
          model: candidateModel,
          systemInstruction,
          generationConfig: {
            temperature: 0.25,
            maxOutputTokens: 1200,
          },
        });
        const result = await withTimeout(model.generateContent(fullPrompt), timeoutMs);
        const rawText = (result.response.text() || '').trim();
        if (rawText) {
          firebaseAiOperational = true;
          return {
            text: rawText,
            engineBadge: `Firebase AI • ${candidateModel}`,
          };
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('config not found') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY')) {
          firebaseAiOperational = false;
          break;
        }
      }
    }
  }

  return null;
}

function dataUrlToInlinePart(
  dataUrl: string | undefined | null
): { inlineData: { mimeType: string; data: string } } | null {
  if (typeof dataUrl !== 'string' || !dataUrl) return null;
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return {
    inlineData: {
      mimeType: match[1],
      data: match[2],
    },
  };
}

export async function generateRuntimeVisionJson<T>(
  prompt: string,
  systemInstruction: string,
  imageDataUrls: string[],
  providerConfig?: FrontierProviderConfig,
  timeoutMs = 22000
): Promise<{ data: T; engineBadge: string } | null> {
  const isOffline =
    typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isOffline || imageDataUrls.length === 0) return null;

  const inlineParts = imageDataUrls
    .slice(0, 4)
    .map(dataUrlToInlinePart)
    .filter((p): p is { inlineData: { mimeType: string; data: string } } => p !== null);

  if (inlineParts.length === 0) return null;

  // 1. Default: Latest Gemini multimodal vision via background key (`VITE_GEMINI_API_KEY`) or explicit key
  const geminiKey = getEffectiveGeminiKey(providerConfig);
  if (geminiKey) {
    const client = getGenAiClient(geminiKey);
    const candidates = await resolveGeminiCandidateChain(geminiKey, providerConfig?.modelName);

    for (const modelName of candidates.slice(0, 4)) {
      try {
        const interaction = await withTimeout(
          client.interactions.create({
            model: modelName,
            system_instruction: systemInstruction,
            input: [
              {
                type: 'text',
                text: `${prompt}\n\nReturn ONLY valid JSON with no markdown fences.`,
              },
              ...inlineParts.map((p) => ({
                type: 'image' as const,
                data: p.inlineData.data,
                mime_type: p.inlineData.mimeType as
                  | 'image/jpeg'
                  | 'image/png'
                  | 'image/webp'
                  | 'image/gif',
              })),
            ],
            generation_config: {
              thinking_level: 'low',
            },
            store: false,
          }),
          timeoutMs
        );
        const out = (interaction.output_text || '').trim();
        if (out) {
          return {
            data: parseLooseJson<T>(out),
            engineBadge: `Gemini Vision • ${modelName}`,
          };
        }
      } catch {
        // Fallback check via v1beta generateContent
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            modelName
          )}:generateContent`;
          const resp = await withTimeout(
            fetch(url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': geminiKey,
              },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemInstruction }] },
                contents: [
                  {
                    role: 'user',
                    parts: [{ text: prompt }, ...inlineParts],
                  },
                ],
                generationConfig: {
                  temperature: 0.1,
                  responseMimeType: 'application/json',
                },
              }),
            }),
            timeoutMs
          );
          if (resp.ok) {
            const j = await resp.json();
            const text = j?.candidates?.[0]?.content?.parts?.[0]?.text || '';
            if (text) {
              return {
                data: parseLooseJson<T>(text),
                engineBadge: `Gemini Vision • ${modelName}`,
              };
            }
          }
        } catch {
          // Try next latest candidate model
        }
      }
    }
  }

  const openAiKey = providerConfig?.mode === 'openai' ? providerConfig.apiKey?.trim() : '';
  if (openAiKey) {
    try {
      const modelName = providerConfig?.modelName?.trim() || 'gpt-4o';
      const userContent: Record<string, unknown>[] = [{ type: 'text', text: prompt }];
      for (const url of imageDataUrls.slice(0, 4)) {
        userContent.push({
          type: 'image_url',
          image_url: { url },
        });
      }
      const resp = await withTimeout(
        fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify({
            model: modelName,
            temperature: 0.1,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: systemInstruction },
              { role: 'user', content: userContent },
            ],
          }),
        }),
        timeoutMs
      );
      if (resp.ok) {
        const j = await resp.json();
        const text = j?.choices?.[0]?.message?.content || '';
        if (text) {
          return {
            data: parseLooseJson<T>(text),
            engineBadge: `OpenAI Vision • ${modelName}`,
          };
        }
      }
    } catch {
      // Fall through to Firebase AI Logic
    }
  }

  // 2. Zero-key Serverless Firebase AI Logic Multimodal Vision fallback
  if (firebaseVisionOperational !== false) {
    const app = getTrackDynoFirebaseApp();
    const ai = getAI(app, { backend: new GoogleAIBackend() });
    for (const candidateModel of [DEFAULT_GEMINI_MODEL, FALLBACK_GEMINI_MODEL]) {
      try {
        const model = getGenerativeModel(ai, {
          model: candidateModel,
          systemInstruction,
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
          },
        });
        const fbInlineParts = inlineParts.map((p) => ({
          type: 'inlineData' as const,
          inlineData: p.inlineData,
        }));
        const result = await withTimeout(
          model.generateContent([prompt, ...fbInlineParts]),
          timeoutMs
        );
        const rawText = result.response.text();
        if (rawText) {
          const parsed = parseLooseJson<T>(rawText);
          firebaseVisionOperational = true;
          return {
            data: parsed,
            engineBadge: `Firebase AI Vision • ${candidateModel}`,
          };
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('config not found') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY')) {
          firebaseVisionOperational = false;
          break;
        }
      }
    }
  }

  return null;
}
