import { RUNE_MAP } from '../data/elderFuthark';
import type { GeometrySummaryPayload } from '../shared/providers';
import { CANVAS_SIZE, SAFE_MARGIN, type FrameConfig, type PlacedRune } from '../types/forge';

export interface Point2D {
  x: number;
  y: number;
}

export interface Segment2D {
  uid: string;
  runeName: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface IntersectionPoint {
  x: number;
  y: number;
  uids: string[];
  runeNames: string[];
}

export interface SharedStaveSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  uids: string[];
  runeNames: string[];
}

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface RuneMetrics {
  uid: string;
  runeName: string;
  box: BoundingBox;
  centerX: number;
  centerY: number;
  outOfSafeArea: boolean;
  clippedEdge: boolean;
}

export interface GeometryReport {
  segments: Segment2D[];
  intersections: IntersectionPoint[];
  sharedStaves: SharedStaveSegment[];
  closedRegionCount: number;
  runeMetrics: Record<string, RuneMetrics>;
  outOfBoundsUids: string[];
  clippedUids: string[];
  overallBox: BoundingBox | null;
}

/** Parses pure straight-line M/L SVG path strings into local 100x160 segments. */
export function parsePathToLocalSegments(pathData: string): Array<[Point2D, Point2D]> {
  const tokens = pathData.match(/[ML]|-?\d+(?:\.\d+)?/gi) ?? [];
  const segs: Array<[Point2D, Point2D]> = [];
  let cmd = '';
  let current: Point2D | null = null;
  let i = 0;

  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok === 'M' || tok === 'L') {
      cmd = tok;
      i += 1;
      continue;
    }
    const x = Number(tok);
    const y = Number(tokens[i + 1]);
    i += 2;
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;

    const pt: Point2D = { x, y };
    if (cmd === 'M') {
      current = pt;
      cmd = 'L'; // Subsequent coordinate pairs after M act as implicit L
    } else if (cmd === 'L' && current) {
      segs.push([current, pt]);
      current = pt;
    }
  }
  return segs;
}

function transformLocalPoint(pt: Point2D, rune: PlacedRune): Point2D {
  const lx = (pt.x - 50) * (rune.flippedX ? -rune.scale : rune.scale);
  const ly = (pt.y - 80) * (rune.flippedY ? -rune.scale : rune.scale);
  const rad = (rune.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: rune.x + lx * cos - ly * sin,
    y: rune.y + lx * sin + ly * cos,
  };
}

function distSq(a: Point2D, b: Point2D): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function cross2D(ax: number, ay: number, bx: number, by: number): number {
  return ax * by - ay * bx;
}

const EPS = 1e-4;
const SNAP_VERTEX_TOLERANCE = 3.5;

function intersectSegments(
  a: Segment2D,
  b: Segment2D
):
  | { kind: 'none' }
  | { kind: 'point'; pt: Point2D }
  | { kind: 'collinear'; seg: [Point2D, Point2D] } {
  const rx = a.x2 - a.x1;
  const ry = a.y2 - a.y1;
  const sx = b.x2 - b.x1;
  const sy = b.y2 - b.y1;
  const rLen = Math.hypot(rx, ry);
  const sLen = Math.hypot(sx, sy);
  if (rLen < EPS || sLen < EPS) return { kind: 'none' };

  const denom = cross2D(rx, ry, sx, sy);
  const qpx = b.x1 - a.x1;
  const qpy = b.y1 - a.y1;

  // Parallel / collinear check using normalized perpendicular distance
  const angleSin = Math.abs(denom) / (rLen * sLen);
  if (angleSin < 0.02) {
    const perpDist = Math.abs(cross2D(qpx, qpy, rx, ry)) / rLen;
    if (perpDist > 2.2) return { kind: 'none' };

    // Project segment B onto unit direction of A
    const ux = rx / rLen;
    const uy = ry / rLen;
    const t0 = qpx * ux + qpy * uy;
    const t1 = (b.x2 - a.x1) * ux + (b.y2 - a.y1) * uy;
    const minT = Math.max(0, Math.min(t0, t1));
    const maxT = Math.min(rLen, Math.max(t0, t1));
    if (maxT - minT > 6) {
      return {
        kind: 'collinear',
        seg: [
          { x: a.x1 + ux * minT, y: a.y1 + uy * minT },
          { x: a.x1 + ux * maxT, y: a.y1 + uy * maxT },
        ],
      };
    }
    return { kind: 'none' };
  }

  const t = cross2D(qpx, qpy, sx, sy) / denom;
  const u = cross2D(qpx, qpy, rx, ry) / denom;
  if (t >= -0.005 && t <= 1.005 && u >= -0.005 && u <= 1.005) {
    return {
      kind: 'point',
      pt: {
        x: a.x1 + t * rx,
        y: a.y1 + t * ry,
      },
    };
  }
  return { kind: 'none' };
}

