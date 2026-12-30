import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  Download,
  FileText,
  Moon,
  Sun,
} from 'lucide-react';
import { RUNE_MAP } from '../data/elderFuthark';
import type { GematriaReport } from '../lib/gematria';
import type { GeometryReport } from '../lib/geometry';
import { renderCleanPng, triggerFileDownload } from '../lib/exportCanvas';
import {
  formatRitualBriefText,
  generateTalismanRitual,
  type LunarCycleInfo,
  type TalismanRitualPlan,
} from '../lib/ritual';
import {
  buildTransformString,
  CANVAS_SIZE,
  type FrameConfig,
  type PlacedRune,
  type StrokeCapMode,
} from '../types/forge';
import { WindowControls } from './WindowControls';

interface TalismanRitualModalProps {
  isOpen: boolean;
  isMinimized?: boolean;
  onMinimize?: () => void;
  onClose: () => void;
  runes: PlacedRune[];
  strokeWidth: number;
  strokeCap: StrokeCapMode;
  frame: FrameConfig;
  intention: string;
  onIntentionChange: (val: string) => void;
  gematria: GematriaReport;
  geometry: GeometryReport;
  onNotify: (msg: string) => void;
}

function toLocalDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateInputWithCurrentTime(dateStr: string): Date {
  const now = new Date();
  const todayStr = toLocalDateInputValue(now);
  if (!dateStr || dateStr === todayStr) return now;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return now;
  return new Date(y, m - 1, d, 12, 0, 0);
}

/**
 * Renders an accurate vector lunar disc matching phaseFraction (0 = New, 0.5 = Full).
 */
function MoonPhaseDisc({ lunar }: { lunar: LunarCycleInfo }) {
  const r = 20;
  const cx = 24;
  const cy = 24;
  const f = lunar.phaseFraction;
  // rx varies from r at 0/0.5/1 to 0 at quarters
  const rx = Math.abs(Math.cos(f * 2 * Math.PI)) * r;
  const isWaxing = f < 0.5;
  const sweepTerminator = f < 0.25 || (f >= 0.5 && f < 0.75) ? 0 : 1;

  // Lit side outer arc: right half if waxing, left half if waning
  const litOuterSweep = isWaxing ? 1 : 0;
  const litPath =
    lunar.illuminationPct >= 98
      ? null
      : lunar.illuminationPct <= 2
        ? null
        : `M ${cx} ${cy - r} A ${r} ${r} 0 0 ${litOuterSweep} ${cx} ${cy + r} A ${rx.toFixed(
            2
          )} ${r} 0 0 ${sweepTerminator} ${cx} ${cy - r} Z`;

  return (
    <svg viewBox="0 0 48 48" className="w-12 h-12 shrink-0" aria-hidden="true">
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="#0b0e14"
        stroke="#2d3c54"
        strokeWidth="1.5"
      />
      {lunar.illuminationPct >= 98 && (
        <circle cx={cx} cy={cy} r={r - 0.5} fill="#f1f5f9" />
      )}
      {litPath && <path d={litPath} fill="#f1f5f9" />}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="rgba(34, 211, 238, 0.35)"
        strokeWidth="1"
      />
    </svg>
  );
}

