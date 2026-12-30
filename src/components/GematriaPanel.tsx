import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, Scale, Sigma } from 'lucide-react';
import { RUNE_MAP } from '../data/elderFuthark';
import {
  formatGematriaReportText,
  GEMATRIA_SYSTEMS,
  type GematriaReport,
  type GematriaSystem,
  type RunePolarity,
} from '../lib/gematria';
import { RuneGlyph } from './RuneGlyph';
import { SolfeggioPlayer } from './SolfeggioPlayer';
import { WindowControls } from './WindowControls';

interface GematriaPanelProps {
  report: GematriaReport;
  system: GematriaSystem;
  onSystemChange: (system: GematriaSystem) => void;
  selectedUid: string | null;
  onSelectRune: (uid: string) => void;
  onCopySummary: (text: string) => void;
  onMinimize?: () => void;
}

const POLARITY_LABEL: Record<RunePolarity, string> = {
  upright: 'Upright',
  merkstave: 'Merkstave',
  oblique: 'Oblique',
  symmetrical: 'Symmetrical',
};

const POLARITY_COLOR: Record<RunePolarity, string> = {
  upright: 'text-[#22d3ee]',
  merkstave: 'text-[#f59e0b]',
  oblique: 'text-slate-300',
  symmetrical: 'text-slate-400',
};

const AETT_BAR_COLOR: Record<string, string> = {
  "Freyr's": 'bg-[#22d3ee]',
  "Heimdall's": 'bg-slate-400',
  "Tyr's": 'bg-[#f59e0b]',
};