/**
 * Estimates independent closed cycles (planar faces / negative-space loops)
 * using Euler's planar graph formula: C = E - V + K on snapped segment vertices.
 */
function estimateClosedRegions(
  segments: Segment2D[],
  extraPoints: Point2D[]
): number {
  if (segments.length < 3) return 0;

  // Subdivide segments at any intersection point that falls strictly inside
  const points: Point2D[] = [];
  const getOrCreateVertex = (pt: Point2D): number => {
    for (let i = 0; i < points.length; i++) {
      if (distSq(points[i], pt) <= SNAP_VERTEX_TOLERANCE * SNAP_VERTEX_TOLERANCE) {
        return i;
      }
    }
    points.push(pt);
    return points.length - 1;
  };

  const edges = new Set<string>();
  for (const seg of segments) {
    const p1: Point2D = { x: seg.x1, y: seg.y1 };
    const p2: Point2D = { x: seg.x2, y: seg.y2 };
    const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    if (len < 1) continue;

    // Collect interior splits along this segment
    const splits: Array<{ t: number; pt: Point2D }> = [
      { t: 0, pt: p1 },
      { t: 1, pt: p2 },
    ];
    for (const pt of extraPoints) {
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const t = ((pt.x - p1.x) * dx + (pt.y - p1.y) * dy) / (len * len);
      if (t > 0.02 && t < 0.98) {
        const projX = p1.x + t * dx;
        const projY = p1.y + t * dy;
        if (Math.hypot(pt.x - projX, pt.y - projY) <= 2.5) {
          splits.push({ t, pt: { x: projX, y: projY } });
        }
      }
    }
    splits.sort((a, b) => a.t - b.t);

    for (let i = 0; i < splits.length - 1; i++) {
      const u = getOrCreateVertex(splits[i].pt);
      const v = getOrCreateVertex(splits[i + 1].pt);
      if (u !== v) {
        const key = u < v ? `${u}-${v}` : `${v}-${u}`;
        edges.add(key);
      }
    }
  }

  const V = points.length;
  const E = edges.size;
  if (V === 0 || E === 0) return 0;

  // Count connected components via BFS
  const adj: number[][] = Array.from({ length: V }, () => []);
  for (const key of edges) {
    const [uStr, vStr] = key.split('-');
    const u = Number(uStr);
    const v = Number(vStr);
    adj[u].push(v);
    adj[v].push(u);
  }
  const visited = new Uint8Array(V);
  let components = 0;
  for (let i = 0; i < V; i++) {
    if (visited[i]) continue;
    components += 1;
    const queue = [i];
    visited[i] = 1;
    while (queue.length > 0) {
      const cur = queue.pop()!;
      for (const nxt of adj[cur]) {
        if (!visited[nxt]) {
          visited[nxt] = 1;
          queue.push(nxt);
        }
      }
    }
  }

  return Math.max(0, E - V + components);
}

export function getFrameBoundingBox(
  glyphBox: BoundingBox | null,
  frame: FrameConfig
): BoundingBox | null {
  if (!glyphBox) return null;
  if (frame.shape === 'none') return glyphBox;

  const cx = (glyphBox.minX + glyphBox.maxX) / 2;
  const cy = (glyphBox.minY + glyphBox.maxY) / 2;
  const halfW = glyphBox.width / 2;
  const halfH = glyphBox.height / 2;
  const pad = frame.padding;

  let radius = Math.hypot(halfW, halfH) + pad;
  if (frame.shape === 'diamond') {
    radius = halfW + halfH + pad * 1.25;
  } else if (frame.shape === 'octagon') {
    radius = Math.max(halfW, halfH, (halfW + halfH) / Math.SQRT2) + pad * 1.15;
  }

  return {
    minX: cx - radius,
    minY: cy - radius,
    maxX: cx + radius,
    maxY: cy + radius,
    width: radius * 2,
    height: radius * 2,
  };
}