function RitualCompositionPreview({
  runes,
  strokeWidth,
  strokeCap,
  frame,
  geometry,
}: {
  runes: PlacedRune[];
  strokeWidth: number;
  strokeCap: StrokeCapMode;
  frame: FrameConfig;
  geometry: GeometryReport;
}) {
  const strokeJoin = strokeCap === 'round' ? 'round' : 'miter';
  const glyphBox = useMemo(() => {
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
  }, [geometry.runeMetrics]);

  const renderFrame = () => {
    if (!glyphBox || frame.shape === 'none') return null;
    const cx = (glyphBox.minX + glyphBox.maxX) / 2;
    const cy = (glyphBox.minY + glyphBox.maxY) / 2;
    const halfW = glyphBox.width / 2;
    const halfH = glyphBox.height / 2;
    const pad = frame.padding;
    const sw = Math.max(1.5, strokeWidth * 0.72);

    if (frame.shape === 'circle') {
      const r = Math.hypot(halfW, halfH) + pad;
      return <circle cx={cx} cy={cy} r={r} fill="none" stroke="#f1f5f9" strokeWidth={sw} />;
    }
    if (frame.shape === 'diamond') {
      const r = halfW + halfH + pad * 1.25;
      const pts = `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`;
      return <polygon points={pts} fill="none" stroke="#f1f5f9" strokeWidth={sw} />;
    }
    const r = Math.max(halfW, halfH, (halfW + halfH) / Math.SQRT2) + pad * 1.15;
    const pts = Array.from({ length: 8 }, (_, idx) => {
      const angle = ((idx * 45 + 22.5) * Math.PI) / 180;
      return `${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`;
    }).join(' ');
    return <polygon points={pts} fill="none" stroke="#f1f5f9" strokeWidth={sw} />;
  };

  return (
    <svg
      viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
      className="w-full aspect-square bg-[#0e121a] border border-[#1e293b] rounded-md"
      role="img"
      aria-label="Active bind-rune talisman preview"
    >
      <circle
        cx={CANVAS_SIZE / 2}
        cy={CANVAS_SIZE / 2}
        r={CANVAS_SIZE * 0.42}
        fill="none"
        stroke="rgba(34, 211, 238, 0.1)"
        strokeWidth="1"
        strokeDasharray="4 6"
      />
      {renderFrame()}
      {runes
        .filter((r) => !r.hidden)
        .map((placed) => {
          const def = RUNE_MAP[placed.runeId];
          if (!def) return null;
          return (
            <g key={placed.uid} transform={buildTransformString(placed)}>
              <path
                d={def.pathData}
                fill="none"
                stroke="#f1f5f9"
                strokeWidth={strokeWidth / Math.max(0.01, placed.scale)}
                strokeLinecap={strokeCap}
                strokeLinejoin={strokeJoin}
              />
            </g>
          );
        })}
    </svg>
  );
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currY = y;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, currY);
      line = words[i];
      currY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, currY);
    currY += lineHeight;
  }
  return currY;
}

async function renderRitualCardPng(
  runes: PlacedRune[],
  strokeWidth: number,
  strokeCap: StrokeCapMode,
  frame: FrameConfig,
  plan: TalismanRitualPlan,
  gematria: GematriaReport
): Promise<Blob> {
  const { dataUrl } = await renderCleanPng(
    runes,
    strokeWidth,
    {
      colorway: 'obsidian',
      strokeCap,
      frame,
      autoCrop: true,
      cropPadding: 28,
    },
    512
  );

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load glyph raster.'));
    el.src = dataUrl;
  });

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  // Background & hairline border
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, W - 56, H - 56);

  // Header
  ctx.fillStyle = '#22d3ee';
  ctx.font = '600 18px sans-serif';
  ctx.fillText('BIND-RUNE FORGE · TALISMAN CONSECRATION SHEET', 64, 86);

  ctx.fillStyle = '#f1f5f9';
  ctx.font = '700 34px sans-serif';
  ctx.fillText(plan.runeNames.join(' + ') || 'Bind-Rune Talisman', 64, 134);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '400 18px monospace';
  ctx.fillText(
    `${plan.generatedForDate} · Gematria Σ ${gematria.rawSum} → ${gematria.reduction.displayRoot} · U:M ${gematria.comparison.countRatio.label}`,
    64,
    170
  );

  // Artwork container
  ctx.fillStyle = '#0e121a';
  ctx.fillRect(64, 204, 420, 420);
  ctx.strokeStyle = '#1e293b';
  ctx.strokeRect(64, 204, 420, 420);
  ctx.drawImage(img, 78, 218, 392, 392);

  // Right-side timing specifications
  let ry = 232;
  const rx = 516;
  const rw = 500;

  const drawSpec = (label: string, val: string, accent = '#f1f5f9') => {
    ctx.fillStyle = '#64748b';
    ctx.font = '600 15px sans-serif';
    ctx.fillText(label, rx, ry);
    ry += 26;
    ctx.fillStyle = accent;
    ctx.font = '500 20px sans-serif';
    ry = wrapCanvasText(ctx, val, rx, ry, rw, 26);
    ry += 16;
  };

  drawSpec('STATED INTENTION', plan.intentionText, '#f1f5f9');
  drawSpec('PHONETIC GALDR', plan.phoneticChant, '#22d3ee');
  drawSpec(
    'PLANETARY DAY & HOUR',
    `${plan.primaryPlanet.planet} (${plan.primaryPlanet.dayName})${
      plan.nextAlignedHour
        ? ` · ${plan.nextAlignedHour.startTimeLabel}–${plan.nextAlignedHour.endTimeLabel}`
        : ''
    }`,
    '#f1f5f9'
  );
  drawSpec(
    'LUNAR TIMING',
    `${plan.recommendedLunarWindow} (Current: ${plan.lunarCycle.phaseName}, ${plan.lunarCycle.illuminationPct}%)`,
    '#f59e0b'
  );
  drawSpec('MATERIAL & ORIENTATION', `${plan.mediumSuggestion} · Face ${plan.cardinalDirection}`, '#cbd5e1');

  // Divider
  let sy = 672;
  ctx.strokeStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(64, sy);
  ctx.lineTo(W - 64, sy);
  ctx.stroke();

  sy += 46;
  ctx.fillStyle = '#22d3ee';
  ctx.font = '600 18px sans-serif';
  ctx.fillText('CONSECRATION PROTOCOL', 64, sy);
  sy += 34;

  for (const step of plan.consecrationSteps) {
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '600 20px sans-serif';
    ctx.fillText(`0${step.stepNumber}. ${step.title}`, 64, sy);
    sy += 26;
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '400 18px sans-serif';
    sy = wrapCanvasText(ctx, `${step.instruction} ${step.detail}`, 64, sy, W - 128, 25);
    sy += 14;
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('PNG export failed.'));
    }, 'image/png');
  });
}

