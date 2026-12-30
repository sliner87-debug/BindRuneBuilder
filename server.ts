import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { GoogleGenAI } from '@google/genai';
import {
  ALLOWED_MODELS,
  PROVIDER_CATALOG,
  type AssistantBlueprint,
  type AssistantBlueprintRune,
  type AssistantCanvasContextPayload,
  type AssistantChatMessageInput,
  type AssistantChatResponse,
  type AssistantCitation,
  type AssistantMode,
  type AssistantModelId,
  type BindRuneAnalysis,
  type ConstituentItem,
  type GeometrySummaryPayload,
  type InterpretationItem,
  type ModelOption,
  type PhantomRuneItem,
  type PlacedRunePayload,
  type ProviderId,
  type ProviderStatusMap,
  type RuneSuggestionResponse,
  type SuggestedRefinement,
  type WyrdPracticeMode,
  type WyrdReadingResponse,
  type WyrdVocalGuide,
  type WyrdVocalRuneGuide,
  type WyrdVoiceId,
} from './src/shared/providers.ts';
import { RUNE_MAP } from './src/data/elderFuthark.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ANALYSIS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    summary: {
      type: 'string',
      description: 'Exactly 2 crisp sentences synthesizing the overall bind-rune composition and purpose.',
    },
    architecture: {
      type: 'string',
      description:
        'Structural category, e.g. "Same-Stave Spine", "Shared-Axis Ligature", "Mirrored Symmetry", "Enclosure", or "Hybrid".',
    },
    intentionAlignment: {
      type: 'string',
      description:
        'Concise evaluation (1-2 sentences) of how well the rune selection, orientations, and geometry serve the user stated intention, or general thematic coherence if no intention was supplied.',
    },
    constituentBreakdown: {
      type: 'array',
      description: 'Each placed rune with its orientation and compositional role.',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          orientation: { type: 'string' },
          role: { type: 'string' },
        },
        required: ['name', 'orientation', 'role'],
      },
    },
    phantomRunes: {
      type: 'array',
      description:
        'Unintended or emergent Elder Futhark runes formed accidentally by stroke intersections or negative space.',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          note: { type: 'string' },
        },
        required: ['name', 'note'],
      },
    },
    interpretations: {
      type: 'array',
      description: 'Exactly 3 distinct potential meanings with concise title and description.',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
        },
        required: ['title', 'description'],
      },
    },
    geometricNotes: {
      type: 'array',
      description: 'Practical visual/drafting refinement suggestions for clarity, balance, and stroke fusion.',
      items: { type: 'string' },
    },
    suggestedRefinements: {
      type: 'array',
      description:
        'Up to 3 concrete numeric adjustments targeting placed rune uids to improve stave alignment, clear accidental phantom shapes, or match the stated intention.',
      items: {
        type: 'object',
        properties: {
          targetUid: { type: 'string' },
          runeName: { type: 'string' },
          actionLabel: { type: 'string' },
          rationale: { type: 'string' },
          patch: {
            type: 'object',
            properties: {
              x: { type: 'number' },
              y: { type: 'number' },
              scale: { type: 'number' },
              rotation: { type: 'number' },
            },
          },
        },
        required: ['targetUid', 'runeName', 'actionLabel', 'rationale', 'patch'],
      },
    },
  },
  required: [
    'summary',
    'architecture',
    'intentionAlignment',
    'constituentBreakdown',
    'phantomRunes',
    'interpretations',
    'geometricNotes',
    'suggestedRefinements',
  ],
};

const SYSTEM_INSTRUCTION = `You are a master runic epigrapher and vector typographer specializing in Elder Futhark bind-rune geometry.
Inspect THREE sources together:
1) The attached monochrome PNG silhouette.
2) The structured rune coordinate JSON (each placed rune has a unique "uid", canvas coordinates on a 560x560 grid with center spine x=280 and midline y=280, scale 0.5-2.5, rotation 0-359).
3) The exact client-computed vector intersection summary (segment crossings, collinear shared staves, closed negative-space regions, and safe-area overflows).

Return strictly valid JSON matching the requested schema. Do not wrap in prose outside the JSON object.
Always provide:
- summary: exactly 2 sentences synthesizing the bind-rune.
- architecture: concise classification (Same-Stave Spine, Shared-Axis Ligature, Mirrored Symmetry, Enclosure, or Hybrid).
- intentionAlignment: 1-2 sentences evaluating how well the composition aligns with the user's stated Intention (or noting its core cohesive theme if no intention was supplied).
- constituentBreakdown: one entry per placed rune explaining orientation (Upright, Merkstave, Tilted, Mirrored) and role.
- phantomRunes: unintended/emergent Elder Futhark runes grounded in the actual crossings and negative-space loops (empty array only when a single unmodified rune or zero unintended shapes exist).
- interpretations: exactly 3 distinct, grounded thematic interpretations.
- geometricNotes: 2 to 4 practical drafting refinements.
- suggestedRefinements: 1 to 3 concrete numeric adjustments targeting specific placed rune "uid" values from the input array (snap x/y to multiples of 20 within [60, 500], scale within [0.5, 2.5], rotation within [0, 345]). Keep actionLabel short like "Snap Algiz to spine x=280" or "Scale Othala to 1.2x".`;

// --- Per-IP Sliding Window Rate Limiter ---
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 20;
const ipHits = new Map<string, number[]>();

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const existing = (ipHits.get(ip) ?? []).filter((ts) => ts > cutoff);
  if (existing.length >= RATE_MAX_REQUESTS) {
    const oldest = existing[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_WINDOW_MS - now) / 1000));
    ipHits.set(ip, existing);
    return { allowed: false, retryAfterSec };
  }
  existing.push(now);
  ipHits.set(ip, existing);
  return { allowed: true, retryAfterSec: 0 };
}

// --- Cached Live Vision Model Discovery ---
const MODEL_CACHE_TTL_MS = 10 * 60 * 1000;
interface CachedModelsEntry {
  models: ModelOption[];
  source: 'live' | 'fallback';
  fetchedAt: number;
}
const modelCache = new Map<ProviderId, CachedModelsEntry>();
const dynamicAllowlist: Record<ProviderId, Set<string>> = {
  gemini: new Set(ALLOWED_MODELS.gemini),
  huggingface: new Set(ALLOWED_MODELS.huggingface),
  openrouter: new Set(ALLOWED_MODELS.openrouter),
};

function mergeCuratedAndLive(
  curated: ModelOption[],
  live: ModelOption[]
): ModelOption[] {
  const byId = new Map<string, ModelOption>();
  for (const m of curated) byId.set(m.id, m);
  for (const m of live) {
    if (!byId.has(m.id)) {
      byId.set(m.id, m);
    }
  }
  return Array.from(byId.values()).slice(0, 40);
}

async function discoverModelsForProvider(
  provider: ProviderId
): Promise<{ models: ModelOption[]; source: 'live' | 'fallback' }> {
  const curated =
    PROVIDER_CATALOG.find((p) => p.id === provider)?.models ?? [];
  if (provider === 'gemini') {
    return { models: curated, source: 'live' };
  }

  const cached = modelCache.get(provider);
  if (cached && Date.now() - cached.fetchedAt < MODEL_CACHE_TTL_MS) {
    return { models: cached.models, source: cached.source };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    let discovered: ModelOption[] = [];

    if (provider === 'openrouter') {
      const headers: Record<string, string> = {};
      const key = process.env.OPENROUTER_API_KEY?.trim();
      if (key) headers.Authorization = `Bearer ${key}`;

      const res = await fetch(
        'https://openrouter.ai/api/v1/models?input_modalities=image',
        { headers, signal: controller.signal }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          data?: Array<{
            id?: string;
            name?: string;
            architecture?: {
              input_modalities?: string[];
              output_modalities?: string[];
            };
          }>;
        };
        const items = Array.isArray(json.data) ? json.data : [];
        discovered = items
          .filter((item) => {
            if (typeof item.id !== 'string' || !item.id.trim()) return false;
            const inMods = item.architecture?.input_modalities ?? [];
            const outMods = item.architecture?.output_modalities ?? ['text'];
            return inMods.includes('image') && outMods.includes('text');
          })
          .slice(0, 35)
          .map((item) => ({
            id: item.id!,
            label: (item.name || item.id!).slice(0, 56),
            note: 'Live vision model',
          }));
      }
    } else if (provider === 'huggingface') {
      const headers: Record<string, string> = {};
      const token = process.env.HF_TOKEN?.trim();
      if (token) headers.Authorization = `Bearer ${token}`;

      // Query warm image-text-to-text models on HuggingFace Hub
      const res = await fetch(
        'https://huggingface.co/api/models?pipeline_tag=image-text-to-text&inference=warm&sort=downloads&direction=-1&limit=30',
        { headers, signal: controller.signal }
      );
      if (res.ok) {
        const items = (await res.json()) as Array<{
          id?: string;
          modelId?: string;
        }>;
        if (Array.isArray(items)) {
          discovered = items
            .map((item) => item.id || item.modelId)
            .filter((id): id is string => typeof id === 'string' && id.includes('/'))
            .slice(0, 30)
            .map((id) => ({
              id,
              label: id.split('/').slice(-1)[0] ?? id,
              note: 'Warm HF vision model',
            }));
        }
      }
    }

    clearTimeout(timer);

    if (discovered.length > 0) {
      const merged = mergeCuratedAndLive(curated, discovered);
      for (const m of merged) dynamicAllowlist[provider].add(m.id);
      modelCache.set(provider, {
        models: merged,
        source: 'live',
        fetchedAt: Date.now(),
      });
      return { models: merged, source: 'live' };
    }
  } catch {
    clearTimeout(timer);
  }

  modelCache.set(provider, {
    models: curated,
    source: 'fallback',
    fetchedAt: Date.now(),
  });
  return { models: curated, source: 'fallback' };
}