export function analyzeGeometry(
  runes: PlacedRune[],
  frame: FrameConfig = { shape: 'none', padding: 24 }
): GeometryReport {
  const visible = runes.filter((r) => !r.hidden);
  const segments: Segment2D[] = [];
  const runeMetrics: Record<string, RuneMetrics> = {};
  const outOfBoundsUids: string[] = [];
  const clippedUids: string[] = [];

  let globalMinX = Infinity;
  let globalMinY = Infinity;
  let globalMaxX = -Infinity;
  let globalMaxY = -Infinity;

  for (const placed of visible) {
    const def = RUNE_MAP[placed.runeId];
    if (!def) continue;

    const localSegs = parsePathToLocalSegments(def.pathData);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const [p1, p2] of localSegs) {
      const w1 = transformLocalPoint(p1, placed);
      const w2 = transformLocalPoint(p2, placed);
      segments.push({
        uid: placed.uid,
        runeName: def.name,
        x1: w1.x,
        y1: w1.y,
        x2: w2.x,
        y2: w2.y,
      });

      minX = Math.min(minX, w1.x, w2.x);
      minY = Math.min(minY, w1.y, w2.y);
      maxX = Math.max(maxX, w1.x, w2.x);
      maxY = Math.max(maxY, w1.y, w2.y);
    }

    if (Number.isFinite(minX)) {
      const outOfSafeArea =
        minX < SAFE_MARGIN ||
        minY < SAFE_MARGIN ||
        maxX > CANVAS_SIZE - SAFE_MARGIN ||
        maxY > CANVAS_SIZE - SAFE_MARGIN;
      const clippedEdge =
        minX < 0 || minY < 0 || maxX > CANVAS_SIZE || maxY > CANVAS_SIZE;

      if (outOfSafeArea) outOfBoundsUids.push(placed.uid);
      if (clippedEdge) clippedUids.push(placed.uid);

      runeMetrics[placed.uid] = {
        uid: placed.uid,
        runeName: def.name,
        box: {
          minX,
          minY,
          maxX,
          maxY,
          width: maxX - minX,
          height: maxY - minY,
        },
        centerX: (minX + maxX) / 2,
        centerY: (minY + maxY) / 2,
        outOfSafeArea,
        clippedEdge,
      };

      globalMinX = Math.min(globalMinX, minX);
      globalMinY = Math.min(globalMinY, minY);
      globalMaxX = Math.max(globalMaxX, maxX);
      globalMaxY = Math.max(globalMaxY, maxY);
    }
  }

  const rawPoints: Array<{ pt: Point2D; uids: [string, string]; names: [string, string] }> =
    [];
  const sharedStaves: SharedStaveSegment[] = [];

  for (let i = 0; i < segments.length; i++) {
    for (let j = i + 1; j < segments.length; j++) {
      const a = segments[i];
      const b = segments[j];
      if (a.uid === b.uid) continue;

      const hit = intersectSegments(a, b);
      if (hit.kind === 'point') {
        rawPoints.push({
          pt: hit.pt,
          uids: [a.uid, b.uid],
          names: [a.runeName, b.runeName],
        });
      } else if (hit.kind === 'collinear') {
        sharedStaves.push({
          x1: hit.seg[0].x,
          y1: hit.seg[0].y,
          x2: hit.seg[1].x,
          y2: hit.seg[1].y,
          uids: [a.uid, b.uid],
          runeNames: Array.from(new Set([a.runeName, b.runeName])),
        });
      }
    }
  }

  // Cluster nearby intersection points within 5px
  const intersections: IntersectionPoint[] = [];
  for (const item of rawPoints) {
    const existing = intersections.find(
      (p) => Math.hypot(p.x - item.pt.x, p.y - item.pt.y) <= 5
    );
    if (existing) {
      for (const uid of item.uids) {
        if (!existing.uids.includes(uid)) existing.uids.push(uid);
      }
      for (const name of item.names) {
        if (!existing.runeNames.includes(name)) existing.runeNames.push(name);
      }
    } else {
      intersections.push({
        x: Math.round(item.pt.x * 10) / 10,
        y: Math.round(item.pt.y * 10) / 10,
        uids: [...item.uids],
        runeNames: Array.from(new Set(item.names)),
      });
    }
  }

  const closedRegionCount = estimateClosedRegions(
    segments,
    intersections.map((p) => ({ x: p.x, y: p.y }))
  );

  const glyphBox: BoundingBox | null = Number.isFinite(globalMinX)
    ? {
        minX: globalMinX,
        minY: globalMinY,
        maxX: globalMaxX,
        maxY: globalMaxY,
        width: globalMaxX - globalMinX,
        height: globalMaxY - globalMinY,
      }
    : null;

  const overallBox = getFrameBoundingBox(glyphBox, frame);

  return {
    segments,
    intersections,
    sharedStaves,
    closedRegionCount,
    runeMetrics,
    outOfBoundsUids,
    clippedUids,
    overallBox,
  };
}

