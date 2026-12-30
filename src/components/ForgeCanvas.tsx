import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { AlertTriangle, Orbit } from 'lucide-react';
import { ELDER_FUTHARK, RUNE_MAP } from '../data/elderFuthark';
import type { SuggestedRefinement } from '../shared/providers';
import {
  buildTransformString,
  CANVAS_SIZE,
  CENTER_SPINE_X,
  clampScale,
  GRID_STEP,
  isRuneMerkstave,
  normalizeAngle,
  SAFE_MARGIN,
  snapToGrid,
  type FrameConfig,
  type PlacedRune,
  type StrokeCapMode,
} from '../types/forge';
import type {
  BilateralSymmetryReport,
  GeometryReport,
} from '../lib/geometry';

export interface ConvergenceSignal {
  seq: number;
  mode: 'combine' | 'symmetry';
}

interface ForgeCanvasProps {
  runes: PlacedRune[];
  selectedUid: string | null;
  hoveredUid: string | null;
  previewRuneId: string | null;
  strokeWidth: number;
  strokeCap: StrokeCapMode;
  frame: FrameConfig;
  showGrid: boolean;
  showGeometry: boolean;
  showSymmetry?: boolean;
  geometry: GeometryReport;
  symmetry?: BilateralSymmetryReport;
  previewRefinements: SuggestedRefinement[] | null;
  highlightedPhantomRune?: string | null;
  convergenceSignal?: ConvergenceSignal | null;
  onTriggerConvergence?: (mode: 'combine' | 'symmetry') => void;
  onSelect: (uid: string | null) => void;
  onDragStart: () => void;
  onUpdateRuneLive: (uid: string, patch: Partial<PlacedRune>) => void;
  onDragEnd: () => void;
  expanded?: boolean;
}

type DragMode =
  | { kind: 'move'; uid: string; offsetX: number; offsetY: number; moved: boolean }
  | { kind: 'scale'; uid: string; moved: boolean }
  | { kind: 'rotate'; uid: string; moved: boolean };

interface SmartGuide {
  axis: 'x' | 'y';
  pos: number;
}

const CORNER_RADIUS = Math.hypot(40, 70); // Distance from local center (50,80) to corner (10,10)