function getProviderStatuses(): ProviderStatusMap {
  return {
    gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
    huggingface: Boolean(process.env.HF_TOKEN?.trim()),
    openrouter: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
  };
}

function isProviderId(val: unknown): val is ProviderId {
  return val === 'gemini' || val === 'huggingface' || val === 'openrouter';
}

function sanitizeRunes(raw: unknown): PlacedRunePayload[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 5) return null;
  const cleaned: PlacedRunePayload[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const obj = item as Record<string, unknown>;
    if (
      typeof obj.uid !== 'string' ||
      typeof obj.id !== 'string' ||
      typeof obj.name !== 'string' ||
      typeof obj.aett !== 'string' ||
      typeof obj.x !== 'number' ||
      !Number.isFinite(obj.x) ||
      typeof obj.y !== 'number' ||
      !Number.isFinite(obj.y) ||
      typeof obj.scale !== 'number' ||
      !Number.isFinite(obj.scale) ||
      typeof obj.rotation !== 'number' ||
      !Number.isFinite(obj.rotation)
    ) {
      return null;
    }
    cleaned.push({
      uid: obj.uid.slice(0, 60),
      id: obj.id.slice(0, 40),
      name: obj.name.slice(0, 40),
      aett: obj.aett.slice(0, 40),
      x: Math.round(obj.x),
      y: Math.round(obj.y),
      scale: Number(obj.scale.toFixed(2)),
      rotation: Math.round(obj.rotation),
      flippedX: Boolean(obj.flippedX),
      flippedY: Boolean(obj.flippedY),
      isMerkstave: Boolean(obj.isMerkstave),
    });
  }
  return cleaned;
}

function sanitizeGeometry(raw: unknown): GeometrySummaryPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const crossings = Array.isArray(obj.crossings)
    ? obj.crossings
        .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
        .slice(0, 20)
        .map((c) => ({
          x: Math.round(Number(c.x) || 0),
          y: Math.round(Number(c.y) || 0),
          runes: Array.isArray(c.runes)
            ? c.runes.map((r) => String(r).slice(0, 32)).slice(0, 5)
            : [],
        }))
    : [];
  const sharedStaves = Array.isArray(obj.sharedStaves)
    ? obj.sharedStaves
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .slice(0, 10)
        .map((s) => ({
          x1: Math.round(Number(s.x1) || 0),
          y1: Math.round(Number(s.y1) || 0),
          x2: Math.round(Number(s.x2) || 0),
          y2: Math.round(Number(s.y2) || 0),
          runes: Array.isArray(s.runes)
            ? s.runes.map((r) => String(r).slice(0, 32)).slice(0, 5)
            : [],
        }))
    : [];
  return {
    intersectionCount: Math.max(0, Math.round(Number(obj.intersectionCount) || 0)),
    sharedStaveCount: Math.max(0, Math.round(Number(obj.sharedStaveCount) || 0)),
    closedRegionCount: Math.max(0, Math.round(Number(obj.closedRegionCount) || 0)),
    outOfBoundsNames: Array.isArray(obj.outOfBoundsNames)
      ? obj.outOfBoundsNames.map((n) => String(n).slice(0, 32)).slice(0, 5)
      : [],
    crossings,
    sharedStaves,
  };
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  try {
    const parsed = JSON.parse(candidate);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Fallback to locating outermost braces
  }

  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start !== -1 && end > start) {
    const slice = candidate.slice(start, end + 1);
    const parsed = JSON.parse(slice);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  }

  throw new Error('Model returned text that could not be parsed as structured JSON.');
}

function normalizeRefinements(
  raw: unknown,
  placedRunes: PlacedRunePayload[]
): SuggestedRefinement[] {
  if (!Array.isArray(raw)) return [];
  const validUids = new Set(placedRunes.map((r) => r.uid));
  const out: SuggestedRefinement[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object' || out.length >= 3) continue;
    const obj = item as Record<string, unknown>;
    let targetUid = typeof obj.targetUid === 'string' ? obj.targetUid.trim() : '';
    const runeName = typeof obj.runeName === 'string' ? obj.runeName.trim() : '';

    if (!validUids.has(targetUid)) {
      const matched = placedRunes.find(
        (r) => r.name.toLowerCase() === runeName.toLowerCase()
      );
      if (!matched) continue;
      targetUid = matched.uid;
    }

    const rawPatch =
      obj.patch && typeof obj.patch === 'object'
        ? (obj.patch as Record<string, unknown>)
        : {};
    const patch: SuggestedRefinement['patch'] = {};

    if (typeof rawPatch.x === 'number' && Number.isFinite(rawPatch.x)) {
      patch.x = Math.max(40, Math.min(520, Math.round(rawPatch.x / 20) * 20));
    }
    if (typeof rawPatch.y === 'number' && Number.isFinite(rawPatch.y)) {
      patch.y = Math.max(40, Math.min(520, Math.round(rawPatch.y / 20) * 20));
    }
    if (typeof rawPatch.scale === 'number' && Number.isFinite(rawPatch.scale)) {
      patch.scale = Math.min(2.5, Math.max(0.5, Number(rawPatch.scale.toFixed(2))));
    }
    if (typeof rawPatch.rotation === 'number' && Number.isFinite(rawPatch.rotation)) {
      const norm = ((Math.round(rawPatch.rotation) % 360) + 360) % 360;
      patch.rotation = norm;
    }

    if (Object.keys(patch).length === 0) continue;

    out.push({
      targetUid,
      runeName:
        runeName ||
        placedRunes.find((r) => r.uid === targetUid)?.name ||
        'Rune',
      actionLabel:
        typeof obj.actionLabel === 'string' && obj.actionLabel.trim()
          ? obj.actionLabel.trim().slice(0, 80)
          : 'Adjust rune placement',
      rationale:
        typeof obj.rationale === 'string' ? obj.rationale.trim().slice(0, 220) : '',
      patch,
    });
  }

  return out;
}

function normalizeAnalysis(
  raw: Record<string, unknown>,
  provider: ProviderId,
  model: string,
  placedRunes: PlacedRunePayload[]
): BindRuneAnalysis {
  const summary =
    typeof raw.summary === 'string' && raw.summary.trim()
      ? raw.summary.trim()
      : 'No summary returned by the model.';
  const architecture =
    typeof raw.architecture === 'string' && raw.architecture.trim()
      ? raw.architecture.trim()
      : 'Hybrid';
  const intentionAlignment =
    typeof raw.intentionAlignment === 'string' && raw.intentionAlignment.trim()
      ? raw.intentionAlignment.trim()
      : 'The constituent runes establish a balanced visual focus along the center spine.';

  const constituentBreakdown: ConstituentItem[] = Array.isArray(raw.constituentBreakdown)
    ? raw.constituentBreakdown
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
        .map((x) => ({
          name: String(x.name ?? 'Rune'),
          orientation: String(x.orientation ?? 'Upright'),
          role: String(x.role ?? ''),
        }))
    : [];

  const phantomRunes: PhantomRuneItem[] = Array.isArray(raw.phantomRunes)
    ? raw.phantomRunes
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
        .map((x) => ({
          name: String(x.name ?? 'Unidentified'),
          note: String(x.note ?? ''),
        }))
    : [];

  const interpretations: InterpretationItem[] = Array.isArray(raw.interpretations)
    ? raw.interpretations
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
        .slice(0, 3)
        .map((x) => ({
          title: String(x.title ?? 'Interpretation'),
          description: String(x.description ?? ''),
        }))
    : [];

  const geometricNotes: string[] = Array.isArray(raw.geometricNotes)
    ? raw.geometricNotes.map((x) => String(x)).filter(Boolean)
    : [];

  const suggestedRefinements = normalizeRefinements(
    raw.suggestedRefinements,
    placedRunes
  );

  return {
    summary,
    architecture,
    intentionAlignment,
    constituentBreakdown,
    phantomRunes,
    interpretations,
    geometricNotes,
    suggestedRefinements,
    provider,
    model,
    analyzedAt: new Date().toISOString(),
  };
}

