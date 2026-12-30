import { useMemo, useState } from 'react';
import { BookMarked, Plus } from 'lucide-react';
import { RUNE_MAP } from '../data/elderFuthark';
import { analyzeGematria } from '../lib/gematria';
import { analyzeGeometry } from '../lib/geometry';
import {
  LEGENDARY_TEMPLATES,
  TEMPLATE_CATEGORIES,
  type LegendaryTemplate,
  type TemplateCategory,
} from '../lib/legendaryTemplates';
import { getSolfeggioToneForRoot } from '../lib/solfeggio';
import {
  buildTransformString,
  CANVAS_SIZE,
  type FrameConfig,
  type PlacedRune,
  type StrokeCapMode,
} from '../types/forge';
import { WindowControls } from './WindowControls';

interface TemplatesModalProps {
  isOpen: boolean;
  isMinimized?: boolean;
  onMinimize?: () => void;
  onClose: () => void;
  onLoadTemplate: (template: LegendaryTemplate) => void;
}

function TemplatePreviewSvg({
  runes,
  strokeWidth,
  strokeCap,
  frame,
}: {
  runes: PlacedRune[];
  strokeWidth: number;
  strokeCap: StrokeCapMode;
  frame: FrameConfig;
}) {
  const strokeJoin = strokeCap === 'round' ? 'round' : 'miter';

  const frameShape = useMemo(() => {
    if (frame.shape === 'none' || runes.length === 0) return null;
    const geom = analyzeGeometry(runes, frame);
    const metrics = Object.values(geom.runeMetrics);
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
    if (!Number.isFinite(minX)) return null;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const halfW = (maxX - minX) / 2;
    const halfH = (maxY - minY) / 2;
    const pad = frame.padding;
    const sw = Math.max(2, strokeWidth * 0.72);

    if (frame.shape === 'circle') {
      const r = Math.hypot(halfW, halfH) + pad;
      return <circle cx={cx} cy={cy} r={r} fill="none" stroke="#64748b" strokeWidth={sw} />;
    }
    if (frame.shape === 'diamond') {
      const rx = halfW + halfH + pad * 1.15;
      const ry = halfH + halfW + pad * 1.15;
      const pts = `${cx},${cy - ry} ${cx + rx},${cy} ${cx},${cy + ry} ${cx - rx},${cy}`;
      return (
        <polygon
          points={pts}
          fill="none"
          stroke="#64748b"
          strokeWidth={sw}
          strokeLinejoin={strokeJoin}
        />
      );
    }
    const r = Math.max(halfW, halfH) + pad;
    const k = r * 0.4142;
    const pts = [
      `${cx - k},${cy - r}`,
      `${cx + k},${cy - r}`,
      `${cx + r},${cy - k}`,
      `${cx + r},${cy + k}`,
      `${cx + k},${cy + r}`,
      `${cx - k},${cy + r}`,
      `${cx - r},${cy + k}`,
      `${cx - r},${cy - k}`,
    ].join(' ');
    return (
      <polygon
        points={pts}
        fill="none"
        stroke="#64748b"
        strokeWidth={sw}
        strokeLinejoin={strokeJoin}
      />
    );
  }, [runes, frame, strokeWidth, strokeJoin]);

  return (
    <svg
      viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
      className="w-full aspect-square rounded-md bg-[#0b0e14] border border-[#1e293b]"
      aria-hidden="true"
    >
      <line
        x1={CANVAS_SIZE / 2}
        y1={20}
        x2={CANVAS_SIZE / 2}
        y2={CANVAS_SIZE - 20}
        stroke="#22d3ee"
        strokeOpacity={0.18}
        strokeWidth={1.5}
        strokeDasharray="6 6"
      />
      {frameShape}
      {runes.map((placed) => {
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

export function TemplatesModal({
  isOpen,
  isMinimized = false,
  onMinimize,
  onClose,
  onLoadTemplate,
}: TemplatesModalProps) {
  const [category, setCategory] = useState<'all' | TemplateCategory>('all');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const filtered = useMemo(() => {
    if (category === 'all') return LEGENDARY_TEMPLATES;
    return LEGENDARY_TEMPLATES.filter((t) => t.category === category);
  }, [category]);

  if (!isOpen) return null;

  return (
    <div
      className={
        isMinimized
          ? 'hidden'
          : 'fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4'
      }
      role="dialog"
      aria-modal="true"
      aria-label="Legendary bind-rune template library"
    >
      <button
        type="button"
        aria-label="Close templates library"
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px] cursor-pointer"
      />

      <div
        className={`relative w-full ${
          isExpanded ? 'max-w-none h-[96vh]' : 'max-w-4xl max-h-[88vh]'
        } bg-[#0b0e14] border border-[#1e293b] rounded-xl flex flex-col shadow-2xl overflow-hidden min-w-0`}
      >
        {/* Header */}
        <div className="px-3.5 sm:px-5 py-3.5 sm:py-4 border-b border-[#1e293b] bg-[#111620] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-sm sm:text-lg font-semibold text-[#f1f5f9] inline-flex items-center gap-2">
              <BookMarked className="w-4 h-4 text-[#22d3ee] shrink-0" aria-hidden="true" />
              <span className="truncate">Legendary Historical Templates</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Load authentic Elder Futhark reconstructions and Icelandic stave compositions into the Forge.
            </p>
          </div>

          <WindowControls
            windowLabel="Templates modal"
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

        {/* Category Filter Strip */}
        {!isCollapsed && (
        <>
        <div className="px-3.5 sm:px-5 py-3 border-b border-[#1e293b] bg-[#0e121a] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div
            role="group"
            aria-label="Filter templates by tradition"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#0b0e14] border border-[#1e293b] max-w-full"
          >
            {TEMPLATE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`min-h-[34px] px-2.5 sm:px-3 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  category === cat.id
                    ? 'bg-[#1e293b] text-[#f1f5f9]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
          <span className="font-mono text-[11px] tabular-nums text-slate-500">
            {filtered.length} templates
          </span>
        </div>

        {/* Template Grid */}
        <div className="flex-1 overflow-y-auto thin-scroll p-3.5 sm:p-5">
          <div
            className={`grid grid-cols-1 ${
              isExpanded ? 'md:grid-cols-2 xl:grid-cols-3' : 'md:grid-cols-2'
            } gap-4`}
          >
            {filtered.map((tpl) => {
              const gem = analyzeGematria(tpl.runes, 'ordinal');
              const geom = analyzeGeometry(tpl.runes, tpl.frame);
              const solfeggio = getSolfeggioToneForRoot(gem.reduction.root || 1);
              const runeNames = tpl.runes
                .map((r) => RUNE_MAP[r.runeId]?.name)
                .filter(Boolean)
                .join(' · ');

              return (
                <article
                  key={tpl.id}
                  className="p-3.5 sm:p-4 rounded-lg bg-[#111620] border border-[#1e293b] hover:border-[#2d3c54] transition-colors flex flex-col gap-3 min-w-0"
                >
                  <div className="flex items-start gap-3 sm:gap-4 min-w-0">
                    <div className="w-20 sm:w-28 shrink-0">
                      <TemplatePreviewSvg
                        runes={tpl.runes}
                        strokeWidth={tpl.strokeWidth}
                        strokeCap={tpl.strokeCap}
                        frame={tpl.frame}
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-[11px] font-medium text-[#22d3ee]">
                        {tpl.subtitle}
                      </p>
                      <h3 className="font-display text-sm sm:text-base font-semibold text-[#f1f5f9] leading-snug">
                        {tpl.name}
                      </h3>
                      <p className="text-[11px] text-slate-400 leading-snug">
                        {tpl.eraAndSource}
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-slate-400 pt-1">
                        {tpl.runes.length} runes · Σ {gem.rawSum} → {gem.reduction.displayRoot} ({solfeggio.freqHz} Hz)
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {tpl.historicalNote}
                  </p>

                  <div className="pt-2 border-t border-[#1e293b] flex flex-wrap items-center justify-between gap-2.5 mt-auto">
                    <div className="min-w-0 flex-1 text-[11px] text-slate-400">
                      <p className="truncate text-slate-300">{runeNames}</p>
                      <p className="font-mono tabular-nums text-slate-500">
                        {geom.intersections.length} crossings · {geom.sharedStaves.length} shared
                        {tpl.frame.shape !== 'none' ? ` · ${tpl.frame.shape} ring` : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onLoadTemplate(tpl)}
                      className="min-h-[38px] px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold rounded-md bg-[#22d3ee] text-[#0b0e14] hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Load in Forge</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
        </>
        )}
      </div>
    </div>
  );
}
