import type {
  AnalysisHistoryEntry,
  FrameConfig,
  FrameShape,
  PlacedRune,
  SavedDraft,
  StrokeCapMode,
} from '../types/forge';

const ACTIVE_KEY = 'bindrune_forge_active_v1';
const DRAFTS_KEY = 'bindrune_forge_drafts_v1';
const HISTORY_KEY = 'bindrune_forge_history_v1';

interface ActiveWorkspace {
  runes: PlacedRune[];
  strokeWidth: number;
  strokeCap: StrokeCapMode;
  frame: FrameConfig;
  intention: string;
}

function isValidCap(val: unknown): val is StrokeCapMode {
  return val === 'square' || val === 'round' || val === 'butt';
}

function isValidFrameShape(val: unknown): val is FrameShape {
  return val === 'none' || val === 'circle' || val === 'diamond' || val === 'octagon';
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadActiveWorkspace(): ActiveWorkspace | null {
  try {
    const parsed = safeParse<Partial<ActiveWorkspace> | null>(
      window.localStorage.getItem(ACTIVE_KEY),
      null
    );
    if (!parsed || !Array.isArray(parsed.runes)) return null;
    const frame: FrameConfig =
      parsed.frame && isValidFrameShape(parsed.frame.shape)
        ? {
            shape: parsed.frame.shape,
            padding:
              typeof parsed.frame.padding === 'number'
                ? Math.min(48, Math.max(8, parsed.frame.padding))
                : 24,
          }
        : { shape: 'none', padding: 24 };

    return {
      runes: parsed.runes.slice(0, 5),
      strokeWidth:
        typeof parsed.strokeWidth === 'number'
          ? Math.min(12, Math.max(2, parsed.strokeWidth))
          : 5,
      strokeCap: isValidCap(parsed.strokeCap) ? parsed.strokeCap : 'square',
      frame,
      intention: typeof parsed.intention === 'string' ? parsed.intention.slice(0, 240) : '',
    };
  } catch {
    return null;
  }
}

export function saveActiveWorkspace(
  runes: PlacedRune[],
  strokeWidth: number,
  strokeCap: StrokeCapMode,
  frame: FrameConfig,
  intention: string
): void {
  try {
    const payload: ActiveWorkspace = {
      runes,
      strokeWidth,
      strokeCap,
      frame,
      intention: intention.slice(0, 240),
    };
    window.localStorage.setItem(ACTIVE_KEY, JSON.stringify(payload));
  } catch {
    // Storage quota or privacy mode fallback
  }
}

export function loadDrafts(): SavedDraft[] {
  try {
    const parsed = safeParse<SavedDraft[]>(
      window.localStorage.getItem(DRAFTS_KEY),
      []
    );
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistDrafts(drafts: SavedDraft[]): void {
  try {
    window.localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts.slice(0, 40)));
  } catch {
    // Ignore storage errors
  }
}

export function loadHistory(): AnalysisHistoryEntry[] {
  try {
    const parsed = safeParse<AnalysisHistoryEntry[]>(
      window.localStorage.getItem(HISTORY_KEY),
      []
    );
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistHistory(entries: AnalysisHistoryEntry[]): void {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, 25)));
  } catch {
    // Ignore storage errors
  }
}