export function TalismanRitualModal({
  isOpen,
  isMinimized = false,
  onMinimize,
  onClose,
  runes,
  strokeWidth,
  strokeCap,
  frame,
  intention,
  onIntentionChange,
  gematria,
  geometry,
  onNotify,
}: TalismanRitualModalProps) {
  const [dateInput, setDateInput] = useState<string>(() =>
    toLocalDateInputValue(new Date())
  );
  const [showFullHours, setShowFullHours] = useState(false);
  const [exportingCard, setExportingCard] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const targetDate = useMemo(
    () => parseDateInputWithCurrentTime(dateInput),
    [dateInput]
  );

  const plan = useMemo(
    () =>
      generateTalismanRitual(
        runes,
        frame,
        intention,
        gematria,
        geometry,
        targetDate
      ),
    [runes, frame, intention, gematria, geometry, targetDate]
  );

  if (!isOpen) return null;

  const isToday = dateInput === toLocalDateInputValue(new Date());

  const handleCopyBrief = async () => {
    const text = formatRitualBriefText(plan, gematria);
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Ritual brief copied to clipboard');
    } catch {
      onNotify('Clipboard unavailable in this browser');
    }
  };

  const handleDownloadTxt = () => {
    const text = formatRitualBriefText(plan, gematria);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    triggerFileDownload(blob, 'bind-rune-ritual.txt');
    onNotify('Downloaded ritual brief (.txt)');
  };

  const handleDownloadCardPng = async () => {
    setExportingCard(true);
    try {
      const blob = await renderRitualCardPng(
        runes,
        strokeWidth,
        strokeCap,
        frame,
        plan,
        gematria
      );
      triggerFileDownload(blob, 'talisman-consecration-card.png');
      onNotify('Downloaded talisman consecration card (.png)');
    } catch {
      onNotify('Unable to export consecration card');
    } finally {
      setExportingCard(false);
    }
  };

  const statusTone =
    plan.lunarAlignmentStatus === 'optimal'
      ? 'text-[#22d3ee]'
      : plan.lunarAlignmentStatus === 'favorable'
        ? 'text-emerald-300'
        : 'text-[#f59e0b]';

  const statusLabel =
    plan.lunarAlignmentStatus === 'optimal'
      ? 'Peak Lunar Match'
      : plan.lunarAlignmentStatus === 'favorable'
        ? 'Favorable Phase'
        : 'Contrast Phase';

  return (
    <div
      className={
        isMinimized
          ? 'hidden'
          : 'fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6'
      }
      role="dialog"
      aria-modal="true"
      aria-label="Talisman Ritual Generator"
    >
      <button
        type="button"
        aria-label="Close ritual modal"
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px] cursor-pointer"
      />

      <div
        className={`relative w-full ${
          isExpanded ? 'max-w-none h-[96vh]' : 'max-w-4xl max-h-[92vh]'
        } bg-[#0b0e14] border border-[#1e293b] rounded-lg shadow-2xl flex flex-col overflow-hidden min-w-0`}
      >
        {/* Header */}
        <div className="px-3.5 sm:px-5 py-3.5 sm:py-4 border-b border-[#1e293b] bg-[#111620] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-lg font-semibold text-[#f1f5f9] truncate">
              Talisman Ritual Generator
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {plan.runeNames.join(' + ') || 'Active Bind-Rune'}{' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="font-mono tabular-nums text-slate-300">
                Σ {gematria.rawSum} → {gematria.reduction.displayRoot}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {!isCollapsed && (
              <>
                <div className="flex items-center gap-1.5 bg-[#0b0e14] border border-[#1e293b] rounded-md px-2.5 min-h-[36px]">
                  <Calendar className="w-3.5 h-3.5 text-[#22d3ee] shrink-0" aria-hidden="true" />
                  <label htmlFor="ritual-target-date" className="sr-only">
                    Target ritual date
                  </label>
                  <input
                    id="ritual-target-date"
                    type="date"
                    value={dateInput}
                    onChange={(e) => setDateInput(e.target.value)}
                    className="bg-transparent text-xs font-mono tabular-nums text-[#f1f5f9] focus:outline-none cursor-pointer"
                  />
                </div>
                {!isToday && (
                  <button
                    type="button"
                    onClick={() => setDateInput(toLocalDateInputValue(new Date()))}
                    className="min-h-[36px] px-2.5 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-300 hover:border-[#22d3ee] cursor-pointer"
                  >
                    Today
                  </button>
                )}
              </>
            )}
            <WindowControls
              windowLabel="Talisman ritual modal"
              isCollapsed={isCollapsed}
              onToggleCollapse={() => setIsCollapsed((c) => !c)}
              isExpanded={isExpanded}
              onToggleExpand={() => {
                setIsCollapsed(false);
                setIsExpanded((e) => !e);
              }}
              onMinimize={onMinimize}
              onClose={onClose}
            />
          </div>
        </div>

        {/* Scrollable Content */}
        {!isCollapsed && (
        <>
        <div className="flex-1 overflow-y-auto thin-scroll p-3.5 sm:p-5 space-y-6">
          {/* Top 2-column bundle: Active Composition + Timing & Astronomical Windows */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
            {/* Left: Composition Bundle & Brief */}
            <div className="md:col-span-5 p-4 rounded-lg bg-[#111620] border border-[#1e293b] flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <RitualCompositionPreview
                  runes={runes}
                  strokeWidth={strokeWidth}
                  strokeCap={strokeCap}
                  frame={frame}
                  geometry={geometry}
                />

                <div className="space-y-1">
                  <label
                    htmlFor="ritual-intention-input"
                    className="block text-[11px] font-medium text-slate-400"
                  >
                    Talisman Intention Brief
                  </label>
                  <input
                    id="ritual-intention-input"
                    type="text"
                    maxLength={240}
                    value={intention}
                    onChange={(e) => onIntentionChange(e.target.value)}
                    placeholder="Enter consecration focus…"
                    className="w-full min-h-[38px] px-3 py-1.5 text-xs bg-[#0b0e14] border border-[#1e293b] rounded-md text-[#f1f5f9] placeholder:text-slate-500 focus:outline-none focus:border-[#22d3ee]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#1e293b] space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Phonetic Galdr</span>
                  <span className="font-mono font-semibold text-[#22d3ee]">
                    {plan.phoneticChant}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">U : M Ratio</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {gematria.comparison.countRatio.label} (
                    {gematria.comparison.hasMerkstave
                      ? `${gematria.comparison.weightedMerkstavePct}% Merkstave`
                      : `${gematria.comparison.weightedUprightPct}% Upright`}
                    )
                  </span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-slate-400 shrink-0">Orientation</span>
                  <span className="text-right text-slate-200">
                    {plan.cardinalDirection}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Lunar Cycle & Planetary Hour Timing */}
            <div className="md:col-span-7 space-y-4 flex flex-col">
              {/* Lunar Cycle Timing */}
              <div className="p-4 rounded-lg bg-[#111620] border border-[#1e293b] space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <MoonPhaseDisc lunar={plan.lunarCycle} />
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-slate-400 inline-flex items-center gap-1.5">
                        <Moon className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                        <span>Lunar Cycle Timing</span>
                      </p>
                      <h3 className="text-sm sm:text-base font-semibold text-[#f1f5f9]">
                        {plan.lunarCycle.phaseName}{' '}
                        <span className="font-mono text-xs font-normal tabular-nums text-slate-400">
                          {plan.lunarCycle.illuminationPct}% lit · Day{' '}
                          {plan.lunarCycle.ageDays}
                        </span>
                      </h3>
                    </div>
                  </div>
                  <span className={`text-xs font-semibold shrink-0 ${statusTone}`}>
                    {statusLabel}
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {plan.lunarAlignmentNote}
                </p>

                <div className="pt-2.5 border-t border-[#1e293b] space-y-2 text-xs">
                  <p className="text-slate-400">
                    Target Window:{' '}
                    <strong className="text-[#f1f5f9] font-medium">
                      {plan.recommendedLunarWindow}
                    </strong>
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px] tabular-nums">
                    <div className="p-2 rounded bg-[#0e121a] border border-[#1e293b]">
                      <span className="block text-[10px] text-slate-500">New Moon</span>
                      <span className="text-slate-200">in {plan.lunarCycle.daysToNew}d</span>
                    </div>
                    <div className="p-2 rounded bg-[#0e121a] border border-[#1e293b]">
                      <span className="block text-[10px] text-slate-500">1st Qtr</span>
                      <span className="text-slate-200">
                        in {plan.lunarCycle.daysToFirstQuarter}d
                      </span>
                    </div>
                    <div className="p-2 rounded bg-[#0e121a] border border-[#1e293b]">
                      <span className="block text-[10px] text-slate-500">Full Moon</span>
                      <span className="text-[#22d3ee]">in {plan.lunarCycle.daysToFull}d</span>
                    </div>
                    <div className="p-2 rounded bg-[#0e121a] border border-[#1e293b]">
                      <span className="block text-[10px] text-slate-500">Last Qtr</span>
                      <span className="text-slate-200">
                        in {plan.lunarCycle.daysToLastQuarter}d
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Planetary Hours & Correspondences */}
              <div className="p-4 rounded-lg bg-[#111620] border border-[#1e293b] space-y-3 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium text-slate-400 inline-flex items-center gap-1.5">
                      <Sun className="w-3.5 h-3.5 text-[#f59e0b]" aria-hidden="true" />
                      <span>Planetary Hour Recommendation</span>
                    </p>
                    <h3 className="text-sm sm:text-base font-semibold text-[#f1f5f9] mt-0.5">
                      Hour of {plan.primaryPlanet.planet}{' '}
                      <span className="text-xs font-normal text-slate-400">
                        (Day: {plan.primaryPlanet.dayName} · Alt: {plan.secondaryPlanet.planet})
                      </span>
                    </h3>
                  </div>
                  {isToday && (
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-medium shrink-0 ${
                        plan.isCurrentHourAligned ? 'text-[#22d3ee]' : 'text-slate-400'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Now: {plan.currentHourPlanet}</span>
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {plan.primaryPlanet.domainNote} Pair with{' '}
                  <span className="text-[#f1f5f9]">{plan.primaryPlanet.incense}</span> and{' '}
                  <span className="text-[#f1f5f9]">{plan.mediumSuggestion.toLowerCase()}</span>.
                </p>

                {/* Recommended Hour Windows for Selected Date */}
                <div className="pt-2.5 border-t border-[#1e293b] space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-400">
                      Aligned Hours on {plan.generatedForDate} (Day ruler:{' '}
                      <strong className="text-slate-200">{plan.dayRuler}</strong>)
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowFullHours((v) => !v)}
                      className="text-[11px] font-medium text-[#22d3ee] hover:text-cyan-300 cursor-pointer whitespace-nowrap"
                    >
                      {showFullHours ? 'Show aligned only' : 'All 24 hours'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto thin-scroll pr-1">
                    {plan.planetaryHours
                      .filter((slot) => showFullHours || slot.isRecommended)
                      .map((slot) => {
                        const isPrimary = slot.planet === plan.primaryPlanet.planet;
                        return (
                          <div
                            key={slot.index}
                            className={`px-2.5 py-1.5 rounded border text-[11px] font-mono tabular-nums ${
                              slot.isCurrent
                                ? 'bg-[#22d3ee]/15 border-[#22d3ee] text-[#f1f5f9]'
                                : isPrimary
                                  ? 'bg-[#0e121a] border-[#22d3ee]/45 text-slate-200'
                                  : slot.isRecommended
                                    ? 'bg-[#0e121a] border-[#2d3c54] text-slate-300'
                                    : 'bg-[#0b0e14] border-[#1e293b] text-slate-500'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={
                                  isPrimary
                                    ? 'font-semibold text-[#22d3ee]'
                                    : slot.isRecommended
                                      ? 'font-medium text-slate-200'
                                      : ''
                                }
                              >
                                {slot.planet}
                              </span>
                              <span className="text-[10px] opacity-75">
                                {slot.period} {slot.hourOfPeriod}
                              </span>
                            </div>
                            <p className="text-[10px] opacity-80 mt-0.5">
                              {slot.startTimeLabel}–{slot.endTimeLabel}
                            </p>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Consecration Protocol Steps */}
          <section className="p-4 sm:p-5 rounded-lg bg-[#111620] border border-[#1e293b] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm sm:text-base font-semibold text-[#f1f5f9] inline-flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#22d3ee]" aria-hidden="true" />
                <span>Consecration Instructions</span>
              </h3>
              <span className="text-xs text-slate-400">
                {geometry.intersections.length} crossings · {geometry.sharedStaves.length} shared
                staves
              </span>
            </div>

            <ol className="divide-y divide-[#1e293b] border border-[#1e293b] rounded-md bg-[#0e121a]">
              {plan.consecrationSteps.map((step) => (
                <li key={step.stepNumber} className="p-3.5 sm:p-4 space-y-1">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-xs tabular-nums text-[#22d3ee] font-semibold">
                      0{step.stepNumber}.
                    </span>
                    <h4 className="text-sm font-semibold text-[#f1f5f9]">
                      {step.title}
                    </h4>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed pl-7">
                    {step.instruction}
                  </p>
                  <p className="text-xs text-slate-400 leading-relaxed pl-7">
                    {step.detail}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Footer Export Actions */}
        <div className="px-3.5 sm:px-5 py-3.5 border-t border-[#1e293b] bg-[#111620] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-400 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-[#22d3ee] shrink-0" aria-hidden="true" />
            <span>
              Astronomical lunar phase &amp; Chaldean planetary hours calculated locally.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyBrief}
              className="min-h-[40px] px-3 inline-flex items-center gap-1.5 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
              <span>Copy Brief</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadTxt}
              className="min-h-[40px] px-3 inline-flex items-center gap-1.5 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
              <span>Download .TXT</span>
            </button>
            <button
              type="button"
              disabled={exportingCard}
              onClick={handleDownloadCardPng}
              className="min-h-[40px] px-4 inline-flex items-center gap-1.5 text-xs font-semibold rounded-md bg-[#22d3ee] text-[#0b0e14] hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{exportingCard ? 'Rendering…' : 'Consecration Card (.PNG)'}</span>
            </button>
          </div>
        </div>
        </>
        )}
      </div>
    </div>
  );
}
