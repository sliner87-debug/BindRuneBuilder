import { RUNE_MAP } from '../data/elderFuthark';
import {
  CANVAS_SIZE,
  clampScale,
  MAX_RUNES,
  normalizeAngle,
  type FrameConfig,
  type FrameShape,
  type PlacedRune,
  type StrokeCapMode,
  type WorkspaceSnapshot,
} from '../types/forge';

interface CompactSharedPayload {
  v: 1;
  sw: number;
  sc: StrokeCapMode;
  fr?: FrameConfig;
  in?: string;
  r: Array<{
    id: string;
    x: number;
    y: number;
    s: number;
    rot: number;
    fx?: 1;
    fy?: 1;
    h?: 1;
  }>;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64url: string): string {
  const padded =
    b64url.replace(/-/g, '+').replace(/_/g, '/') +
    '==='.slice((b64url.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function isFrameShape(val: unknown): val is FrameShape {
  return val === 'none' || val === 'circle' || val === 'diamond' || val === 'octagon';
}

function isStrokeCap(val: unknown): val is StrokeCapMode {
  return val === 'square' || val === 'round' || val === 'butt';
}

export function encodeShareUrl(snapshot: WorkspaceSnapshot): string {
  const payload: CompactSharedPayload = {
    v: 1,
    sw: Number(snapshot.strokeWidth.toFixed(1)),
    sc: snapshot.strokeCap,
    fr:
      snapshot.frame.shape !== 'none'
        ? { shape: snapshot.frame.shape, padding: Math.round(snapshot.frame.padding) }
        : undefined,
    in: snapshot.intention.trim() ? snapshot.intention.trim().slice(0, 240) : undefined,
    r: snapshot.runes.slice(0, MAX_RUNES).map((rune) => ({
      id: rune.runeId,
      x: Math.round(rune.x),
      y: Math.round(rune.y),
      s: Number(rune.scale.toFixed(2)),
      rot: Math.round(rune.rotation),
      ...(rune.flippedX ? { fx: 1 as const } : {}),
      ...(rune.flippedY ? { fy: 1 as const } : {}),
      ...(rune.hidden ? { h: 1 as const } : {}),
    })),
  };

  const encoded = toBase64Url(JSON.stringify(payload));
  const url = new URL(window.location.href);
  url.hash = `r=${encoded}`;
  return url.toString();
}

export function decodeShareHash(hash: string): WorkspaceSnapshot | null {
  if (!hash || !hash.includes('r=')) return null;
  try {
    const match = hash.match(/r=([A-Za-z0-9_-]+)/);
    if (!match) return null;
    const json = fromBase64Url(match[1]);
    const raw = JSON.parse(json) as Partial<CompactSharedPayload>;
    if (!raw || raw.v !== 1 || !Array.isArray(raw.r) || raw.r.length === 0) {
      return null;
    }

    const runes: PlacedRune[] = [];
    raw.r.slice(0, MAX_RUNES).forEach((item, idx) => {
      if (!item || typeof item.id !== 'string' || !RUNE_MAP[item.id]) return;
      const rawX = Number(item.x);
      const rawY = Number(item.y);
      const rawScale = Number(item.s);
      const rawRot = Number(item.rot);
      runes.push({
        uid: `shared-${idx}-${item.id}`,
        runeId: item.id,
        x: Math.max(0, Math.min(CANVAS_SIZE, Math.round(Number.isFinite(rawX) ? rawX : 280))),
        y: Math.max(0, Math.min(CANVAS_SIZE, Math.round(Number.isFinite(rawY) ? rawY : 280))),
        scale: clampScale(Number.isFinite(rawScale) ? rawScale : 1.35),
        rotation: normalizeAngle(Math.round(Number.isFinite(rawRot) ? rawRot : 0)),
        flippedX: Boolean(item.fx),
        flippedY: Boolean(item.fy),
        hidden: Boolean(item.h),
      });
    });

    if (runes.length === 0) return null;

    const strokeWidth =
      typeof raw.sw === 'number' && Number.isFinite(raw.sw)
        ? Math.min(12, Math.max(2, raw.sw))
        : 5;
    const strokeCap: StrokeCapMode = isStrokeCap(raw.sc) ? raw.sc : 'square';
    const frame: FrameConfig =
      raw.fr && isFrameShape(raw.fr.shape)
        ? {
            shape: raw.fr.shape,
            padding: Math.min(48, Math.max(8, Number(raw.fr.padding) || 24)),
          }
        : { shape: 'none', padding: 24 };
    const intention = typeof raw.in === 'string' ? raw.in.slice(0, 240) : '';

    return { runes, strokeWidth, strokeCap, frame, intention };
  } catch {
    return null;
  }
}
