import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Load services/api/.env into process.env if present. */
export function loadLocalEnv() {
  try {
    const envPath = path.join(__dirname, '..', '.env');
    if (!fs.existsSync(envPath)) return;
    for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (key && process.env[key] === undefined) process.env[key] = value;
    }
  } catch {
    // optional
  }
}

// Match vocab tracker: prefer Flash-Lite for latency.
const GEMINI_LITE_MODELS = [
  'gemini-flash-lite-latest',
  'gemini-2.5-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
];

const GEMINI_FLASH_FALLBACKS = ['gemini-flash-latest', 'gemini-2.5-flash'];

const RETRYABLE = new Set([429, 503]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function endpoint(model) {
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

function getApiKey() {
  return String(process.env.GEMINI_API_KEY || '').trim();
}

function buildBody(systemPrompt, userPrompt, model, maxOutputTokens = 4096) {
  const generationConfig = {
    temperature: 0.3,
    maxOutputTokens,
    responseMimeType: 'application/json',
  };
  // Lite rejects thinkingConfig; full Flash stays faster with budget 0.
  if (!/lite/i.test(model)) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }
  return {
    system_instruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    generationConfig,
  };
}

async function callModel(apiKey, model, systemPrompt, userPrompt, parentSignal, perAttemptMs, maxOutputTokens) {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  parentSignal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), perAttemptMs);
  try {
    const res = await fetch(`${endpoint(model)}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(buildBody(systemPrompt, userPrompt, model, maxOutputTokens)),
    });
    return res;
  } finally {
    clearTimeout(timer);
    parentSignal?.removeEventListener('abort', onAbort);
  }
}

export async function geminiJson(systemPrompt, userPrompt, options = {}) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY missing. Create services/api/.env with GEMINI_API_KEY=...');
  }

  const timeoutMs = options.timeoutMs ?? 45000;
  const perAttemptMs = options.perAttemptMs ?? 18000;
  const liteOnly = options.liteOnly !== false;
  const preferFlash = options.preferFlash === true;
  const models = preferFlash
    ? [...GEMINI_FLASH_FALLBACKS, ...GEMINI_LITE_MODELS]
    : liteOnly
      ? GEMINI_LITE_MODELS
      : [...GEMINI_LITE_MODELS, ...GEMINI_FLASH_FALLBACKS];
  const maxOutputTokens = options.maxOutputTokens ?? 4096;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let lastError = 'Gemini request failed.';
    for (const model of models) {
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        let res;
        try {
          res = await callModel(apiKey, model, systemPrompt, userPrompt, controller.signal, perAttemptMs, maxOutputTokens);
        } catch (error) {
          if (error instanceof Error && error.name === 'AbortError') {
            if (controller.signal.aborted) throw error;
            lastError = `Model ${model} timed out.`;
            break;
          }
          throw error;
        }

        if (res.status === 404 || res.status === 400) {
          const detail = await res.text().catch(() => '');
          lastError = `Model ${model} rejected (${res.status}).`;
          if (detail) lastError += ` ${detail.slice(0, 120)}`;
          break;
        }

        if (RETRYABLE.has(res.status)) {
          lastError = `Gemini busy (${res.status}).`;
          if (attempt < 2) {
            await sleep(300 * attempt);
            continue;
          }
          break;
        }

        if (!res.ok) {
          const detail = await res.text().catch(() => '');
          lastError = `Gemini request failed (${res.status}). ${detail.slice(0, 220) || res.statusText}`;
          break;
        }

        const payload = await res.json();
        if (payload?.error?.message) {
          lastError = payload.error.message;
          break;
        }

        const candidate = payload?.candidates?.[0];
        const finishReason = String(candidate?.finishReason || '');
        if (/SAFETY|BLOCK|RECITATION/i.test(finishReason) || !candidate) {
          lastError = `Gemini blocked or returned no content (${finishReason || 'empty'}).`;
          break;
        }

        const text = candidate?.content?.parts?.map((part) => part.text || '').join('') || '';
        if (!text.trim()) {
          lastError = `Gemini returned empty text (${finishReason || 'no parts'}).`;
          break;
        }

        try {
          return parseJsonLoose(text);
        } catch (parseErr) {
          lastError = parseErr instanceof Error ? parseErr.message : 'Gemini returned invalid JSON.';
          break;
        }
      }
    }
    throw new Error(`${lastError} Try again in a moment.`);
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Gemini timed out.');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function parseJsonLoose(text) {
  const cleaned = String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const startObj = cleaned.indexOf('{');
    const startArr = cleaned.indexOf('[');
    let start = -1;
    if (startObj >= 0 && (startArr < 0 || startObj < startArr)) start = startObj;
    else if (startArr >= 0) start = startArr;
    if (start < 0) throw new Error('Gemini returned invalid JSON.');
    const endChar = cleaned[start] === '[' ? ']' : '}';
    const end = cleaned.lastIndexOf(endChar);
    if (end <= start) throw new Error('Gemini returned invalid JSON.');
    return JSON.parse(cleaned.slice(start, end + 1));
  }
}