export function toGeometryPayload(report: GeometryReport): GeometrySummaryPayload {
  return {
    intersectionCount: report.intersections.length,
    sharedStaveCount: report.sharedStaves.length,
    closedRegionCount: report.closedRegionCount,
    outOfBoundsNames: report.outOfBoundsUids
      .map((uid) => report.runeMetrics[uid]?.runeName)
      .filter((n): n is string => Boolean(n)),
    crossings: report.intersections.slice(0, 20).map((p) => ({
      x: Math.round(p.x),
      y: Math.round(p.y),
      runes: p.runeNames,
    })),
    sharedStaves: report.sharedStaves.slice(0, 10).map((s) => ({
      x1: Math.round(s.x1),
      y1: Math.round(s.y1),
      x2: Math.round(s.x2),
      y2: Math.round(s.y2),
      runes: s.runeNames,
    })),
  };
}

export interface ImbalancedSegment {
  uid: string;
  runeName: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  mirrorX1: number;
  mirrorY1: number;
  mirrorX2: number;
  mirrorY2: number;
  matchRatio: number; // 0 (completely unmirrored) .. 1 (fully mirrored)
  side: 'left' | 'right' | 'center';
}

export interface RuneSymmetryScore {
  uid: string;
  runeName: string;
  symmetryPct: number;
  spineOffsetPx: number;
  status: 'balanced' | 'drifted' | 'imbalanced';
}

export interface BilateralSymmetryReport {
  axisX: number;
  symmetryPct: number;
  leftWeightPct: number;
  rightWeightPct: number;
  centerOfMassX: number;
  centerOfMassY: number;
  centroidOffsetPx: number;
  maxDeviationPx: number;
  verdictLabel:
    | 'No Active Staves'
    | 'Bilateral Harmony'
    | 'Minor Drift'
    | 'Bilateral Imbalance';
  imbalancedSegments: ImbalancedSegment[];
  perRuneScores: RuneSymmetryScore[];
}

function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return Math.hypot(px - projX, py - projY);
}

/**
 * Evaluates real-time bilateral symmetry of all visible rune vector segments
 * across the central binding axis (x = axisX, default 280).
 */