export function GematriaPanel({
  report,
  system,
  onSystemChange,
  selectedUid,
  onSelectRune,
  onCopySummary,
  onMinimize,
}: GematriaPanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const sysMeta =
    GEMATRIA_SYSTEMS.find((s) => s.id === system) ?? GEMATRIA_SYSTEMS[0];
  const { comparison, reduction, resonanceRune } = report;

  const chainEquation =
    report.entries.length > 0
      ? report.entries.map((e) => e.value).join(' + ')
      : '0';

  const isMerkWarning =
    comparison.status === 'merkstave-dominant' ||
    comparison.status === 'balanced-tension';

  const handleCopy = () => {
    onCopySummary(formatGematriaReportText(report));
  };

  return (
    <section
      id="gematria-panel"
      aria-label="Runic Gematria and Alignment Ratio Calculator"
      className="bg-[#111620] border border-[#1e293b] rounded-lg overflow-hidden scroll-mt-20 min-w-0"
    >
      {/* Header & Numbering System Control */}
      <div className="px-3.5 sm:px-5 py-3.5 border-b border-[#1e293b] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <h2 className="font-display text-sm sm:text-base font-semibold text-[#f1f5f9] tracking-[0.01em] inline-flex items-center gap-2">
                <Sigma className="w-4 h-4 text-[#22d3ee] shrink-0" aria-hidden="true" />
                <span>Runic Gematria &amp; Alignment</span>
              </h2>
              <span className="font-mono text-[11px] tabular-nums text-slate-500">
                {report.activeCount} active
                {report.hiddenCount > 0 ? ` · ${report.hiddenCount} hidden excluded` : ''}
                {isCollapsed && report.activeCount > 0
                  ? ` · Σ ${report.rawSum} → ${reduction.displayRoot}`
                  : ''}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {sysMeta.rangeNote} <span aria-hidden="true">·</span> {sysMeta.description}
            </p>
          </div>

          <div className="lg:hidden shrink-0">
            <WindowControls
              windowLabel="Gematria panel"
              isCollapsed={isCollapsed}
              onToggleCollapse={() => setIsCollapsed((c) => !c)}
              isExpanded={isExpanded}
              onToggleExpand={() => {
                setIsCollapsed(false);
                setIsExpanded((e) => !e);
              }}
              onMinimize={onMinimize}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
          <div
            role="group"
            aria-label="Gematria numbering system"
            className="inline-flex items-center gap-1 p-1 rounded-md bg-[#0b0e14] border border-[#1e293b]"
          >
            {GEMATRIA_SYSTEMS.map((opt) => {
              const active = opt.id === system;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSystemChange(opt.id)}
                  className={`min-h-[34px] px-2.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#1e293b] text-[#f1f5f9]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="hidden sm:inline">{opt.label}</span>
                  <span className="sm:hidden">{opt.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={report.activeCount === 0}
              onClick={handleCopy}
              title="Copy Gematria & alignment readout"
              className="min-h-[36px] sm:min-h-[40px] px-3 inline-flex items-center gap-1.5 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
              <span>Copy</span>
            </button>

            <div className="hidden lg:block">
              <WindowControls
                windowLabel="Gematria panel"
                isCollapsed={isCollapsed}
                onToggleCollapse={() => setIsCollapsed((c) => !c)}
                isExpanded={isExpanded}
                onToggleExpand={() => {
                  setIsCollapsed(false);
                  setIsExpanded((e) => !e);
                }}
                onMinimize={onMinimize}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      {!isCollapsed && (
      <>
      {report.activeCount === 0 ? (
        <div className="px-5 py-10 text-center space-y-1.5">
          <p className="text-sm font-medium text-slate-300">
            No active runes to calculate
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            Place or unhide one or more Elder Futhark runes on the Forge grid to compute
            their esoteric sum, root correspondence, and Upright vs. Merkstave alignment
            ratio.
          </p>
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 ${
            isExpanded ? 'lg:grid-cols-2' : 'lg:grid-cols-12'
          } divide-y lg:divide-y-0 lg:divide-x divide-[#1e293b]`}
        >
          {/* Column 1: Numerological Sum & Esoteric Correspondence */}
          <div className={`${isExpanded ? '' : 'lg:col-span-4'} p-3.5 sm:p-5 space-y-4 min-w-0`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-slate-400">
                  Numerological Sum
                </p>
                <div className="flex items-baseline gap-2.5 mt-1">
                  <span className="font-mono text-3xl font-semibold tabular-nums text-[#f1f5f9]">
                    {report.rawSum}
                  </span>
                  <span aria-hidden="true" className="text-slate-600 font-mono text-lg">
                    →
                  </span>
                  <span
                    className={`font-mono text-3xl font-semibold tabular-nums ${
                      reduction.masterNumber ? 'text-[#f59e0b]' : 'text-[#22d3ee]'
                    }`}
                  >
                    {reduction.displayRoot}
                  </span>
                </div>
              </div>
              {reduction.masterNumber !== null && (
                <span className="text-[11px] font-semibold text-[#f59e0b] text-right leading-tight pt-1">
                  Master
                  <br />
                  Number {reduction.masterNumber}
                </span>
              )}
            </div>

            {/* Reduction Chain */}
            <div className="px-3 py-2 rounded-md bg-[#0e121a] border border-[#1e293b] font-mono text-[11px] tabular-nums text-slate-300 break-words">
              <span className="text-slate-500">Σ </span>
              {chainEquation}
              <span className="text-slate-500"> = </span>
              <span className="text-[#f1f5f9]">{report.rawSum}</span>
              {reduction.steps.map((step, idx) => (
                <span key={`${step}-${idx}`}>
                  <span className="text-slate-600"> → </span>
                  <span
                    className={
                      idx === reduction.steps.length - 1
                        ? 'text-[#22d3ee] font-semibold'
                        : 'text-slate-300'
                    }
                  >
                    {step}
                  </span>
                </span>
              ))}
            </div>

            {/* Root Correspondence */}
            {reduction.correspondence && (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h3 className="text-sm font-semibold text-[#f1f5f9]">
                    {reduction.correspondence.title}
                  </h3>
                  <span className="text-[11px] text-[#22d3ee]">
                    {reduction.correspondence.keywords}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {reduction.correspondence.description}
                </p>
                <p className="text-[11px] text-slate-500">
                  Runic echo:{' '}
                  <span className="text-slate-300">
                    {reduction.correspondence.runicEcho}
                  </span>
                </p>
              </div>
            )}

            {/* Modulo-24 Resonance Rune */}
            {resonanceRune && (
              <div className="pt-3 border-t border-[#1e293b] flex items-center gap-3">
                <div className="w-10 h-12 rounded-md bg-[#0e121a] border border-[#1e293b] flex items-center justify-center shrink-0">
                  <RuneGlyph
                    rune={resonanceRune}
                    strokeWidth={7}
                    className="w-6 h-9 text-[#22d3ee]"
                  />
                </div>
                <div className="min-w-0 text-xs space-y-0.5">
                  <p className="text-[11px] text-slate-400">
                    Mod-24 Resonance Rune
                  </p>
                  <p className="font-semibold text-[#f1f5f9]">
                    {resonanceRune.name}{' '}
                    <span className="font-mono text-[11px] font-normal text-slate-400 tabular-nums">
                      #{String(resonanceRune.order).padStart(2, '0')} · {resonanceRune.aett}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {resonanceRune.keywords}
                  </p>
                </div>
              </div>
            )}

            {/* Ætt Distribution */}
            <div className="pt-3 border-t border-[#1e293b] space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400 font-medium">Ætt Distribution</span>
                {report.dominantAett && (
                  <span className="text-slate-300">
                    Dominant: <strong className="text-[#f1f5f9]">{report.dominantAett}</strong>
                  </span>
                )}
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-sm bg-[#0e121a] border border-[#1e293b]">
                {report.aettBreakdown.map((item) =>
                  item.sharePct > 0 ? (
                    <div
                      key={item.aett}
                      style={{ width: `${item.sharePct}%` }}
                      className={`${AETT_BAR_COLOR[item.aett]} transition-all duration-200`}
                      title={`${item.aett} Ætt: ${item.valueSum} (${item.sharePct}%)`}
                    />
                  ) : null
                )}
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                {report.aettBreakdown.map((item) => (
                  <div key={item.aett} className="min-w-0">
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${AETT_BAR_COLOR[item.aett]}`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.aett.replace("'s", '')}</span>
                    </div>
                    <p className="font-mono tabular-nums text-slate-200 mt-0.5 pl-3">
                      {item.valueSum}{' '}
                      <span className="text-slate-500">({item.sharePct}%)</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Column 2: Alignment Ratio vs Merkstave Comparison */}
          <div className={`${isExpanded ? '' : 'lg:col-span-4'} p-3.5 sm:p-5 space-y-4 min-w-0`}>
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-[11px] font-medium text-slate-400 inline-flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                  <span>Alignment Ratio vs. Merkstave</span>
                </p>
                <h3
                  className={`text-sm font-semibold ${
                    isMerkWarning ? 'text-[#f59e0b]' : 'text-[#22d3ee]'
                  }`}
                >
                  {comparison.verdictLabel}
                </h3>
              </div>
              {comparison.hasAsymmetricalRunes && (
                <span
                  className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                    comparison.netPolarityDelta < 0
                      ? 'text-[#f59e0b]'
                      : 'text-[#22d3ee]'
                  }`}
                >
                  {comparison.netPolarityDelta > 0
                    ? `+${comparison.netPolarityDelta}%`
                    : `${comparison.netPolarityDelta}%`}
                </span>
              )}
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {comparison.verdictSummary}
            </p>

            {/* Dual Polarity Comparison Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                <span className="text-[#22d3ee]">
                  Upright {comparison.weightedUprightPct}%
                </span>
                <span className="text-[#f59e0b]">
                  Merkstave {comparison.weightedMerkstavePct}%
                </span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-sm bg-[#0e121a] border border-[#1e293b]">
                {comparison.hasAsymmetricalRunes ? (
                  <>
                    <div
                      style={{ width: `${comparison.weightedUprightPct}%` }}
                      className="bg-[#22d3ee] transition-all duration-200"
                    />
                    <div
                      style={{ width: `${comparison.weightedMerkstavePct}%` }}
                      className="bg-[#f59e0b] transition-all duration-200"
                    />
                  </>
                ) : (
                  <div className="w-full bg-slate-500/70" />
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Value-weighted angular polarity</span>
                <span className="font-mono tabular-nums">
                  Axis {comparison.verticalAxisPct}%
                </span>
              </div>
            </div>

            {/* 2x2 Ratio & Alignment Grid */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-md bg-[#0e121a] border border-[#1e293b]">
                <p className="text-[11px] text-slate-400">Count Ratio (U : M)</p>
                <p className="font-mono text-base font-semibold tabular-nums text-[#f1f5f9] mt-0.5">
                  {comparison.countRatio.label}
                </p>
                <p className="font-mono text-[10px] tabular-nums text-slate-500 mt-0.5">
                  {comparison.uprightCount} upr · {comparison.merkstaveCount} mrk
                  {comparison.obliqueCount > 0 ? ` · ${comparison.obliqueCount} obl` : ''}
                </p>
              </div>
              <div className="p-2.5 rounded-md bg-[#0e121a] border border-[#1e293b]">
                <p className="text-[11px] text-slate-400">Value Ratio (U : M)</p>
                <p className="font-mono text-base font-semibold tabular-nums text-[#f1f5f9] mt-0.5">
                  {comparison.valueRatio.label}
                </p>
                <p className="font-mono text-[10px] tabular-nums text-slate-500 mt-0.5">
                  {comparison.uprightValueSum} : {comparison.merkstaveValueSum}
                  {comparison.symmetricalValueSum > 0
                    ? ` (+${comparison.symmetricalValueSum} sym)`
                    : ''}
                </p>
              </div>
              <div className="p-2.5 rounded-md bg-[#0e121a] border border-[#1e293b]">
                <p className="text-[11px] text-slate-400">Mean Upright</p>
                <p className="font-mono text-base font-semibold tabular-nums text-[#22d3ee] mt-0.5">
                  {comparison.uprightAlignmentPct}%
                </p>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Spine aligned: {comparison.spineAlignedPct}%
                </p>
              </div>
              <div className="p-2.5 rounded-md bg-[#0e121a] border border-[#1e293b]">
                <p className="text-[11px] text-slate-400">Mean Merkstave</p>
                <p
                  className={`font-mono text-base font-semibold tabular-nums mt-0.5 ${
                    comparison.merkstaveAlignmentPct > 0
                      ? 'text-[#f59e0b]'
                      : 'text-slate-400'
                  }`}
                >
                  {comparison.merkstaveAlignmentPct}%
                </p>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Sym share: {comparison.symmetricalSharePct}%
                </p>
              </div>
            </div>

            {/* Merkstave Sub-Analysis Box */}
            {comparison.hasMerkstave && comparison.merkstaveReduction ? (
              <div className="p-3.5 rounded-md bg-[#f59e0b]/8 border border-[#f59e0b]/40 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className="w-4 h-4 text-[#f59e0b] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 text-xs space-y-1 flex-1">
                    <p className="font-semibold text-[#f59e0b]">
                      Active Merkstave Sub-Sum: {comparison.merkstaveValueSum} →{' '}
                      {comparison.merkstaveReduction.displayRoot}
                    </p>
                    <p className="text-amber-100/85 leading-relaxed">
                      Shadow correspondence:{' '}
                      <strong className="text-amber-100">
                        {comparison.merkstaveReduction.correspondence?.title ?? '—'}
                      </strong>{' '}
                      ({comparison.merkstaveWeightSharePct}% of polar weight).
                    </p>
                    {comparison.merkstaveResonanceRune && (
                      <p className="text-[11px] text-amber-200/80 font-mono tabular-nums">
                        Merkstave Mod-24 echo: {comparison.merkstaveResonanceRune.name} (#
                        {comparison.merkstaveResonanceRune.order})
                      </p>
                    )}
                    {comparison.uprightReduction && (
                      <p className="text-[11px] text-amber-100/75 pt-1 border-t border-[#f59e0b]/25 font-mono tabular-nums">
                        vs. Non-Merkstave Sum:{' '}
                        {comparison.uprightValueSum + comparison.symmetricalValueSum} →{' '}
                        {comparison.uprightReduction.displayRoot}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-md bg-[#0e121a] border border-[#1e293b] flex items-start gap-2.5 text-xs">
                <CheckCircle2
                  className="w-4 h-4 text-[#22d3ee] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-medium text-slate-200">
                    {comparison.hasAsymmetricalRunes
                      ? 'No Active Merkstave Inversion'
                      : 'All Active Runes Are Symmetrical'}
                  </p>
                  <p className="text-slate-400 leading-relaxed">
                    {comparison.hasAsymmetricalRunes
                      ? `Merkstave sub-sum is 0. Rotating any asymmetrical rune to 180° (±15°) activates Merkstave comparison against the upright sum (${comparison.uprightValueSum + comparison.symmetricalValueSum}).`
                      : 'Rotate or add an asymmetrical rune (e.g., Algiz, Fehu, Tiwaz) to introduce Upright vs. Merkstave polarity.'}
                  </p>
                </div>
              </div>
            )}

            {comparison.flippedYCount > 0 && (
              <p className="text-[11px] text-[#f59e0b]/90 leading-snug">
                Note: {comparison.flippedYCount} active rune
                {comparison.flippedYCount > 1 ? 's use' : ' uses'} vertical mirror
                (Flip Y), which visually inverts strokes independently of rotation angle.
              </p>
            )}
          </div>

          {/* Column 3: Clickable Per-Rune Gematria & Polarity Ledger */}
          <div className={`${isExpanded ? 'lg:col-span-2 lg:border-t lg:border-[#1e293b]' : 'lg:col-span-4'} p-3.5 sm:p-5 space-y-3 min-w-0`}>
            <div className="flex items-center justify-between text-xs">
              <h3 className="font-medium text-slate-300">Active Rune Ledger</h3>
              <span className="font-mono text-[11px] tabular-nums text-slate-500">
                Click row to select
              </span>
            </div>

            <div className="divide-y divide-[#1e293b] border border-[#1e293b] rounded-md bg-[#0e121a] overflow-hidden">
              {report.entries.map((entry) => {
                const def = RUNE_MAP[entry.runeId];
                const isSelected = entry.uid === selectedUid;
                return (
                  <button
                    key={entry.uid}
                    type="button"
                    onClick={() => onSelectRune(entry.uid)}
                    className={`w-full px-3 py-2.5 text-left transition-colors cursor-pointer space-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#22d3ee] ${
                      isSelected
                        ? 'bg-[#22d3ee]/10'
                        : 'hover:bg-[#161d2b]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-9 rounded bg-[#111620] border border-[#1e293b] flex items-center justify-center shrink-0">
                          {def && (
                            <span
                              style={{ transform: `rotate(${entry.rotation}deg)` }}
                              className="inline-flex transition-transform duration-150"
                            >
                              <RuneGlyph
                                rune={def}
                                strokeWidth={8}
                                className={`w-4 h-6 ${
                                  entry.isMerkstave
                                    ? 'text-[#f59e0b]'
                                    : 'text-[#f1f5f9]'
                                }`}
                              />
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-[#f1f5f9] truncate">
                              {entry.name}
                            </span>
                            <span className="font-mono text-[10px] tabular-nums text-slate-500">
                              {entry.aettCoords.label}
                            </span>
                          </div>
                          <p className="text-[11px] flex items-center gap-1.5 mt-0.5">
                            <span className={`font-medium ${POLARITY_COLOR[entry.polarity]}`}>
                              {POLARITY_LABEL[entry.polarity]}
                            </span>
                            <span className="text-slate-600" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono tabular-nums text-slate-400">
                              {entry.rotation}°
                            </span>
                            {entry.flippedY && (
                              <>
                                <span className="text-slate-600" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-[#f59e0b]/90">FlipY</span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-mono text-sm font-semibold tabular-nums text-[#f1f5f9]">
                          {entry.value}
                        </p>
                        <p className="font-mono text-[10px] tabular-nums text-slate-500">
                          {entry.sharePct.toFixed(1)}%
                        </p>
                      </div>
                    </div>

                    {/* Mini Alignment Comparison Bar */}
                    <div className="flex items-center gap-2">
                      <div className="flex-1 flex h-1 overflow-hidden rounded-full bg-[#111620]">
                        {entry.isSymmetrical ? (
                          <div className="w-full bg-slate-500/60" />
                        ) : (
                          <>
                            <div
                              style={{ width: `${entry.uprightAlignmentPct}%` }}
                              className="bg-[#22d3ee]"
                            />
                            <div
                              style={{ width: `${entry.merkstaveAlignmentPct}%` }}
                              className="bg-[#f59e0b]"
                            />
                          </>
                        )}
                      </div>
                      <span className="font-mono text-[10px] tabular-nums text-slate-500 shrink-0 w-[86px] text-right">
                        {entry.isSymmetrical
                          ? `axis ${entry.axialAlignmentPct}%`
                          : `U ${entry.uprightAlignmentPct}% / M ${entry.merkstaveAlignmentPct}%`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <SolfeggioPlayer report={report} />
      </>
      )}
    </section>
  );
}