export function ForgeCanvas({
  runes,
  selectedUid,
  hoveredUid,
  previewRuneId,
  strokeWidth,
  strokeCap,
  frame,
  showGrid,
  showGeometry,
  showSymmetry = false,
  geometry,
  symmetry,
  previewRefinements,
  highlightedPhantomRune,
  convergenceSignal,
  onTriggerConvergence,
  onSelect,
  onDragStart,
  onUpdateRuneLive,
  onDragEnd,
  expanded = false,
}: ForgeCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<DragMode | null>(null);
  const latestGeometryRef = useRef(geometry);
  const latestRunesRef = useRef(runes);
  const latestFrameRef = useRef(frame);
  latestGeometryRef.current = geometry;
  latestRunesRef.current = runes;
  latestFrameRef.current = frame;

  const [draggingUid, setDraggingUid] = useState<string | null>(null);
  const [smartGuides, setSmartGuides] = useState<SmartGuide[]>([]);
  const [isConverging, setIsConverging] = useState(false);

  const strokeJoin = strokeCap === 'round' ? 'round' : 'miter';

  const clientToSvgPoint = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: CENTER_SPINE_X, y: CENTER_SPINE_X };
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: CENTER_SPINE_X, y: CENTER_SPINE_X };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const mapped = pt.matrixTransform(ctm.inverse());
    return { x: mapped.x, y: mapped.y };
  }, []);

  const handleRunePointerDown = (
    e: ReactPointerEvent<SVGElement>,
    rune: PlacedRune
  ) => {
    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    onSelect(rune.uid);
    const point = clientToSvgPoint(e.clientX, e.clientY);
    dragRef.current = {
      kind: 'move',
      uid: rune.uid,
      offsetX: rune.x - point.x,
      offsetY: rune.y - point.y,
      moved: false,
    };
    setDraggingUid(rune.uid);
  };

  const handleScaleHandleDown = (
    e: ReactPointerEvent<SVGCircleElement>,
    rune: PlacedRune
  ) => {
    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: 'scale',
      uid: rune.uid,
      moved: false,
    };
    setDraggingUid(rune.uid);
  };

  const handleRotateHandleDown = (
    e: ReactPointerEvent<SVGCircleElement>,
    rune: PlacedRune
  ) => {
    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: 'rotate',
      uid: rune.uid,
      moved: false,
    };
    setDraggingUid(rune.uid);
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    const current = runes.find((r) => r.uid === drag.uid);
    if (!current) return;

    const point = clientToSvgPoint(e.clientX, e.clientY);

    if (drag.kind === 'move') {
      const rawX = Math.max(40, Math.min(CANVAS_SIZE - 40, point.x + drag.offsetX));
      const rawY = Math.max(40, Math.min(CANVAS_SIZE - 40, point.y + drag.offsetY));

      // Smart rune-to-rune center guides + 20px grid snap
      const others = runes.filter((r) => !r.hidden && r.uid !== drag.uid);
      const guides: SmartGuide[] = [];

      let nextX = e.altKey ? Math.round(rawX) : snapToGrid(rawX);
      let nextY = e.altKey ? Math.round(rawY) : snapToGrid(rawY);

      for (const other of others) {
        if (Math.abs(rawX - other.x) <= 7) {
          nextX = other.x;
          guides.push({ axis: 'x', pos: other.x });
          break;
        }
      }
      if (guides.every((g) => g.axis !== 'x') && Math.abs(rawX - CENTER_SPINE_X) <= 7) {
        nextX = CENTER_SPINE_X;
        guides.push({ axis: 'x', pos: CENTER_SPINE_X });
      }

      for (const other of others) {
        if (Math.abs(rawY - other.y) <= 7) {
          nextY = other.y;
          guides.push({ axis: 'y', pos: other.y });
          break;
        }
      }
      if (guides.every((g) => g.axis !== 'y') && Math.abs(rawY - CENTER_SPINE_X) <= 7) {
        nextY = CENTER_SPINE_X;
        guides.push({ axis: 'y', pos: CENTER_SPINE_X });
      }

      setSmartGuides(guides);
      if (current.x === nextX && current.y === nextY) return;

      if (!drag.moved) {
        drag.moved = true;
        onDragStart();
      }
      onUpdateRuneLive(drag.uid, { x: nextX, y: nextY });
      return;
    }

    if (drag.kind === 'scale') {
      const dist = Math.hypot(point.x - current.x, point.y - current.y);
      let nextScale = clampScale(dist / CORNER_RADIUS);
      if (e.shiftKey) {
        nextScale = clampScale(Math.round(nextScale * 4) / 4);
      }
      if (Math.abs(current.scale - nextScale) < 0.01) return;
      if (!drag.moved) {
        drag.moved = true;
        onDragStart();
      }
      onUpdateRuneLive(drag.uid, { scale: nextScale });
      return;
    }

    if (drag.kind === 'rotate') {
      const rawDeg =
        (Math.atan2(point.y - current.y, point.x - current.x) * 180) / Math.PI + 90;
      let nextRot = normalizeAngle(Math.round(rawDeg));
      const nearest15 = Math.round(nextRot / 15) * 15;
      // Soft magnetic snap to 15° increments (or hard snap when Shift is held)
      if (e.shiftKey || Math.abs(nextRot - nearest15) <= 4) {
        nextRot = normalizeAngle(nearest15);
      }
      if (current.rotation === nextRot) return;
      if (!drag.moved) {
        drag.moved = true;
        onDragStart();
      }
      onUpdateRuneLive(drag.uid, { rotation: nextRot });
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (drag?.moved) {
      onDragEnd();
    }
    dragRef.current = null;
    setDraggingUid(null);
    setSmartGuides([]);
  };

  // Glowing particle convergence sequence when combining runes or testing layout symmetries
  useEffect(() => {
    if (!convergenceSignal || convergenceSignal.seq === 0) return;
    const canvas = fxCanvasRef.current;
    if (!canvas) return;

    const geom = latestGeometryRef.current;
    const activeRunes = latestRunesRef.current.filter((r) => !r.hidden);
    if (activeRunes.length === 0) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = CANVAS_SIZE * dpr;
    canvas.height = CANVAS_SIZE * dpr;

    const boxCenter = geom.overallBox
      ? {
          x: (geom.overallBox.minX + geom.overallBox.maxX) / 2,
          y: (geom.overallBox.minY + geom.overallBox.maxY) / 2,
        }
      : { x: CENTER_SPINE_X, y: CENTER_SPINE_X };

    // Build convergence attractors: intersections, shared staves, rune anchors, and spine center
    const attractors: Array<{ x: number; y: number; color: string }> = [];
    for (const pt of geom.intersections) {
      attractors.push({ x: pt.x, y: pt.y, color: '#22d3ee' });
    }
    for (const st of geom.sharedStaves) {
      attractors.push({
        x: (st.x1 + st.x2) / 2,
        y: (st.y1 + st.y2) / 2,
        color: '#f1f5f9',
      });
    }
    for (const r of activeRunes) {
      const def = RUNE_MAP[r.runeId];
      const merk = def
        ? isRuneMerkstave(r.rotation, def.isRotationallySymmetrical)
        : false;
      attractors.push({
        x: r.x,
        y: r.y,
        color: merk ? '#f59e0b' : '#22d3ee',
      });
    }
    attractors.push({ x: boxCenter.x, y: boxCenter.y, color: '#f1f5f9' });

    interface Particle {
      sx: number;
      sy: number;
      tx: number;
      ty: number;
      swirl: number;
      delay: number;
      duration: number;
      radius: number;
      color: string;
      trail: Array<{ x: number; y: number }>;
    }

    const particles: Particle[] = [];
    const mode = convergenceSignal.mode;
    const activeFrame = latestFrameRef.current;

    // 1) Particles along transformed rune vector segments converging onto attractors
    const segs = geom.segments;
    const segBudget = mode === 'combine' ? 64 : 52;
    for (let i = 0; i < segBudget; i++) {
      const seg = segs[i % Math.max(1, segs.length)];
      if (!seg) break;
      const u = Math.random();
      const sx = seg.x1 + (seg.x2 - seg.x1) * u;
      const sy = seg.y1 + (seg.y2 - seg.y1) * u;
      const target = attractors[i % attractors.length] ?? {
        x: CENTER_SPINE_X,
        y: CENTER_SPINE_X,
        color: '#22d3ee',
      };
      const sourceRune = activeRunes.find((r) => r.uid === seg.uid);
      const sourceDef = sourceRune ? RUNE_MAP[sourceRune.runeId] : null;
      const isMerk =
        sourceRune && sourceDef
          ? isRuneMerkstave(sourceRune.rotation, sourceDef.isRotationallySymmetrical)
          : false;

      particles.push({
        sx,
        sy,
        tx: target.x,
        ty: target.y,
        swirl: (Math.random() - 0.5) * 34,
        delay: Math.random() * 160,
        duration: 680 + Math.random() * 340,
        radius: 1.8 + Math.random() * 1.9,
        color: isMerk ? '#f59e0b' : i % 4 === 0 ? '#f1f5f9' : '#22d3ee',
        trail: [],
      });
    }

    // 2) Symmetrical mirrored perimeter motes sweeping inward toward the spine & frame
    const ringCount = mode === 'symmetry' ? 32 : 20;
    const baseRadius =
      activeFrame.shape !== 'none' && geom.overallBox
        ? Math.max(145, Math.min(245, geom.overallBox.width / 2 + 12))
        : 195;

    for (let i = 0; i < ringCount; i++) {
      const angle = (i / ringCount) * Math.PI * 2;
      const sx = boxCenter.x + Math.cos(angle) * baseRadius;
      const sy = boxCenter.y + Math.sin(angle) * baseRadius;
      const target =
        mode === 'symmetry'
          ? { x: CENTER_SPINE_X, y: boxCenter.y }
          : attractors[i % attractors.length] ?? boxCenter;

      particles.push({
        sx,
        sy,
        tx: target.x,
        ty: target.y,
        swirl: mode === 'symmetry' ? (sx < CENTER_SPINE_X ? -24 : 24) : 22,
        delay: (i % 8) * 22,
        duration: 780 + (i % 5) * 45,
        radius: 1.7 + (i % 3) * 0.65,
        color: i % 3 === 0 ? '#f1f5f9' : '#22d3ee',
        trail: [],
      });
    }

    const totalMs = 1280;
    const startTs = performance.now();
    let rafId = 0;
    setIsConverging(true);

    const drawFrame = (now: number) => {
      const elapsed = now - startTs;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.globalCompositeOperation = 'lighter';

      for (const p of particles) {
        const localTime = elapsed - p.delay;
        if (localTime < 0) continue;
        const progress = Math.min(1, localTime / p.duration);
        if (progress >= 1) continue;

        // Smooth cubic ease-in-out
        const ease =
          progress < 0.5
            ? 4 * progress * progress * progress
            : 1 - Math.pow(-2 * progress + 2, 3) / 2;

        const dx = p.tx - p.sx;
        const dy = p.ty - p.sy;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const arc = Math.sin(progress * Math.PI) * p.swirl;

        const px = p.sx + dx * ease + nx * arc;
        const py = p.sy + dy * ease + ny * arc;

        p.trail.push({ x: px, y: py });
        if (p.trail.length > 6) p.trail.shift();

        const alpha =
          progress < 0.15
            ? progress / 0.15
            : progress > 0.78
              ? (1 - progress) / 0.22
              : 1;

        // Draw luminous trail
        if (p.trail.length > 1) {
          for (let k = 1; k < p.trail.length; k++) {
            const segAlpha = alpha * (k / p.trail.length) * 0.48;
            ctx.beginPath();
            ctx.moveTo(p.trail[k - 1].x, p.trail[k - 1].y);
            ctx.lineTo(p.trail[k].x, p.trail[k].y);
            ctx.strokeStyle = p.color;
            ctx.globalAlpha = segAlpha;
            ctx.lineWidth = p.radius * (k / p.trail.length) * 1.2;
            ctx.lineCap = 'round';
            ctx.stroke();
          }
        }

        // Draw glowing head mote
        ctx.globalAlpha = alpha * 0.92;
        const grad = ctx.createRadialGradient(px, py, 0, px, py, p.radius * 3.8);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.32, p.color);
        grad.addColorStop(1, 'rgba(34, 211, 238, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, p.radius * 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Harmonic convergence ripples at intersection nodes & spine center (55%..100%)
      if (elapsed > 520) {
        const rippleP = Math.min(1, (elapsed - 520) / (totalMs - 520));
        const rippleAlpha = (1 - rippleP) * 0.72;
        const uniqueNodes = attractors.slice(0, 10);
        for (const node of uniqueNodes) {
          const r = 6 + rippleP * (mode === 'symmetry' ? 54 : 38);
          ctx.globalAlpha = rippleAlpha;
          ctx.strokeStyle = node.color;
          ctx.lineWidth = 1.6 * (1 - rippleP * 0.5);
          ctx.beginPath();
          ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Central spine shimmer pulse
        if (mode === 'symmetry') {
          ctx.globalAlpha = (1 - rippleP) * 0.55;
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(CENTER_SPINE_X, 36 + rippleP * 40);
          ctx.lineTo(CENTER_SPINE_X, CANVAS_SIZE - 36 - rippleP * 40);
          ctx.stroke();
        }
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      if (elapsed < totalMs) {
        rafId = requestAnimationFrame(drawFrame);
      } else {
        ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
        setIsConverging(false);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      setIsConverging(false);
    };
  }, [convergenceSignal]);

  const visibleRunes = runes.filter((r) => !r.hidden);
  const selectedRune = runes.find((r) => r.uid === selectedUid) ?? null;
  const activeDragRune = draggingUid
    ? runes.find((r) => r.uid === draggingUid) ?? null
    : null;
  const previewDef = previewRuneId ? RUNE_MAP[previewRuneId] : null;
  const phantomDef = highlightedPhantomRune
    ? ELDER_FUTHARK.find(
        (r) =>
          highlightedPhantomRune.toLowerCase().includes(r.name.toLowerCase()) ||
          r.name.toLowerCase() === highlightedPhantomRune.trim().toLowerCase()
      ) ?? null
    : null;
  const hasSafeAreaWarning = geometry.outOfBoundsUids.length > 0;

  // Frame ring geometry matching exportCanvas.ts 1:1
  const glyphOnlyBox = (() => {
    const metrics = Object.values(geometry.runeMetrics);
    if (metrics.length === 0) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const m of metrics) {
      minX = Math.min(minX, m.box.minX);
      minY = Math.min(minY, m.box.minY);
      maxX = Math.max(maxX, m.box.maxX);
      maxY = Math.max(maxY, m.box.maxY);
    }
    return {
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
    };
  })();

  const renderCanvasFrame = () => {
    if (!glyphOnlyBox || frame.shape === 'none') return null;
    const cx = (glyphOnlyBox.minX + glyphOnlyBox.maxX) / 2;
    const cy = (glyphOnlyBox.minY + glyphOnlyBox.maxY) / 2;
    const halfW = glyphOnlyBox.width / 2;
    const halfH = glyphOnlyBox.height / 2;
    const pad = frame.padding;
    const frameStroke = Math.max(1.5, strokeWidth * 0.72);

    if (frame.shape === 'circle') {
      const r = Math.hypot(halfW, halfH) + pad;
      return (
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="#f1f5f9"
          strokeWidth={frameStroke}
          pointerEvents="none"
        />
      );
    }

    if (frame.shape === 'diamond') {
      const r = halfW + halfH + pad * 1.25;
      const pts = `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`;
      return (
        <polygon
          points={pts}
          fill="none"
          stroke="#f1f5f9"
          strokeWidth={frameStroke}
          strokeLinejoin="miter"
          pointerEvents="none"
        />
      );
    }

    const r = Math.max(halfW, halfH, (halfW + halfH) / Math.SQRT2) + pad * 1.15;
    const pts = Array.from({ length: 8 }, (_, idx) => {
      const angle = ((idx * 45 + 22.5) * Math.PI) / 180;
      return `${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`;
    }).join(' ');
    return (
      <polygon
        points={pts}
        fill="none"
        stroke="#f1f5f9"
        strokeWidth={frameStroke}
        strokeLinejoin="miter"
        pointerEvents="none"
      />
    );
  };

  return (
    <div
      className={`relative w-full aspect-square ${
        expanded ? 'max-w-[760px]' : 'max-w-[600px]'
      } mx-auto bg-[#0e121a] border border-[#1e293b] rounded-lg overflow-hidden select-none`}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
        className="w-full h-full touch-none block"
        role="img"
        aria-label="Bind-rune drafting canvas"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerDown={() => onSelect(null)}
      >
        <defs>
          <pattern
            id="forge-snap-grid"
            width={GRID_STEP}
            height={GRID_STEP}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M ${GRID_STEP} 0 L 0 0 0 ${GRID_STEP}`}
              fill="none"
              stroke="rgba(34, 211, 238, 0.08)"
              strokeWidth="1"
            />
            <circle cx="0" cy="0" r="1" fill="rgba(34, 211, 238, 0.22)" />
          </pattern>
          <pattern
            id="forge-major-grid"
            width={GRID_STEP * 4}
            height={GRID_STEP * 4}
            patternUnits="userSpaceOnUse"
          >
            <rect width={GRID_STEP * 4} height={GRID_STEP * 4} fill="url(#forge-snap-grid)" />
            <path
              d={`M ${GRID_STEP * 4} 0 L 0 0 0 ${GRID_STEP * 4}`}
              fill="none"
              stroke="rgba(34, 211, 238, 0.14)"
              strokeWidth="1"
            />
          </pattern>
        </defs>

        {/* Drafting grid layer */}
        {showGrid && (
          <g pointerEvents="none">
            <rect width={CANVAS_SIZE} height={CANVAS_SIZE} fill="url(#forge-major-grid)" />
            <line
              x1={0}
              y1={CENTER_SPINE_X}
              x2={CANVAS_SIZE}
              y2={CENTER_SPINE_X}
              stroke="rgba(34, 211, 238, 0.18)"
              strokeWidth="1"
              strokeDasharray="4 6"
            />
            <line
              x1={CENTER_SPINE_X}
              y1={0}
              x2={CENTER_SPINE_X}
              y2={CANVAS_SIZE}
              stroke="rgba(34, 211, 238, 0.4)"
              strokeWidth="1.25"
              strokeDasharray="6 6"
            />
            <circle
              cx={CENTER_SPINE_X}
              cy={CENTER_SPINE_X}
              r={4}
              fill="none"
              stroke="rgba(34, 211, 238, 0.45)"
              strokeWidth="1"
            />
          </g>
        )}

        {/* Safe-area inset box shown automatically when a rune approaches or clips the edge */}
        {hasSafeAreaWarning && (
          <rect
            x={SAFE_MARGIN}
            y={SAFE_MARGIN}
            width={CANVAS_SIZE - SAFE_MARGIN * 2}
            height={CANVAS_SIZE - SAFE_MARGIN * 2}
            fill="none"
            stroke="rgba(245, 158, 11, 0.45)"
            strokeWidth="1.25"
            strokeDasharray="6 5"
            pointerEvents="none"
          />
        )}

        {/* Smart rune-to-rune alignment guides during drag */}
        {smartGuides.map((g, idx) =>
          g.axis === 'x' ? (
            <line
              key={`gx-${idx}`}
              x1={g.pos}
              y1={0}
              x2={g.pos}
              y2={CANVAS_SIZE}
              stroke="#22d3ee"
              strokeWidth="1.25"
              strokeDasharray="4 4"
              pointerEvents="none"
            />
          ) : (
            <line
              key={`gy-${idx}`}
              x1={0}
              y1={g.pos}
              x2={CANVAS_SIZE}
              y2={g.pos}
              stroke="#22d3ee"
              strokeWidth="1.25"
              strokeDasharray="4 4"
              pointerEvents="none"
            />
          )
        )}

        {/* Enclosing Frame Ring */}
        {renderCanvasFrame()}

        {/* Placed visible runes with stroke-accurate hit paths + direct transform handles */}
        {visibleRunes.map((placed) => {
          const def = RUNE_MAP[placed.runeId];
          if (!def) return null;
          const isSelected = placed.uid === selectedUid;
          const isHovered = placed.uid === hoveredUid;
          const merkstave = isRuneMerkstave(
            placed.rotation,
            def.isRotationallySymmetrical
          );
          const accent = merkstave ? '#f59e0b' : '#22d3ee';
          const scaledStroke = strokeWidth / Math.max(0.01, placed.scale);
          const hitStroke = Math.max(26, strokeWidth + 18) / Math.max(0.01, placed.scale);
          const glyphStrokeColor = isHovered ? accent : '#f1f5f9';
          const handleR = 5.5 / placed.scale;
          const handleHitR = 16 / placed.scale;
          const rotHandleY = placed.flippedY ? 168 : -8;
          const rotStemStartY = placed.flippedY ? 150 : 10;

          return (
            <g
              key={placed.uid}
              transform={buildTransformString(placed)}
              aria-label={`${def.name} rune${merkstave ? ' (Merkstave)' : ''}`}
            >
              {/* Selection / hover bounding box */}
              {(isSelected || isHovered) && (
                <rect
                  x={10}
                  y={10}
                  width={80}
                  height={140}
                  fill={
                    isHovered
                      ? merkstave
                        ? 'rgba(245, 158, 11, 0.08)'
                        : 'rgba(34, 211, 238, 0.08)'
                      : merkstave
                        ? 'rgba(245, 158, 11, 0.04)'
                        : 'rgba(34, 211, 238, 0.04)'
                  }
                  stroke={accent}
                  strokeWidth={(isHovered ? 1.6 : 1.15) / placed.scale}
                  strokeDasharray={`${5 / placed.scale} ${4 / placed.scale}`}
                  rx={4}
                  pointerEvents="none"
                />
              )}

              {/* Hover stroke halo */}
              {isHovered && (
                <path
                  d={def.pathData}
                  fill="none"
                  stroke={accent}
                  strokeOpacity={0.32}
                  strokeWidth={scaledStroke + 8 / placed.scale}
                  strokeLinecap={strokeCap}
                  strokeLinejoin={strokeJoin}
                  pointerEvents="none"
                />
              )}

              {/* Bone-white straight-line vector glyph */}
              <path
                d={def.pathData}
                fill="none"
                stroke={glyphStrokeColor}
                strokeWidth={scaledStroke}
                strokeLinecap={strokeCap}
                strokeLinejoin={strokeJoin}
                pointerEvents="none"
                style={{ transition: 'stroke 150ms ease' }}
              />

              {/* Wide stroke-only hit path */}
              <path
                d={def.pathData}
                fill="none"
                stroke="transparent"
                strokeWidth={hitStroke}
                strokeLinecap="round"
                strokeLinejoin="round"
                pointerEvents="stroke"
                onPointerDown={(e) => handleRunePointerDown(e, placed)}
                className="cursor-grab active:cursor-grabbing"
              />

              {/* Direct on-canvas corner scale & top rotation handles for selected rune */}
              {isSelected && (
                <g>
                  <circle
                    cx={50}
                    cy={80}
                    r={3 / placed.scale}
                    fill={accent}
                    pointerEvents="none"
                  />

                  {/* Top rotation stem + knob */}
                  <line
                    x1={50}
                    y1={rotStemStartY}
                    x2={50}
                    y2={rotHandleY}
                    stroke={accent}
                    strokeWidth={1.4 / placed.scale}
                    pointerEvents="none"
                  />
                  <circle
                    cx={50}
                    cy={rotHandleY}
                    r={handleR}
                    fill="#0b0e14"
                    stroke={accent}
                    strokeWidth={1.8 / placed.scale}
                    pointerEvents="none"
                  />
                  <circle
                    cx={50}
                    cy={rotHandleY}
                    r={handleHitR}
                    fill="transparent"
                    onPointerDown={(e) => handleRotateHandleDown(e, placed)}
                    className="cursor-crosshair"
                  />

                  {/* 4 corner proportional scale handles */}
                  {[
                    [10, 10],
                    [90, 10],
                    [90, 150],
                    [10, 150],
                  ].map(([hx, hy], i) => (
                    <g key={i}>
                      <circle
                        cx={hx}
                        cy={hy}
                        r={handleR * 0.88}
                        fill="#0b0e14"
                        stroke={accent}
                        strokeWidth={1.6 / placed.scale}
                        pointerEvents="none"
                      />
                      <circle
                        cx={hx}
                        cy={hy}
                        r={handleHitR}
                        fill="transparent"
                        onPointerDown={(e) => handleScaleHandleDown(e, placed)}
                        className="cursor-nwse-resize"
                      />
                    </g>
                  ))}
                </g>
              )}
            </g>
          );
        })}

        {/* Client-side Vector Geometry Overlay (intersections + collinear shared staves) */}
        {showGeometry && (
          <g pointerEvents="none">
            {geometry.sharedStaves.map((stave, idx) => (
              <line
                key={`stave-${idx}`}
                x1={stave.x1}
                y1={stave.y1}
                x2={stave.x2}
                y2={stave.y2}
                stroke="#22d3ee"
                strokeWidth={strokeWidth + 4}
                strokeOpacity={0.35}
                strokeLinecap="round"
              />
            ))}
            {geometry.intersections.map((pt, idx) => (
              <g key={`ix-${idx}`}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={7}
                  fill="rgba(34, 211, 238, 0.16)"
                  stroke="#22d3ee"
                  strokeWidth={1.5}
                />
                <circle cx={pt.x} cy={pt.y} r={2} fill="#f1f5f9" />
              </g>
            ))}
          </g>
        )}

        {/* Real-time Bilateral Symmetry Overlay across central binding axis */}
        {showSymmetry && symmetry && visibleRunes.length > 0 && (
          <g pointerEvents="none">
            {/* Illuminated central binding axis */}
            <line
              x1={symmetry.axisX}
              y1={20}
              x2={symmetry.axisX}
              y2={CANVAS_SIZE - 20}
              stroke={
                symmetry.symmetryPct >= 88
                  ? 'rgba(34, 211, 238, 0.72)'
                  : 'rgba(245, 158, 11, 0.72)'
              }
              strokeWidth={2}
              strokeDasharray="8 4"
            />

            {/* Dashed cyan mirror-target ghosts on the opposite side of the axis */}
            {symmetry.imbalancedSegments.map((seg, idx) => (
              <line
                key={`sym-mirror-${idx}`}
                x1={seg.mirrorX1}
                y1={seg.mirrorY1}
                x2={seg.mirrorX2}
                y2={seg.mirrorY2}
                stroke="rgba(34, 211, 238, 0.42)"
                strokeWidth={Math.max(2, strokeWidth * 0.75)}
                strokeLinecap="round"
                strokeDasharray="5 5"
              />
            ))}

            {/* Highlighted asymmetric / unmatched strokes */}
            {symmetry.imbalancedSegments.map((seg, idx) => (
              <line
                key={`sym-imb-${idx}`}
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke={seg.matchRatio < 0.35 ? '#fb7185' : '#f59e0b'}
                strokeWidth={strokeWidth + 4}
                strokeOpacity={0.62}
                strokeLinecap="round"
              />
            ))}

            {/* Horizontal balance drift vector from binding axis to center of mass */}
            <line
              x1={symmetry.axisX}
              y1={symmetry.centerOfMassY}
              x2={symmetry.centerOfMassX}
              y2={symmetry.centerOfMassY}
              stroke={Math.abs(symmetry.centroidOffsetPx) <= 4 ? '#22d3ee' : '#fb7185'}
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            <circle
              cx={symmetry.axisX}
              cy={symmetry.centerOfMassY}
              r={4}
              fill="#0b0e14"
              stroke="#22d3ee"
              strokeWidth={1.75}
            />
            <circle
              cx={symmetry.centerOfMassX}
              cy={symmetry.centerOfMassY}
              r={5}
              fill={Math.abs(symmetry.centroidOffsetPx) <= 4 ? '#22d3ee' : '#fb7185'}
              fillOpacity={0.9}
              stroke="#0b0e14"
              strokeWidth={1.5}
            />
          </g>
        )}

        {/* AI Refinement ghost overlay */}
        {previewRefinements &&
          previewRefinements.map((refinement) => {
            const target = runes.find((r) => r.uid === refinement.targetUid);
            if (!target) return null;
            const def = RUNE_MAP[target.runeId];
            if (!def) return null;
            const proposed: PlacedRune = {
              ...target,
              ...refinement.patch,
            };
            return (
              <g key={`ref-${refinement.targetUid}`} pointerEvents="none">
                {(target.x !== proposed.x || target.y !== proposed.y) && (
                  <line
                    x1={target.x}
                    y1={target.y}
                    x2={proposed.x}
                    y2={proposed.y}
                    stroke="#22d3ee"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                  />
                )}
                <g transform={buildTransformString(proposed)} opacity={0.65}>
                  <path
                    d={def.pathData}
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth={strokeWidth / Math.max(0.01, proposed.scale)}
                    strokeLinecap={strokeCap}
                    strokeLinejoin={strokeJoin}
                    strokeDasharray={`${6 / proposed.scale} ${4 / proposed.scale}`}
                  />
                </g>
              </g>
            );
          })}

        {/* Ghost placement preview on hover in Rune Library */}
        {previewDef && (
          <g
            transform={`translate(${CENTER_SPINE_X}, ${CENTER_SPINE_X}) scale(1.35, 1.35) translate(-50, -80)`}
            pointerEvents="none"
            opacity={0.38}
          >
            <path
              d={previewDef.pathData}
              fill="none"
              stroke="#22d3ee"
              strokeWidth={strokeWidth / 1.35}
              strokeLinecap={strokeCap}
              strokeLinejoin={strokeJoin}
              strokeDasharray="6 5"
            />
          </g>
        )}

        {/* Highlighted emergent phantom-rune overlay */}
        {phantomDef && visibleRunes.length > 0 && (
          <g pointerEvents="none">
            {geometry.intersections.map((pt, idx) => (
              <circle
                key={`ph-ix-${idx}`}
                cx={pt.x}
                cy={pt.y}
                r={10}
                fill="rgba(245, 158, 11, 0.14)"
                stroke="#f59e0b"
                strokeWidth={1.25}
                strokeDasharray="3 3"
              />
            ))}
            <g
              transform={`translate(${
                glyphOnlyBox ? (glyphOnlyBox.minX + glyphOnlyBox.maxX) / 2 : CENTER_SPINE_X
              }, ${
                glyphOnlyBox ? (glyphOnlyBox.minY + glyphOnlyBox.maxY) / 2 : CENTER_SPINE_X
              }) scale(1.4, 1.4) translate(-50, -80)`}
              opacity={0.72}
            >
              <path
                d={phantomDef.pathData}
                fill="none"
                stroke="#f59e0b"
                strokeWidth={(strokeWidth + 1.5) / 1.4}
                strokeLinecap={strokeCap}
                strokeLinejoin={strokeJoin}
                strokeDasharray="7 5"
              />
            </g>
          </g>
        )}
      </svg>

      {/* Particle convergence HTML5 Canvas overlay (non-blocking, excluded from SVG/PNG exports) */}
      <canvas
        ref={fxCanvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full"
      />

      {/* Top-left coordinate & live geometry telemetry */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 sm:top-3 sm:left-3 max-w-[60%] sm:max-w-[70%] flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] sm:text-[11px] tabular-nums text-slate-500">
        <span>20px snap</span>
        {selectedRune && (
          <>
            <span aria-hidden="true">·</span>
            <span className={activeDragRune ? 'text-[#22d3ee]' : 'text-slate-400'}>
              x {selectedRune.x - CENTER_SPINE_X >= 0 ? '+' : ''}
              {selectedRune.x - CENTER_SPINE_X}, y {CENTER_SPINE_X - selectedRune.y >= 0 ? '+' : ''}
              {CENTER_SPINE_X - selectedRune.y}
            </span>
          </>
        )}
        {showGeometry && visibleRunes.length > 0 && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-[#22d3ee]">
              {geometry.intersections.length} crossings · {geometry.sharedStaves.length} shared ·{' '}
              {geometry.closedRegionCount} loops
            </span>
          </>
        )}
        {showSymmetry && symmetry && visibleRunes.length > 0 && (
          <>
            <span aria-hidden="true">·</span>
            <span
              className={
                symmetry.symmetryPct >= 88
                  ? 'text-[#22d3ee]'
                  : symmetry.symmetryPct >= 65
                    ? 'text-[#f59e0b]'
                    : 'text-rose-400'
              }
            >
              Sym {symmetry.symmetryPct}% (L{symmetry.leftWeightPct}/R{symmetry.rightWeightPct})
            </span>
          </>
        )}
      </div>

      {/* Top-right safe-area warning pill */}
      {hasSafeAreaWarning && (
        <div
          role="status"
          className="pointer-events-none absolute top-2.5 right-2.5 sm:top-3 sm:right-3 inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[#f59e0b]/15 border border-[#f59e0b]/50 text-[10px] sm:text-[11px] font-medium text-[#f59e0b]"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {geometry.clippedUids.length > 0 ? 'Clips edge' : 'Near edge'}
          </span>
        </div>
      )}

      {/* Spine guide micro-label */}
      {showGrid && (
        <div
          className={`pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 font-mono text-[11px] tracking-wide text-cyan-400/50 ${
            phantomDef ? 'hidden sm:block' : ''
          }`}
        >
          spine x=0
        </div>
      )}

      {/* Bottom-left active phantom-rune highlight badge */}
      {phantomDef && (
        <div
          role="status"
          className="pointer-events-none absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 max-w-[55%] truncate inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[#f59e0b]/15 border border-[#f59e0b]/50 text-[11px] font-medium text-[#f59e0b]"
        >
          <span className="truncate">Phantom: {phantomDef.name}</span>
        </div>
      )}

      {/* Bottom-right on-demand symmetry convergence replay control */}
      {visibleRunes.length > 0 && onTriggerConvergence && (
        <button
          type="button"
          onClick={() => onTriggerConvergence('symmetry')}
          title="Play particle convergence across strokes and symmetry nodes"
          className={`absolute bottom-2.5 right-2.5 min-h-[32px] px-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium rounded-md border backdrop-blur-sm transition-colors cursor-pointer whitespace-nowrap ${
            isConverging
              ? 'bg-[#22d3ee]/15 border-[#22d3ee] text-[#22d3ee]'
              : 'bg-[#0b0e14]/85 border-[#1e293b] text-slate-300 hover:border-[#22d3ee] hover:text-white'
          }`}
        >
          <Orbit className="w-3.5 h-3.5 text-[#22d3ee] shrink-0" aria-hidden="true" />
          <span>Converge</span>
        </button>
      )}

      {/* Calm zero-state guidance */}
      {visibleRunes.length === 0 && !previewDef && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
          <p className="font-display text-base font-semibold text-slate-200">
            {runes.length === 0
              ? 'Select a rune to begin drafting'
              : 'All placed runes are hidden'}
          </p>
          <p className="mt-1.5 text-sm text-slate-400 max-w-xs leading-relaxed">
            {runes.length === 0
              ? 'Combine up to 5 Elder Futhark glyphs along the center spine, then analyze intersections and phantom runes.'
              : 'Toggle the eye icon in Placed Runes to reveal hidden layers.'}
          </p>
        </div>
      )}
    </div>
  );
}