function buildUserPrompt(
  runes: PlacedRunePayload[],
  intention: string,
  geometry: GeometrySummaryPayload | null
): string {
  const intentionBlock = intention.trim()
    ? `USER INTENTION / BRIEF:\n"${intention.trim()}"`
    : 'USER INTENTION / BRIEF:\n(Not specified — evaluate thematic cohesion and geometric clarity.)';

  const geometryBlock = geometry
    ? `EXACT VECTOR GEOMETRY REPORT:\n${JSON.stringify(geometry, null, 2)}`
    : '';

  return `Analyze this bind-rune PNG snapshot together with the placed Elder Futhark runes (560x560 canvas, vertical spine x=280, midline y=280, 20px snap grid).

${intentionBlock}

PLACED RUNES:
${JSON.stringify(runes, null, 2)}

${geometryBlock}

Inspect the actual stroke intersections, negative-space loops, overlaps, and orientation flags. Respond strictly with valid JSON containing: summary, architecture, intentionAlignment, constituentBreakdown ([{name, orientation, role}]), phantomRunes ([{name, note}]), interpretations (3 items of {title, description}), geometricNotes (string[]), and suggestedRefinements (1-3 items of {targetUid, runeName, actionLabel, rationale, patch: {x?, y?, scale?, rotation?}} referencing exact targetUid values above).`;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Check your key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Dedicated module-scope v1beta audio client for Gemini 3.8 TTS
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const UPSTREAM_TIMEOUT_MS = 28_000;
const RETRYABLE_HTTP_STATUS = new Set([429, 502, 503, 504]);
const GEMINI_FREE_FALLBACK_ORDER = [
  'gemini-3.5-flash-lite',
  'gemini-helium',
  'gemini-4-hydrogen',
] as const;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractErrorStatus(err: unknown): number | undefined {
  if (err && typeof err === 'object' && 'status' in err) {
    const s = Number((err as { status?: unknown }).status);
    if (Number.isFinite(s) && s >= 100) return s;
  }
  const msg = err instanceof Error ? err.message : '';
  const match = msg.match(/\b(400|401|403|404|429|500|502|503|504)\b/);
  return match ? Number(match[1]) : undefined;
}

function isTransientError(err: unknown): boolean {
  const status = extractErrorStatus(err);
  if (status && (status === 429 || status >= 500)) return true;
  const msg = err instanceof Error ? err.message : '';
  return /\b(429|502|503|504|ECONNRESET|ETIMEDOUT|fetch failed|overloaded|unavailable|high demand|timed out)\b/i.test(
    msg
  );
}

async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s.`)),
          ms
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function runWithGeminiModelFallback<T>(
  requestedModel: string,
  runForModel: (candidateModel: string) => Promise<T>,
  fallbackPool: readonly string[] = GEMINI_FREE_FALLBACK_ORDER
): Promise<{ result: T; modelUsed: string }> {
  const candidates = [
    requestedModel,
    ...fallbackPool.filter((m) => m !== requestedModel),
  ];

  let lastError: unknown;
  for (let i = 0; i < candidates.length; i++) {
    const candidateModel = candidates[i];
    const isLastModel = i === candidates.length - 1;
    const maxAttempts = i === 0 ? 2 : 1;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const result = await withTimeout(
          runForModel(candidateModel),
          UPSTREAM_TIMEOUT_MS,
          `Gemini (${candidateModel})`
        );
        return { result, modelUsed: candidateModel };
      } catch (err) {
        lastError = err;
        const transient = isTransientError(err);
        if (!transient) {
          throw err;
        }
        const msg = err instanceof Error ? err.message : '';
        const status = extractErrorStatus(err);
        const skipSameModelRetry =
          !isLastModel &&
          (status === 429 ||
            status === 503 ||
            /high demand|overloaded|unavailable|timed out|quota|rate limit/i.test(msg));
        if (attempt < maxAttempts && !skipSameModelRetry) {
          await delay(650);
          continue;
        }
        if (!isLastModel) {
          console.info(
            `Gemini model "${candidateModel}" unavailable (${msg || 'transient error'}); switching to next free-tier model.`
          );
          break;
        }
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Gemini request failed across available free-tier models.');
}

async function fetchWithTimeoutAndRetry(
  endpoint: string,
  init: RequestInit,
  providerLabel: string,
  maxAttempts: number = 2
): Promise<globalThis.Response> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
    try {
      const response = await fetch(endpoint, {
        ...init,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (RETRYABLE_HTTP_STATUS.has(response.status) && attempt < maxAttempts) {
        await delay(750 * attempt);
        continue;
      }
      return response;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error(
          `${providerLabel} timed out after ${UPSTREAM_TIMEOUT_MS / 1000}s. Try again or switch to Gemini 3.5 Flash-Lite.`
        );
      }
      if (attempt < maxAttempts && isTransientError(err)) {
        await delay(750 * attempt);
        continue;
      }
      throw err;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error(`${providerLabel} request failed.`);
}

async function analyzeWithGemini(
  imageBase64: string,
  runes: PlacedRunePayload[],
  intention: string,
  geometry: GeometrySummaryPayload | null,
  model: string
): Promise<BindRuneAnalysis> {
  const ai = getGeminiClient();
  const prompt = buildUserPrompt(runes, intention, geometry);

  const { result: interaction, modelUsed } = await runWithGeminiModelFallback(
    model,
    (candidateModel) =>
      ai.interactions.create({
        model: candidateModel,
        system_instruction: SYSTEM_INSTRUCTION,
        ...(candidateModel === 'gemini-helium'
          ? { generation_config: { thinking_level: 'minimal' as const } }
          : candidateModel === 'gemini-4-hydrogen'
            ? { generation_config: { thinking_level: 'medium' as const } }
            : {}),
        input: [
          {
            type: 'image',
            mime_type: 'image/png',
            data: imageBase64,
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ANALYSIS_JSON_SCHEMA,
        },
        store: false,
      })
  );

  const text = interaction?.output_text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty analysis response.');
  }

  const parsed = extractJsonObject(text);
  return normalizeAnalysis(parsed, 'gemini', modelUsed, runes);
}

async function analyzeWithOpenAICompatible(params: {
  provider: 'huggingface' | 'openrouter';
  endpoint: string;
  apiKey: string;
  model: string;
  imageBase64: string;
  runes: PlacedRunePayload[];
  intention: string;
  geometry: GeometrySummaryPayload | null;
  extraHeaders?: Record<string, string>;
}): Promise<BindRuneAnalysis> {
  const prompt = buildUserPrompt(params.runes, params.intention, params.geometry);
  const providerLabel = params.provider === 'huggingface' ? 'HuggingFace' : 'OpenRouter';

  const response = await fetchWithTimeoutAndRetry(
    params.endpoint,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.apiKey}`,
        ...(params.extraHeaders ?? {}),
      },
      body: JSON.stringify({
        model: params.model,
        messages: [
          { role: 'system', content: SYSTEM_INSTRUCTION },
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              {
                type: 'image_url',
                image_url: {
                  url: `data:image/png;base64,${params.imageBase64}`,
                },
              },
            ],
          },
        ],
        max_tokens: 1600,
      }),
    },
    providerLabel
  );

  const rawBody = await response.text();
  if (!response.ok) {
    let detail = rawBody.slice(0, 260);
    try {
      const errJson = JSON.parse(rawBody) as { error?: { message?: string } | string };
      if (typeof errJson.error === 'string') {
        detail = errJson.error;
      } else if (errJson.error?.message) {
        detail = errJson.error.message;
      }
    } catch {
      // Keep raw snippet
    }
    throw new Error(`${providerLabel} request failed (${response.status}): ${detail}`);
  }

  const data = JSON.parse(rawBody) as {
    choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
  };

  const content = data.choices?.[0]?.message?.content;
  const text =
    typeof content === 'string'
      ? content
      : Array.isArray(content)
        ? content
            .filter((part) => part.type === 'text' && typeof part.text === 'string')
            .map((part) => part.text)
            .join('\n')
        : '';

  if (!text.trim()) {
    throw new Error('The selected provider returned an empty response.');
  }

  const parsed = extractJsonObject(text);
  return normalizeAnalysis(parsed, params.provider, params.model, params.runes);
}