export function analyzeBilateralSymmetry(
  report: GeometryReport,
  runes: PlacedRune[],
  axisX: number = CANVAS_SIZE / 2
): BilateralSymmetryReport {
  const visible = runes.filter((r) => !r.hidden);
  if (report.segments.length === 0 || visible.length === 0) {
    return {
      axisX,
      symmetryPct: 100,
      leftWeightPct: 50,
      rightWeightPct: 50,
      centerOfMassX: axisX,
      centerOfMassY: axisX,
      centroidOffsetPx: 0,
      maxDeviationPx: 0,
      verdictLabel: 'No Active Staves',
      imbalancedSegments: [],
      perRuneScores: [],
    };
  }

  let totalLength = 0;
  let weightedScoreSum = 0;
  let weightedXSum = 0;
  let weightedYSum = 0;
  let leftLength = 0;
  let rightLength = 0;
  let maxDeviationPx = 0;

  const runeTotals = new Map<string, { name: string; len: number; scoreSum: number }>();
  const imbalancedSegments: ImbalancedSegment[] = [];

  for (const seg of report.segments) {
    const segLen = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
    if (segLen < 0.5) continue;

    const samples = Math.max(3, Math.min(18, Math.ceil(segLen / 6)));
    let segScoreSum = 0;

    for (let k = 0; k < samples; k++) {
      const t = (k + 0.5) / samples;
      const px = seg.x1 + (seg.x2 - seg.x1) * t;
      const py = seg.y1 + (seg.y2 - seg.y1) * t;
      const stepLen = segLen / samples;

      weightedXSum += px * stepLen;
      weightedYSum += py * stepLen;

      const dxAxis = px - axisX;
      if (dxAxis < -3) leftLength += stepLen;
      else if (dxAxis > 3) rightLength += stepLen;

      const mx = axisX * 2 - px;
      const my = py;

      let minDist = Infinity;
      for (const candidate of report.segments) {
        const d = pointToSegmentDist(
          mx,
          my,
          candidate.x1,
          candidate.y1,
          candidate.x2,
          candidate.y2
        );
        if (d < minDist) {
          minDist = d;
          if (d <= 2) break;
        }
      }

      if (minDist > maxDeviationPx) {
        maxDeviationPx = minDist;
      }

      // Smooth falloff: <= 6px -> 1.0 (symmetric within stroke/snap tolerance), >= 26px -> 0.0
      const pointScore =
        minDist <= 6 ? 1 : minDist >= 26 ? 0 : 1 - (minDist - 6) / 20;
      segScoreSum += pointScore;
    }

    const matchRatio = segScoreSum / samples;
    totalLength += segLen;
    weightedScoreSum += matchRatio * segLen;

    const entry = runeTotals.get(seg.uid) ?? {
      name: seg.runeName,
      len: 0,
      scoreSum: 0,
    };
    entry.len += segLen;
    entry.scoreSum += matchRatio * segLen;
    runeTotals.set(seg.uid, entry);

    if (matchRatio < 0.72) {
      const midX = (seg.x1 + seg.x2) / 2;
      const side: ImbalancedSegment['side'] =
        midX < axisX - 4 ? 'left' : midX > axisX + 4 ? 'right' : 'center';
      imbalancedSegments.push({
        uid: seg.uid,
        runeName: seg.runeName,
        x1: seg.x1,
        y1: seg.y1,
        x2: seg.x2,
        y2: seg.y2,
        mirrorX1: axisX * 2 - seg.x1,
        mirrorY1: seg.y1,
        mirrorX2: axisX * 2 - seg.x2,
        mirrorY2: seg.y2,
        matchRatio: Number(matchRatio.toFixed(2)),
        side,
      });
    }
  }

  const symmetryPct =
    totalLength > 0 ? Math.round((weightedScoreSum / totalLength) * 100) : 100;
  const sideTotal = leftLength + rightLength;
  const leftWeightPct =
    sideTotal > 1 ? Math.round((leftLength / sideTotal) * 100) : 50;
  const rightWeightPct = sideTotal > 1 ? 100 - leftWeightPct : 50;

  const centerOfMassX = totalLength > 0 ? weightedXSum / totalLength : axisX;
  const centerOfMassY = totalLength > 0 ? weightedYSum / totalLength : axisX;
  const centroidOffsetPx = Math.round(centerOfMassX - axisX);

  const perRuneScores: RuneSymmetryScore[] = visible.map((r) => {
    const info = runeTotals.get(r.uid);
    const pct =
      info && info.len > 0 ? Math.round((info.scoreSum / info.len) * 100) : 100;
    const status: RuneSymmetryScore['status'] =
      pct >= 88 ? 'balanced' : pct >= 65 ? 'drifted' : 'imbalanced';
    return {
      uid: r.uid,
      runeName: info?.name ?? r.runeId,
      symmetryPct: pct,
      spineOffsetPx: Math.round(r.x - axisX),
      status,
    };
  });

  const verdictLabel: BilateralSymmetryReport['verdictLabel'] =
    symmetryPct >= 88
      ? 'Bilateral Harmony'
      : symmetryPct >= 65
        ? 'Minor Drift'
        : 'Bilateral Imbalance';

  return {
    axisX,
    symmetryPct,
    leftWeightPct,
    rightWeightPct,
    centerOfMassX,
    centerOfMassY,
    centroidOffsetPx,
    maxDeviationPx: Math.round(maxDeviationPx),
    verdictLabel,
    imbalancedSegments,
    perRuneScores,
  };
}

