import type { BindRuneAnalysis } from '../shared/providers';

export type ForgeTab = 'forge' | 'matrix' | 'meanings' | 'assistant';
export type ExportColorway =
  | 'obsidian'
  | 'transparent-bone'
  | 'stencil-white'
  | 'transparent-ink';
export type ExportResolution = 1024 | 2048 | 4096;
export type ExportPrintPresetId =
  | 'custom-square'
  | 'a4-parchment'
  | 'letter-folio'
  | 'a5-grimoire'
  | 'amulet-token'
  | 'pendant-scale'
  | 'stave-bookmark';
export type StrokeCapMode = 'square' | 'round' | 'butt';
export type FrameShape = 'none' | 'circle' | 'diamond' | 'octagon';

export interface FrameConfig {
  shape: FrameShape;
  padding: number;
}

export const CANVAS_SIZE = 560;
export const GRID_STEP = 20;
export const CENTER_SPINE_X = CANVAS_SIZE / 2; // 280
export const SAFE_MARGIN = 28;
export const MAX_RUNES = 5;

export interface RuneNotes {
  attunement?: string;
  deity?: string;
  historicalRef?: string;
}

export interface PlacedRune {
  uid: string;
  runeId: string;
  /** Canvas center X (snapped to GRID_STEP, spine = 280). */
  x: number;
  /** Canvas center Y (snapped to GRID_STEP, midline = 280). */
  y: number;
  /** Scale factor between 0.5 and 2.5. */
  scale: number;
  /** Degrees normalized to [0, 360). */
  rotation: number;
  flippedX: boolean;
  flippedY: boolean;
  /** Temporarily hides rune from canvas, exports, and analysis without deleting it. */
  hidden?: boolean;
  /** Personal magical attunement, deity association, and historical references. */
  notes?: RuneNotes;
}

export interface WorkspaceSnapshot {
  runes: PlacedRune[];
  strokeWidth: number;
  strokeCap: StrokeCapMode;
  frame: FrameConfig;
  intention: string;
}

export interface SavedDraft {
  id: string;
  name: string;
  strokeWidth: number;
  strokeCap?: StrokeCapMode;
  frame?: FrameConfig;
  intention?: string;
  runes: PlacedRune[];
  updatedAt: string;
}

export interface AnalysisHistoryEntry {
  id: string;
  label: string;
  strokeWidth: number;
  strokeCap?: StrokeCapMode;
  frame?: FrameConfig;
  intention?: string;
  runes: PlacedRune[];
  analysis: BindRuneAnalysis;
}

export function normalizeAngle(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

export function snapToGrid(value: number, step: number = GRID_STEP): number {
  return Math.round(value / step) * step;
}

export function clampScale(value: number): number {
  return Math.min(2.5, Math.max(0.5, Number(value.toFixed(2))));
}

/**
 * Returns true when an asymmetrical rune is rotated close to 180° (within ±15°),
 * marking it as Merkstave (inverted/shadow orientation).
 */
export function isRuneMerkstave(
  rotation: number,
  isRotationallySymmetrical: boolean
): boolean {
  if (isRotationallySymmetrical) return false;
  const norm = normalizeAngle(rotation);
  return Math.abs(norm - 180) <= 15;
}

export function buildTransformString(rune: PlacedRune): string {
  const sx = rune.flippedX ? -rune.scale : rune.scale;
  const sy = rune.flippedY ? -rune.scale : rune.scale;
  return `translate(${rune.x}, ${rune.y}) rotate(${rune.rotation}) scale(${sx}, ${sy}) translate(-50, -80)`;
}

/**
 * Computes a deterministic fingerprint of the visible bind-rune composition + intention
 * so the UI can flag an open AI report as stale after any edit.
 */
export function computeCompositionHash(
  runes: PlacedRune[],
  strokeWidth: number,
  strokeCap: StrokeCapMode,
  frame: FrameConfig,
  intention: string
): string {
  const visible = runes
    .filter((r) => !r.hidden)
    .map(
      (r) =>
        `${r.runeId}:${r.x},${r.y}:${r.scale.toFixed(2)}:${r.rotation}:${r.flippedX ? 1 : 0}${r.flippedY ? 1 : 0}`
    )
    .join('|');
  return `${strokeWidth.toFixed(1)}:${strokeCap}:${frame.shape}:${frame.padding}:${intention.trim()}::${visible}`;
}