function formatErrorMessage(err: unknown): { status: number; message: string } {
  const message = err instanceof Error ? err.message : 'Unexpected server error.';
  if (/timed out/i.test(message)) {
    return { status: 504, message };
  }
  if (/\b(API_KEY_INVALID|400)\b/.test(message)) {
    return {
      status: 400,
      message: `${message} Verify your API key in Settings > Secrets.`,
    };
  }
  if (/\b(PERMISSION_DENIED|401|403)\b/.test(message)) {
    return {
      status: 403,
      message: `${message} Check that your key has access in Settings > Secrets.`,
    };
  }
  if (/\b(RESOURCE_EXHAUSTED|429)\b/.test(message)) {
    return {
      status: 429,
      message:
        'Rate limit or quota reached for this provider. Try again shortly or switch to Gemini 3.5 Flash-Lite.',
    };
  }
  if (/\b(503|UNAVAILABLE|high demand|overloaded)\b/i.test(message)) {
    return {
      status: 503,
      message:
        'Gemini models are temporarily experiencing high demand (503). Please retry in a few seconds.',
    };
  }
  if (/not configured/i.test(message)) {
    return { status: 400, message };
  }
  return { status: 500, message };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/providers', (_req: Request, res: Response) => {
    res.json({ providers: getProviderStatuses() });
  });

  app.get('/api/models/:provider', async (req: Request, res: Response) => {
    const provider = req.params.provider;
    if (!isProviderId(provider)) {
      res.status(400).json({ error: 'Unknown provider.' });
      return;
    }
    const result = await discoverModelsForProvider(provider);
    res.json(result);
  });

  app.post('/api/analyze-bindrune', async (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      const rate = checkRateLimit(clientIp);
      if (!rate.allowed) {
        res.setHeader('Retry-After', String(rate.retryAfterSec));
        res.status(429).json({
          error: `Too many analysis requests from this client. Please wait ${rate.retryAfterSec}s before trying again.`,
        });
        return;
      }

      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid JSON request body.' });
        return;
      }

      const rawImage = body.imageBase64;
      if (typeof rawImage !== 'string' || rawImage.length < 32) {
        res.status(400).json({ error: 'A valid PNG snapshot (imageBase64) is required.' });
        return;
      }

      const strippedBase64 = rawImage.replace(/^data:image\/png;base64,/i, '').trim();
      if (!/^[A-Za-z0-9+/=]+$/.test(strippedBase64) || strippedBase64.length > 8_000_000) {
        res.status(400).json({ error: 'PNG snapshot data is malformed or exceeds size limits.' });
        return;
      }

      const runes = sanitizeRunes(body.runes);
      if (!runes) {
        res
          .status(400)
          .json({ error: 'Provide between 1 and 5 valid placed rune records to analyze.' });
        return;
      }

      const intention =
        typeof body.intention === 'string' ? body.intention.trim().slice(0, 240) : '';
      const geometry = sanitizeGeometry(body.geometry);

      const provider: ProviderId = isProviderId(body.provider) ? body.provider : 'gemini';
      if (provider !== 'gemini' && !modelCache.has(provider)) {
        await discoverModelsForProvider(provider);
      }

      const allowedSet = dynamicAllowlist[provider];
      const defaultModel = PROVIDER_CATALOG.find((p) => p.id === provider)!.models[0].id;
      const requestedModel = typeof body.model === 'string' ? body.model : defaultModel;
      if (!allowedSet.has(requestedModel)) {
        res.status(400).json({ error: 'Selected model is not permitted for this provider.' });
        return;
      }

      let result: BindRuneAnalysis;

      if (provider === 'gemini') {
        result = await analyzeWithGemini(
          strippedBase64,
          runes,
          intention,
          geometry,
          requestedModel
        );
      } else if (provider === 'huggingface') {
        const hfToken = process.env.HF_TOKEN?.trim();
        if (!hfToken) {
          res.status(400).json({
            error:
              'HF_TOKEN is not configured on the server. Add HF_TOKEN in Settings > Secrets to use HuggingFace vision models.',
          });
          return;
        }
        result = await analyzeWithOpenAICompatible({
          provider: 'huggingface',
          endpoint: 'https://router.huggingface.co/v1/chat/completions',
          apiKey: hfToken,
          model: requestedModel,
          imageBase64: strippedBase64,
          runes,
          intention,
          geometry,
        });
      } else {
        const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
        if (!openRouterKey) {
          res.status(400).json({
            error:
              'OPENROUTER_API_KEY is not configured on the server. Add OPENROUTER_API_KEY in Settings > Secrets to use OpenRouter models.',
          });
          return;
        }
        const appUrl = process.env.APP_URL?.trim();
        const extraHeaders: Record<string, string> = {
          'X-Title': 'Bind-Rune Forge',
        };
        if (appUrl && /^https?:\/\//i.test(appUrl)) {
          extraHeaders['HTTP-Referer'] = appUrl;
        }
        result = await analyzeWithOpenAICompatible({
          provider: 'openrouter',
          endpoint: 'https://openrouter.ai/api/v1/chat/completions',
          apiKey: openRouterKey,
          model: requestedModel,
          imageBase64: strippedBase64,
          runes,
          intention,
          geometry,
          extraHeaders,
        });
      }

      res.json(result);
    } catch (err) {
      const formatted = formatErrorMessage(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/suggest-rune', async (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      const rate = checkRateLimit(clientIp);
      if (!rate.allowed) {
        res.setHeader('Retry-After', String(rate.retryAfterSec));
        res.status(429).json({
          error: `Too many requests from this client. Wait ${rate.retryAfterSec}s before trying again.`,
        });
        return;
      }

      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid JSON request body.' });
        return;
      }

      const runes = Array.isArray(body.runes) && body.runes.length === 0
        ? []
        : sanitizeRunes(body.runes);
      if (runes === null) {
        res.status(400).json({ error: 'Provide up to 5 valid placed rune records.' });
        return;
      }

      const intention =
        typeof body.intention === 'string' ? body.intention.trim().slice(0, 240) : '';
      const geometry = sanitizeGeometry(body.geometry);
      const canAdd = runes.length < 5;

      const ai = getGeminiClient();
      const model = 'gemini-3.5-flash-lite';

      const suggestionSchema = {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: canAdd ? ['add', 'integrate'] : ['integrate'] },
          title: { type: 'string' },
          runeId: {
            type: 'string',
            description:
              'Lowercase Elder Futhark rune id (e.g. fehu, uruz, thurisaz, ansuz, raidho, kenaz, gebo, wunjo, hagalaz, nauthiz, isa, jera, eihwaz, perthro, algiz, sowilo, tiwaz, berkano, ehwaz, mannaz, laguz, ingwaz, dagaz, othala).',
          },
          targetUid: { type: 'string' },
          placement: {
            type: 'object',
            properties: {
              x: { type: 'number' },
              y: { type: 'number' },
              scale: { type: 'number' },
              rotation: { type: 'number' },
            },
            required: ['x', 'y', 'scale', 'rotation'],
          },
          why: { type: 'string' },
          alteredMeaning: { type: 'string' },
        },
        required: ['kind', 'title', 'runeId', 'placement', 'why', 'alteredMeaning'],
      };

      const prompt = `You are a master Elder Futhark bind-rune epigrapher.
Canvas: 560x560, vertical center spine x=280, midline y=280, snap step 20, max 5 runes (currently ${runes.length}/5).
Stated Intention: ${intention ? `"${intention}"` : '(none provided — optimize structural and symbolic coherence)'}
Placed Runes: ${JSON.stringify(runes)}
Geometry: ${JSON.stringify(geometry)}

Suggest ONE impactful action:
- If kind="add" (${canAdd ? 'allowed' : 'NOT allowed, canvas has 5 runes'}), choose an Elder Futhark runeId NOT already placed that complements the composition, and return clean x/y (prefer x=280 spine), scale (0.8-2.0), rotation (0 or 180).
- If kind="integrate", pick an existing placed rune targetUid & runeId and adjust its x/y/scale/rotation to bind onto a shared stave or resolve Merkstave polarity.
Explain concisely in 1-2 sentences:
1) "why": structural, Ætt, and intention rationale.
2) "alteredMeaning": how this changes the bind-rune's overall esoteric and traditional meaning.
Return strictly valid JSON matching the schema.`;

      const { result: interaction, modelUsed } = await runWithGeminiModelFallback(
        model,
        (candidateModel) =>
          ai.interactions.create({
            model: candidateModel,
            ...(candidateModel === 'gemini-helium'
              ? { generation_config: { thinking_level: 'low' as const } }
              : {}),
            input: [{ type: 'text', text: prompt }],
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: suggestionSchema,
            },
            store: false,
          }),
        ['gemini-3.5-flash-lite', 'gemini-helium']
      );

      const rawText = interaction?.output_text?.trim();
      if (!rawText) {
        throw new Error('Empty suggestion returned.');
      }

      const parsed = extractJsonObject(rawText);
      const rawPlacement =
        parsed.placement && typeof parsed.placement === 'object'
          ? (parsed.placement as Record<string, unknown>)
          : {};

      const kind: 'add' | 'integrate' =
        !canAdd || parsed.kind === 'integrate' ? 'integrate' : 'add';
      const runeId = String(parsed.runeId ?? 'algiz').toLowerCase().trim();
      const targetUid =
        typeof parsed.targetUid === 'string' &&
        runes.some((r) => r.uid === parsed.targetUid)
          ? parsed.targetUid
          : runes[0]?.uid;

      const x = Math.max(
        60,
        Math.min(500, Math.round((Number(rawPlacement.x) || 280) / 20) * 20)
      );
      const y = Math.max(
        60,
        Math.min(500, Math.round((Number(rawPlacement.y) || 280) / 20) * 20)
      );
      const scale = Math.min(
        2.5,
        Math.max(0.5, Number((Number(rawPlacement.scale) || 1.6).toFixed(2)))
      );
      const rotation = ((Math.round(Number(rawPlacement.rotation) || 0) % 360) + 360) % 360;

      const responsePayload: RuneSuggestionResponse = {
        kind,
        title: String(parsed.title ?? 'Runic Integration').slice(0, 90),
        runeId,
        targetUid: kind === 'integrate' ? targetUid : undefined,
        placement: { x, y, scale, rotation },
        why: String(parsed.why ?? '').slice(0, 320),
        alteredMeaning: String(parsed.alteredMeaning ?? '').slice(0, 320),
        model: modelUsed,
      };

      res.json(responsePayload);
    } catch (err) {
      const formatted = formatErrorMessage(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const VALID_RUNE_IDS = new Set([
    'fehu', 'uruz', 'thurisaz', 'ansuz', 'raidho', 'kenaz', 'gebo', 'wunjo',
    'hagalaz', 'nauthiz', 'isa', 'jera', 'eihwaz', 'perthro', 'algiz', 'sowilo',
    'tiwaz', 'berkano', 'ehwaz', 'mannaz', 'laguz', 'ingwaz', 'dagaz', 'othala',
  ]);

  const ASSISTANT_CHAT_SCHEMA = {
    type: 'object',
    properties: {
      reply: {
        type: 'string',
        description:
          'Helpful, accurate, concise Markdown response covering build guidance, runic history/epigraphy, or canvas critique.',
      },
      referencedRuneIds: {
        type: 'array',
        items: { type: 'string' },
        description: 'Lowercase Elder Futhark rune ids referenced in the reply.',
      },
      followUpPrompts: {
        type: 'array',
        items: { type: 'string' },
        description: '2 to 3 short clickable follow-up questions or next steps.',
      },
      proposedBuild: {
        type: 'object',
        description:
          'Optional complete bind-rune blueprint (2 to 5 runes) ONLY when designing or proposing a full bind-rune composition.',
        properties: {
          title: { type: 'string' },
          summary: { type: 'string' },
          intention: { type: 'string' },
          historicalBasis: { type: 'string' },
          strokeWidth: { type: 'number' },
          strokeCap: { type: 'string', enum: ['square', 'round', 'butt'] },
          frame: {
            type: 'object',
            properties: {
              shape: { type: 'string', enum: ['none', 'circle', 'diamond', 'octagon'] },
              padding: { type: 'number' },
            },
            required: ['shape', 'padding'],
          },
          runes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                runeId: { type: 'string' },
                x: { type: 'number' },
                y: { type: 'number' },
                scale: { type: 'number' },
                rotation: { type: 'number' },
                flippedX: { type: 'boolean' },
                flippedY: { type: 'boolean' },
                role: { type: 'string' },
              },
              required: ['runeId', 'x', 'y', 'scale', 'rotation', 'flippedX', 'flippedY'],
            },
          },
        },
        required: ['title', 'summary', 'intention', 'strokeWidth', 'strokeCap', 'frame', 'runes'],
      },
      suggestedAdjustments: {
        type: 'array',
        description:
          'Optional numeric refinements to runes currently placed on the user canvas.',
        items: {
          type: 'object',
          properties: {
            targetUid: { type: 'string' },
            runeName: { type: 'string' },
            actionLabel: { type: 'string' },
            rationale: { type: 'string' },
            patch: {
              type: 'object',
              properties: {
                x: { type: 'number' },
                y: { type: 'number' },
                scale: { type: 'number' },
                rotation: { type: 'number' },
              },
            },
          },
          required: ['targetUid', 'runeName', 'actionLabel', 'rationale', 'patch'],
        },
      },
    },
    required: ['reply'],
  };

  function normalizeAssistantBlueprint(raw: unknown): AssistantBlueprint | undefined {
    if (!raw || typeof raw !== 'object') return undefined;
    const obj = raw as Record<string, unknown>;
    if (!Array.isArray(obj.runes) || obj.runes.length === 0) return undefined;

    const cleanedRunes: AssistantBlueprintRune[] = [];
    for (const item of obj.runes.slice(0, 5)) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      const runeId = String(r.runeId ?? '').toLowerCase().trim();
      if (!VALID_RUNE_IDS.has(runeId)) continue;
      const x = Math.max(80, Math.min(480, Math.round((Number(r.x) || 280) / 20) * 20));
      const y = Math.max(80, Math.min(480, Math.round((Number(r.y) || 280) / 20) * 20));
      const scale = Math.min(
        2.5,
        Math.max(0.5, Number((Number(r.scale) || 1.35).toFixed(2)))
      );
      const rotation = ((Math.round(Number(r.rotation) || 0) % 360) + 360) % 360;
      cleanedRunes.push({
        runeId,
        x,
        y,
        scale,
        rotation,
        flippedX: Boolean(r.flippedX),
        flippedY: Boolean(r.flippedY),
        role: typeof r.role === 'string' ? r.role.trim().slice(0, 120) : undefined,
      });
    }

    if (cleanedRunes.length === 0) return undefined;

    const rawFrame =
      obj.frame && typeof obj.frame === 'object'
        ? (obj.frame as Record<string, unknown>)
        : {};
    const shapeRaw = String(rawFrame.shape ?? 'none');
    const shape: AssistantBlueprint['frame']['shape'] =
      shapeRaw === 'circle' || shapeRaw === 'diamond' || shapeRaw === 'octagon'
        ? shapeRaw
        : 'none';
    const padding = Math.min(48, Math.max(8, Math.round(Number(rawFrame.padding) || 20)));

    const capRaw = String(obj.strokeCap ?? 'square');
    const strokeCap: AssistantBlueprint['strokeCap'] =
      capRaw === 'round' || capRaw === 'butt' ? capRaw : 'square';

    const strokeWidth = Math.min(
      12,
      Math.max(2, Number((Number(obj.strokeWidth) || 5).toFixed(1)))
    );

    return {
      title: String(obj.title ?? 'Proposed Bind-Rune').trim().slice(0, 80),
      summary: String(obj.summary ?? '').trim().slice(0, 320),
      intention: String(obj.intention ?? '').trim().slice(0, 200),
      historicalBasis:
        typeof obj.historicalBasis === 'string' && obj.historicalBasis.trim()
          ? obj.historicalBasis.trim().slice(0, 240)
          : undefined,
      strokeWidth,
      strokeCap,
      frame: { shape, padding },
      runes: cleanedRunes,
    };
  }

  function extractSearchCitations(steps: unknown): AssistantCitation[] {
    if (!Array.isArray(steps)) return [];
    const seen = new Map<string, AssistantCitation>();
    for (const step of steps) {
      if (!step || typeof step !== 'object') continue;
      const st = step as {
        type?: string;
        content?: Array<{
          type?: string;
          annotations?: Array<{ type?: string; url?: string; title?: string }>;
        }>;
      };
      if (st.type === 'model_output' && Array.isArray(st.content)) {
        for (const block of st.content) {
          if (block.type === 'text' && Array.isArray(block.annotations)) {
            for (const ann of block.annotations) {
              if (
                ann.type === 'url_citation' &&
                typeof ann.url === 'string' &&
                /^https?:\/\//i.test(ann.url) &&
                !seen.has(ann.url)
              ) {
                seen.set(ann.url, {
                  url: ann.url,
                  title:
                    typeof ann.title === 'string' && ann.title.trim()
                      ? ann.title.trim().slice(0, 100)
                      : ann.url,
                });
              }
            }
          }
        }
      }
    }
    return Array.from(seen.values()).slice(0, 8);
  }

  app.post('/api/assistant-chat', async (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      const rate = checkRateLimit(clientIp);
      if (!rate.allowed) {
        res.setHeader('Retry-After', String(rate.retryAfterSec));
        res.status(429).json({
          error: `Too many requests from this client. Please wait ${rate.retryAfterSec}s before trying again.`,
        });
        return;
      }

      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid JSON request body.' });
        return;
      }

      const rawMessages = Array.isArray(body.messages) ? body.messages : [];
      const messages: AssistantChatMessageInput[] = rawMessages
        .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
        .slice(-14)
        .map((m) => ({
          role: (m.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
          text: typeof m.text === 'string' ? m.text.trim().slice(0, 3000) : '',
        }))
        .filter((m) => m.text.length > 0);

      if (messages.length === 0) {
        res.status(400).json({ error: 'Provide at least one message for the assistant.' });
        return;
      }

      const mode: AssistantMode =
        body.mode === 'research' || body.mode === 'critique' ? body.mode : 'build';
      const model: AssistantModelId =
        body.model === 'gemini-helium'
          ? 'gemini-helium'
          : 'gemini-3.5-flash-lite';
      const enableWebSearch = Boolean(body.enableWebSearch);

      const rawCtx =
        body.canvasContext && typeof body.canvasContext === 'object'
          ? (body.canvasContext as Partial<AssistantCanvasContextPayload>)
          : {};
      const ctxRunes =
        Array.isArray(rawCtx.runes) && rawCtx.runes.length > 0
          ? sanitizeRunes(rawCtx.runes) ?? []
          : [];
      const ctxGeometry = sanitizeGeometry(rawCtx.geometry);
      const ctxIntention =
        typeof rawCtx.intention === 'string' ? rawCtx.intention.trim().slice(0, 240) : '';

      const canvasContextSummary = {
        placedRuneCount: ctxRunes.length,
        runes: ctxRunes,
        strokeWidth: Number(rawCtx.strokeWidth) || 5,
        strokeCap: rawCtx.strokeCap ?? 'square',
        frame: rawCtx.frame ?? { shape: 'none', padding: 24 },
        intention: ctxIntention || '(none)',
        geometry: ctxGeometry,
        gematria: rawCtx.gematriaSummary ?? null,
      };

      const systemInstruction = `You are the Bind-Rune Forge Scholar & Master Epigrapher — an expert assistant helping the user discuss builds, research Elder Futhark history/linguistics/archaeology, and design precision vector bind-runes.

CANVAS SPECIFICATION (Bind-Rune Forge):
- 560x560 coordinate grid, vertical central stave axis x=280, horizontal midline y=280, 20px snap grid (safe coordinates [80, 480], scale 0.5-2.5, rotation 0-359, max 5 runes).
- Valid runeId values ONLY: fehu, uruz, thurisaz, ansuz, raidho, kenaz, gebo, wunjo, hagalaz, nauthiz, isa, jera, eihwaz, perthro, algiz, sowilo, tiwaz, berkano, ehwaz, mannaz, laguz, ingwaz, dagaz, othala.
- Central-stave runes (vertical spine x=50 in local 100x160 glyph box) align cleanly on x=280: fehu, thurisaz, ansuz, raidho, wunjo, nauthiz, isa, eihwaz, perthro, algiz, tiwaz, berkano, laguz.
- Merkstave means rotating an asymmetrical rune ~180 degrees to invert/shadow its polarity.
- Enclosing frames: none, circle, diamond, octagon.

MODES & SCHOLARLY ACCURACY:
- Distinguish clearly between attested Migration-Era Elder Futhark epigraphy (e.g., Kragehul, Kylver, Lindholm, Bracteates, Rune Poems) and later Icelandic galdrastafir (e.g., Huld manuscript, Ægishjálmur) or modern esoteric bind-rune practice. Never invent fake archaeological citations.
- Active mode: "${mode.toUpperCase()}".
  - "build": Co-create balanced, geometrically sound bind-runes. When proposing a new bind-rune design, place runes cleanly along shared axes/symmetries (x=280 spine or balanced pairs) and include "proposedBuild".
  - "research": Deep historical, linguistic, Proto-Germanic etymological, Eddic, and runological explanations.
  - "critique": Examine the user's LIVE CANVAS runes, intersections, phantom rune risks, Merkstave balance, and alignment ratio, and offer concrete "suggestedAdjustments" referencing exact uids from the canvas context when helpful.`;

      const transcript = messages
        .map((m) => `${m.role === 'user' ? 'USER' : 'ASSISTANT'}: ${m.text}`)
        .join('\n\n');

      const ai = getGeminiClient();

      if (!enableWebSearch) {
        const prompt = `LIVE FORGE CANVAS STATE:
${JSON.stringify(canvasContextSummary, null, 2)}

CONVERSATION HISTORY:
${transcript}

Respond directly to the latest USER message as JSON matching the schema. Keep "reply" insightful, clear Markdown. Include "proposedBuild" only when proposing a bind-rune design or variation; include "suggestedAdjustments" only when recommending concrete coordinate/scale/rotation edits to existing canvas runes; include 2-3 helpful "followUpPrompts".`;

        const { result: interaction, modelUsed } = await runWithGeminiModelFallback(
          model,
          (candidateModel) =>
            ai.interactions.create({
              model: candidateModel,
              system_instruction: systemInstruction,
              ...(candidateModel === 'gemini-helium'
                ? { generation_config: { thinking_level: 'low' as const } }
                : {}),
              input: [{ type: 'text', text: prompt }],
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: ASSISTANT_CHAT_SCHEMA,
              },
              store: false,
            }),
          ['gemini-helium', 'gemini-3.5-flash-lite']
        );

        const rawText = interaction?.output_text?.trim();
        if (!rawText) {
          throw new Error('Assistant returned an empty response.');
        }

        const parsed = extractJsonObject(rawText);
        const reply =
          typeof parsed.reply === 'string' && parsed.reply.trim()
            ? parsed.reply.trim()
            : 'Here are my thoughts on your bind-rune composition.';
        const proposedBuild = normalizeAssistantBlueprint(parsed.proposedBuild);
        const suggestedAdjustments = normalizeRefinements(
          parsed.suggestedAdjustments,
          ctxRunes
        );
        const referencedRuneIds = Array.isArray(parsed.referencedRuneIds)
          ? parsed.referencedRuneIds
              .map((id) => String(id).toLowerCase().trim())
              .filter((id) => VALID_RUNE_IDS.has(id))
              .slice(0, 12)
          : [];
        const followUpPrompts = Array.isArray(parsed.followUpPrompts)
          ? parsed.followUpPrompts
              .map((p) => String(p).trim().slice(0, 90))
              .filter(Boolean)
              .slice(0, 3)
          : [];

        const payload: AssistantChatResponse = {
          reply,
          mode,
          model: (modelUsed === 'gemini-3.5-flash-lite'
            ? 'gemini-3.5-flash-lite'
            : 'gemini-helium') as AssistantModelId,
          citations: [],
          proposedBuild,
          suggestedAdjustments:
            suggestedAdjustments.length > 0 ? suggestedAdjustments : undefined,
          referencedRuneIds:
            referencedRuneIds.length > 0 ? referencedRuneIds : undefined,
          followUpPrompts: followUpPrompts.length > 0 ? followUpPrompts : undefined,
          answeredAt: new Date().toISOString(),
        };
        res.json(payload);
        return;
      }

      // Grounded Web Research Mode using built-in Google Search tool
      const groundedPrompt = `LIVE FORGE CANVAS STATE:
${JSON.stringify(canvasContextSummary, null, 2)}

CONVERSATION HISTORY:
${transcript}

Answer the latest USER request clearly in Markdown prose, grounding historical, archaeological, and linguistic facts with web search where useful.
If you are also proposing a concrete bind-rune design or specific adjustments to the user's canvas, append ONE fenced JSON block at the very end using the exact tag \`\`\`bindrune-json
{
  "referencedRuneIds": ["algiz", "othala"],
  "followUpPrompts": ["Short next question 1", "Short next question 2"],
  "proposedBuild": { ... },
  "suggestedAdjustments": [ ... ]
}
\`\`\`
Omit proposedBuild/suggestedAdjustments if not relevant to the question.`;

      let interaction;
      let modelUsed: string = model;
      try {
        interaction = await withTimeout(
          ai.interactions.create({
            model,
            system_instruction: systemInstruction,
            ...(model === 'gemini-helium'
              ? { generation_config: { thinking_level: 'minimal' as const } }
              : {}),
            input: [{ type: 'text', text: groundedPrompt }],
            tools: [{ type: 'google_search' }],
            store: false,
          }),
          24_000,
          `Gemini Web Research (${model})`
        );
      } catch (searchErr) {
        const searchStatus = extractErrorStatus(searchErr);
        const searchMsg = searchErr instanceof Error ? searchErr.message : '';
        if (
          searchStatus === 429 ||
          /429|quota|rate limit|timed out/i.test(searchMsg)
        ) {
          res.status(searchStatus === 429 ? 429 : 504).json({
            error:
              "Live Google Search grounding is currently rate-limited on the free tier. Turn off 'Web Research' to chat directly with Gemini.",
          });
          return;
        }
        throw searchErr;
      }

      const rawText = interaction?.output_text?.trim();
      if (!rawText) {
        throw new Error('Assistant returned an empty response.');
      }

      let reply = rawText;
      let proposedBuild: AssistantBlueprint | undefined;
      let suggestedAdjustments: SuggestedRefinement[] = [];
      let referencedRuneIds: string[] = [];
      let followUpPrompts: string[] = [];

      const fencedMatch = rawText.match(/```bindrune-json\s*([\s\S]*?)\s*```/i);
      if (fencedMatch) {
        reply = rawText.replace(fencedMatch[0], '').trim();
        try {
          const extra = extractJsonObject(fencedMatch[1]);
          proposedBuild = normalizeAssistantBlueprint(extra.proposedBuild);
          suggestedAdjustments = normalizeRefinements(extra.suggestedAdjustments, ctxRunes);
          if (Array.isArray(extra.referencedRuneIds)) {
            referencedRuneIds = extra.referencedRuneIds
              .map((id) => String(id).toLowerCase().trim())
              .filter((id) => VALID_RUNE_IDS.has(id))
              .slice(0, 12);
          }
          if (Array.isArray(extra.followUpPrompts)) {
            followUpPrompts = extra.followUpPrompts
              .map((p) => String(p).trim().slice(0, 90))
              .filter(Boolean)
              .slice(0, 3);
          }
        } catch {
          // Keep clean prose reply even if optional metadata block failed to parse
        }
      }

      const citations = extractSearchCitations(interaction?.steps);

      const payload: AssistantChatResponse = {
        reply,
        mode,
        model: (modelUsed === 'gemini-3.5-flash-lite'
          ? 'gemini-3.5-flash-lite'
          : 'gemini-helium') as AssistantModelId,
        citations,
        proposedBuild,
        suggestedAdjustments:
          suggestedAdjustments.length > 0 ? suggestedAdjustments : undefined,
        referencedRuneIds:
          referencedRuneIds.length > 0 ? referencedRuneIds : undefined,
        followUpPrompts: followUpPrompts.length > 0 ? followUpPrompts : undefined,
        answeredAt: new Date().toISOString(),
      };
      res.json(payload);
    } catch (err) {
      const formatted = formatErrorMessage(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const WYRD_VOICE_STYLES: Record<WyrdVoiceId, string> = {
    Charon:
      'Deep, ancient Nordic Wyrd-Weaver and seer; measured, grave, resonant, unhurried ceremonial cadence',
    Fenrir:
      'Commanding Norse rune-skald and chronicler; warm, weighty, deliberate spoken invocation',
    Kore:
      'Poised Nordic Völva seeress; calm, luminous, rhythmic and portentous spoken reading',
  };

  const WYRD_PRACTICE_VOICE_NOTES: Record<WyrdPracticeMode, string> = {
    galdr:
      'with sustained vowel holds during the chanted phonetic formula like traditional Norse galdr intonation',
    seidr:
      'with a hushed, hypnotic, thread-weaving rhythmic cadence reminiscent of Völva varðlokkur song',
    geidr:
      'with intense, breath-driven threshold pauses and guttural resonance along the spine',
    consecration:
      'with steady, solemn ceremonial naming suitable for inscribing or blessing an object',
  };

  const WYRD_PRACTICE_GUIDANCE: Record<
    WyrdPracticeMode,
    { title: string; role: string; historicalFrame: string }
  > = {
    galdr: {
      title: 'Galdr (Chanted Stave Intonation)',
      role: 'Metrical vocal rune-singing (*galdrar*) using sustained breath, harmonic overtones, and pitched vowel elongation.',
      historicalFrame:
        'Rooted in Old Norse *gala* ("to sing/chant"), attested in Eddic sources such as *Hávamál* and *Sigrdrífumál* where spoken/sung charms accompany carved staves.',
    },
    seidr: {
      title: 'Seiðr (Trance-Weaving & Varðlokkur)',
      role: 'Prophetic thread-weaving associated with the *Völva*, pairing low rhythmic humming with quiet focus on the wyrd web.',
      historicalFrame:
        'Attested in the *Saga of Erik the Red* (*varðlokkur* spirit-warding songs) and *Völuspá*, where vocal cadence induces focused trance perception.',
    },
    geidr: {
      title: 'Geiðr (Ecstatic Breath & Threshold Voicing)',
      role: 'Breath-anchored liminal practice combining guttural throat pulse, diaphragmatic breath holds, and threshold concentration.',
      historicalFrame:
        'Modern/reconstructive esoteric term closely allied with *galdr* and *seiðr* breathwork rather than a widely attested Old Norse textual term; emphasize grounded breath discipline and clear framing.',
    },
    consecration: {
      title: 'Talismanic Consecration (Carving & Naming)',
      role: 'Direct spoken naming and breath-sealing over wood, stone, metal, or parchment as each stave and boundary ring is inscribed.',
      historicalFrame:
        'Parallels Migration-Age and Viking-Age epigraphic formulas ("I, the runemaster, carve these runes") linking carved stroke, spoken name, and intent.',
    },
  };

  const WYRD_READING_SCHEMA = {
    type: 'object',
    properties: {
      spokenScript: {
        type: 'string',
        description:
          'Plain spoken Wyrd-Weaver monologue (115-170 words, 3 paragraphs). Paragraph 1: atmospheric reading of the bind-rune staves, Merkstave aspects, symmetry, and intention. Paragraph 2: guides the listener on how to pronounce the runes and voices the chanted phonetic formula aloud using readable phonetic syllables with pauses (NO IPA brackets, NO markdown, NO stage directions). Paragraph 3: how to apply the voice in the chosen tradition and a closing Wyrd blessing.',
      },
      phoneticChant: {
        type: 'string',
        description:
          'Combined readable syllable chant formula across all placed runes, e.g. "FEH-hoo · AHN-sooz · AHL-gheez".',
      },
      ipaSummary: {
        type: 'string',
        description:
          'Compact Proto-Germanic IPA sequence matching the placed runes, e.g. "/ˈɸe.hu/ · /ˈɑn.suz/".',
      },
      overallCadence: {
        type: 'string',
        description:
          '2 sentences explaining breath pacing, consonant transitions, vowel holds, and how to handle any Merkstave (inverted) staves vocally.',
      },
      runePronunciations: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            protoName: { type: 'string' },
            ipa: { type: 'string' },
            howToSay: { type: 'string' },
            vocalTip: { type: 'string' },
          },
          required: ['name', 'protoName', 'ipa', 'howToSay', 'vocalTip'],
        },
      },
      practiceApplication: {
        type: 'object',
        properties: {
          traditionTitle: { type: 'string' },
          postureAndBreath: { type: 'string' },
          vocalTechnique: { type: 'string' },
          ritualStep: { type: 'string' },
          historicalNote: { type: 'string' },
        },
        required: [
          'traditionTitle',
          'postureAndBreath',
          'vocalTechnique',
          'ritualStep',
          'historicalNote',
        ],
      },
    },
    required: [
      'spokenScript',
      'phoneticChant',
      'ipaSummary',
      'overallCadence',
      'runePronunciations',
      'practiceApplication',
    ],
  };

  app.post('/api/wyrd-reading', async (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      const rate = checkRateLimit(clientIp);
      if (!rate.allowed) {
        res.setHeader('Retry-After', String(rate.retryAfterSec));
        res.status(429).json({
          error: `Too many requests from this client. Wait ${rate.retryAfterSec}s before trying again.`,
        });
        return;
      }

      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid JSON request body.' });
        return;
      }

      const runes = sanitizeRunes(body.runes);
      if (!runes) {
        res
          .status(400)
          .json({ error: 'Provide between 1 and 5 valid placed rune records to read.' });
        return;
      }

      const voice: WyrdVoiceId =
        body.voice === 'Fenrir' || body.voice === 'Kore' ? body.voice : 'Charon';
      const practice: WyrdPracticeMode =
        body.practice === 'seidr' ||
        body.practice === 'geidr' ||
        body.practice === 'consecration'
          ? body.practice
          : 'galdr';
      const intention =
        typeof body.intention === 'string' ? body.intention.trim().slice(0, 240) : '';
      const frame =
        body.frame && typeof body.frame === 'object'
          ? (body.frame as { shape?: string; padding?: number })
          : { shape: 'none' };
      const geometry = sanitizeGeometry(body.geometry);
      const gematria =
        body.gematria && typeof body.gematria === 'object'
          ? (body.gematria as Record<string, unknown>)
          : null;
      const symmetry =
        body.symmetry && typeof body.symmetry === 'object'
          ? (body.symmetry as Record<string, unknown>)
          : null;
      const analysisSummary =
        typeof body.analysisSummary === 'string'
          ? body.analysisSummary.trim().slice(0, 500)
          : '';

      const ai = getGeminiClient();
      const practiceInfo = WYRD_PRACTICE_GUIDANCE[practice];

      const canonicalRunes = runes.map((r) => {
        const def = RUNE_MAP[r.id];
        return {
          name: r.name,
          protoName: def?.protoName ?? `*${r.name}`,
          ipa: def?.ipa ?? `/${r.id}/`,
          pronounceSimple: def?.pronounceSimple ?? r.name,
          chantFormula: def?.chantFormula ?? r.name,
          vocalCue: def?.vocalCue ?? 'Speak the stave clearly on an unhurried exhale.',
          aett: r.aett,
          orientation: r.isMerkstave ? 'Merkstave (inverted)' : 'Upright',
          xOffsetFromSpine: r.x - 280,
          scale: r.scale,
          rotation: r.rotation,
        };
      });

      const fallbackChant = canonicalRunes.map((r) => r.pronounceSimple).join(' · ');
      const fallbackIpa = canonicalRunes.map((r) => r.ipa).join(' · ');

      const readingSystemInstruction = `You are a Wyrd-Weaver — an elder Nordic seer, runic linguist, and skaldic practitioner of the Elder Futhark.
You must return strictly valid JSON matching the requested schema.

CRITICAL RULES FOR "spokenScript" (will be fed directly into a speech synthesizer):
- Write 115 to 170 words across exactly 3 paragraphs.
- Plain spoken prose ONLY: NO markdown, NO asterisks, NO bullet points, NO headings, NO IPA slashes or square brackets (never write /.../ or [...] inside spokenScript!), NO parenthetical stage directions, NO emojis.
- Paragraph 1: Read the bind-rune in an atmospheric Wyrd-Weaver voice — name each rune, note any Merkstave (inverted) aspects, reference bilateral balance across the spine, enclosing frame, numerological root, and intention.
- Paragraph 2: Teach the listener aloud how to voice and pronounce these exact staves, and actually intone the chanted phonetic sequence slowly using readable phonetic elongation (e.g., "Feh-hoo... Oh-thah-lahn... Ahl-gheez...") so the listener hears how to pronounce and blend the runes.
- Paragraph 3: Explain aloud how to apply this vocal sequence specifically in ${practiceInfo.title} and close with a resonant one-sentence blessing.

RULES FOR "vocalGuide" fields ("phoneticChant", "ipaSummary", "overallCadence", "runePronunciations", "practiceApplication"):
- Ground every rune pronunciation strictly in the canonical Proto-Germanic reconstructions provided in the prompt.
- If any rune is Merkstave (inverted), note how practitioners voice inverted staves (e.g., lower chest register, inward breath, or descending cadence).
- In "practiceApplication", give concrete posture/breath, vocal technique, step-by-step application for ${practiceInfo.title}, and a concise, intellectually honest historical note (${practiceInfo.historicalFrame}).`;

      const readingPrompt = `BIND-RUNE COMPOSITION & VOCAL PRACTICE REQUEST:
- Selected Practice Tradition: ${practiceInfo.title} — ${practiceInfo.role}
- Intention: ${intention || '(Unspoken — divine the emergent weave directly from the staves)'}
- Frame: ${String(frame.shape ?? 'none')}
- Placed Runes (${canonicalRunes.length}): ${JSON.stringify(canonicalRunes)}
- Geometry: ${geometry ? `${geometry.intersectionCount} crossings, ${geometry.sharedStaveCount} shared staves, ${geometry.closedRegionCount} enclosed loops` : 'Standard layout'}
- Bilateral Symmetry: ${symmetry ? `${String(symmetry.symmetryPct ?? '')}% (${String(symmetry.verdictLabel ?? '')}, Left ${String(symmetry.leftWeightPct ?? '')}% / Right ${String(symmetry.rightWeightPct ?? '')}%)` : 'Centered'}
- Gematria: ${gematria ? `Sum ${String(gematria.rawSum ?? '')} -> Root ${String(gematria.reducedRoot ?? '')} (${String(gematria.solfeggioHz ?? '')} Hz)` : 'None'}
${analysisSummary ? `- Epigraphic Note: ${analysisSummary}` : ''}

Return strictly valid JSON matching the schema.`;

      const { result: textInteraction, modelUsed } = await runWithGeminiModelFallback(
        'gemini-3.5-flash-lite',
        (candidateModel) =>
          ai.interactions.create({
            model: candidateModel,
            system_instruction: readingSystemInstruction,
            ...(candidateModel === 'gemini-helium'
              ? { generation_config: { thinking_level: 'minimal' as const } }
              : {}),
            input: [{ type: 'text', text: readingPrompt }],
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: WYRD_READING_SCHEMA,
            },
            store: false,
          }),
        ['gemini-3.5-flash-lite', 'gemini-helium']
      );

      const rawJsonText = textInteraction?.output_text?.trim();
      if (!rawJsonText) {
        throw new Error('Wyrd-Weaver returned an empty reading.');
      }

      const parsed = extractJsonObject(rawJsonText);
      const rawScript =
        typeof parsed.spokenScript === 'string' ? parsed.spokenScript : '';
      if (!rawScript.trim()) {
        throw new Error('Wyrd-Weaver did not return a spoken script.');
      }

      // Clean any accidental markdown or IPA bracket characters so TTS reads naturally
      const cleanScript = rawScript
        .replace(/[*_`#>]+/g, ' ')
        .replace(/\[[^\]]{1,32}\]/g, '')
        .replace(/\s+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      const rawPronunciations = Array.isArray(parsed.runePronunciations)
        ? parsed.runePronunciations
        : [];
      const runePronunciations: WyrdVocalRuneGuide[] = canonicalRunes.map((cr, idx) => {
        const match =
          rawPronunciations.find(
            (item) =>
              item &&
              typeof item === 'object' &&
              String((item as Record<string, unknown>).name ?? '')
                .toLowerCase()
                .trim() === cr.name.toLowerCase()
          ) ?? rawPronunciations[idx];
        const m =
          match && typeof match === 'object'
            ? (match as Record<string, unknown>)
            : {};
        return {
          name: cr.orientation.startsWith('Merkstave')
            ? `${cr.name} (Merkstave)`
            : cr.name,
          protoName:
            typeof m.protoName === 'string' && m.protoName.trim()
              ? m.protoName.trim()
              : cr.protoName,
          ipa:
            typeof m.ipa === 'string' && m.ipa.trim() ? m.ipa.trim() : cr.ipa,
          howToSay:
            typeof m.howToSay === 'string' && m.howToSay.trim()
              ? m.howToSay.trim()
              : cr.pronounceSimple,
          vocalTip:
            typeof m.vocalTip === 'string' && m.vocalTip.trim()
              ? m.vocalTip.trim()
              : cr.vocalCue,
        };
      });

      const rawApp =
        parsed.practiceApplication &&
        typeof parsed.practiceApplication === 'object'
          ? (parsed.practiceApplication as Record<string, unknown>)
          : {};

      const vocalGuide: WyrdVocalGuide = {
        phoneticChant:
          typeof parsed.phoneticChant === 'string' && parsed.phoneticChant.trim()
            ? parsed.phoneticChant.trim()
            : fallbackChant,
        ipaSummary:
          typeof parsed.ipaSummary === 'string' && parsed.ipaSummary.trim()
            ? parsed.ipaSummary.trim()
            : fallbackIpa,
        overallCadence:
          typeof parsed.overallCadence === 'string' && parsed.overallCadence.trim()
            ? parsed.overallCadence.trim()
            : `Intone "${fallbackChant}" slowly over three measured exhales, holding each vowel cleanly before shifting to the next stave.`,
        runePronunciations,
        practiceApplication: {
          traditionTitle:
            typeof rawApp.traditionTitle === 'string' && rawApp.traditionTitle.trim()
              ? rawApp.traditionTitle.trim()
              : practiceInfo.title,
          postureAndBreath:
            typeof rawApp.postureAndBreath === 'string' &&
            rawApp.postureAndBreath.trim()
              ? rawApp.postureAndBreath.trim()
              : 'Stand or sit upright along a straight spine, breathing slowly from the diaphragm before voicing the first stave.',
          vocalTechnique:
            typeof rawApp.vocalTechnique === 'string' && rawApp.vocalTechnique.trim()
              ? rawApp.vocalTechnique.trim()
              : practiceInfo.role,
          ritualStep:
            typeof rawApp.ritualStep === 'string' && rawApp.ritualStep.trim()
              ? rawApp.ritualStep.trim()
              : `Trace the central binding spine visually or physically as you voice ${fallbackChant} across one full breath cycle.`,
          historicalNote:
            typeof rawApp.historicalNote === 'string' && rawApp.historicalNote.trim()
              ? rawApp.historicalNote.trim()
              : practiceInfo.historicalFrame,
        },
      };

      const ttsInteraction = await withTimeout(
        audioAi.interactions.create({
          model: 'gemini-3.8-flash-lite-tts',
          input: [
            {
              type: 'text',
              text: cleanScript,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: `${WYRD_VOICE_STYLES[voice]}, ${WYRD_PRACTICE_VOICE_NOTES[practice]}`,
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                language: 'en-US',
                voice,
              },
            ],
          },
          store: false,
        }),
        UPSTREAM_TIMEOUT_MS,
        'Gemini TTS (gemini-3.8-flash-lite-tts)'
      );

      const audio = ttsInteraction?.output_audio;
      if (!audio?.data) {
        throw new Error('Speech synthesizer did not return an audio waveform.');
      }

      const payload: WyrdReadingResponse = {
        script: cleanScript,
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
        voice,
        practice,
        vocalGuide,
        textModel: modelUsed,
        ttsModel: 'gemini-3.8-flash-lite-tts',
        generatedAt: new Date().toISOString(),
      };
      res.json(payload);
    } catch (err) {
      const formatted = formatErrorMessage(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const EXCLUDED_DIRS = new Set([
    'node_modules',
    '.git',
    'dist',
    'build',
    'coverage',
    '.aistudio',
  ]);

  function shouldIncludeProjectFile(relPosix: string, name: string): boolean {
    if (name === '.DS_Store') return false;
    if (name.endsWith('.log') || name.endsWith('.zip')) return false;
    if (name.startsWith('.env') && name !== '.env.example') return false;
    if (relPosix.split('/').some((part) => EXCLUDED_DIRS.has(part))) return false;
    return true;
  }

  async function addDirectoryToZip(
    zipFolder: JSZip,
    absDir: string,
    relPrefix: string
  ): Promise<number> {
    let fileCount = 0;
    const entries = await fs.promises.readdir(absDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const relPosix = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      const absPath = path.join(absDir, entry.name);
      if (entry.isDirectory()) {
        if (EXCLUDED_DIRS.has(entry.name)) continue;
        fileCount += await addDirectoryToZip(zipFolder, absPath, relPosix);
      } else if (entry.isFile()) {
        if (!shouldIncludeProjectFile(relPosix, entry.name)) continue;
        const data = await fs.promises.readFile(absPath);
        zipFolder.file(relPosix, data);
        fileCount += 1;
      }
    }
    return fileCount;
  }

  app.get('/api/export-project-zip', async (_req: Request, res: Response) => {
    try {
      const projectRoot = fs.existsSync(path.resolve(__dirname, 'package.json'))
        ? __dirname
        : path.resolve(__dirname, '..');

      const zip = new JSZip();
      const rootFolder = zip.folder('bind-rune-forge');
      if (!rootFolder) {
        throw new Error('Could not initialize ZIP archive.');
      }

      const fileCount = await addDirectoryToZip(rootFolder, projectRoot, '');
      if (fileCount === 0) {
        res.status(404).json({ error: 'No project files found to archive.' });
        return;
      }

      const archiveBuffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="bind-rune-forge-project.zip"'
      );
      res.setHeader('Content-Length', String(archiveBuffer.length));
      res.setHeader('Cache-Control', 'no-store');
      res.send(archiveBuffer);
    } catch (err) {
      const formatted = formatErrorMessage(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = fs.existsSync(path.resolve(__dirname, 'index.html'))
      ? __dirname
      : path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bind-Rune Forge server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
