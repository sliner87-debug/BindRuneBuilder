import { useState } from 'react';
import {
  AlignCenterHorizontal,
  CheckCircle2,
  FlipHorizontal2,
  Scale,
  AlertTriangle,
} from 'lucide-react';
import type { BilateralSymmetryReport } from '../lib/geometry';
import { CENTER_SPINE_X, type PlacedRune } from '../types/forge';
import { WindowControls } from './WindowControls';

interface SymmetryCheckerBarProps {
  symmetry: BilateralSymmetryReport;
  runes: PlacedRune[];
  selectedUid: string | null;
  onSelectRune: (uid: string) => void;
  onCenterRuneSpine: (uid: string) => void;
  onAlignAllSpine: () => void;
  onFlipRuneX: (uid: string) => void;
  onMinimize?: () => void;
  onClose?: () => void;
  expanded?: boolean;
}

export function SymmetryCheckerBar({
  symmetry,
  runes,
  selectedUid,
  onSelectRune,
  onCenterRuneSpine,
  onAlignAllSpine,
  onFlipRuneX,
  onMinimize,
  onClose,
  expanded = false,
}: SymmetryCheckerBarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const visibleCount = runes.filter((r) => !r.hidden).length;
  const isHarmony = symmetry.symmetryPct >= 88;
  const isModerate = symmetry.symmetryPct >= 65 && symmetry.symmetryPct < 88;
  const accentText = isHarmony
    ? 'text-[#22d3ee]'
    : isModerate
      ? 'text-[#f59e0b]'
      : 'text-rose-400';

  const hasOffSpineRunes = symmetry.perRuneScores.some(
    (s) => Math.abs(s.spineOffsetPx) > 0
  );

  return (
    <section
      aria-label="Bilateral symmetry checker"
      className={`${
        expanded || isExpanded ? 'max-w-[760px]' : 'max-w-[600px]'
      } mx-auto bg-[#111620] border border-[#1e293b] rounded-lg overflow-hidden`}
    >
      {/* Header */}
      <div className="px-3.5 py-2 border-b border-[#1e293b] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Scale className={`w-3.5 h-3.5 shrink-0 ${accentText}`} aria-hidden="true" />
          <h3 className="text-xs font-semibold text-[#f1f5f9] whitespace-nowrap">
            Symmetry Checker
          </h3>
          {visibleCount > 0 && (
            <span className={`font-mono text-[11px] tabular-nums truncate ${accentText}`}>
              {symmetry.symmetryPct}% · {symmetry.verdictLabel}
            </span>
          )}
        </div>

        <WindowControls
          windowLabel="Symmetry checker"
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

      {!isCollapsed && (
        <div className="p-3.5 space-y-3">
          {visibleCount === 0 ? (
            <p className="text-xs text-slate-400">
              Place at least one visible rune to inspect bilateral balance across the
              central axis (x = 0).
            </p>
          ) : (
            <>
              {/* Top Balance Metrics & Centering CTA */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  {isHarmony ? (
                    <CheckCircle2
                      className="w-4 h-4 text-[#22d3ee] shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 ${accentText}`}
                      aria-hidden="true"
                    />
                  )}
                  <span className="text-slate-200 font-medium">
                    {symmetry.verdictLabel}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    Drift{' '}
                    {symmetry.centroidOffsetPx === 0
                      ? '0px'
                      : `${symmetry.centroidOffsetPx > 0 ? '+' : ''}${
                          symmetry.centroidOffsetPx
                        }px ${symmetry.centroidOffsetPx > 0 ? 'R' : 'L'}`}
                  </span>
                </div>

                {hasOffSpineRunes && (
                  <button
                    type="button"
                    onClick={onAlignAllSpine}
                    className="min-h-[30px] px-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium rounded border border-[#1e293b] bg-[#0e121a] text-[#22d3ee] hover:border-[#22d3ee] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <AlignCenterHorizontal className="w-3 h-3" aria-hidden="true" />
                    <span>Center All on Axis</span>
                  </button>
                )}
              </div>

              {/* Left vs Right Weight Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                  <span>Left {symmetry.leftWeightPct}%</span>
                  <span className="text-slate-500">
                    {symmetry.imbalancedSegments.length} asymmetric span
                    {symmetry.imbalancedSegments.length === 1 ? '' : 's'}
                  </span>
                  <span>Right {symmetry.rightWeightPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#0b0e14] border border-[#1e293b] overflow-hidden flex relative">
                  <div
                    className={`h-full transition-all duration-150 ${
                      Math.abs(symmetry.leftWeightPct - symmetry.rightWeightPct) <= 12
                        ? 'bg-[#22d3ee]/75'
                        : 'bg-[#f59e0b]/80'
                    }`}
                    style={{ width: `${symmetry.leftWeightPct}%` }}
                  />
                  <div
                    className={`h-full transition-all duration-150 ${
                      Math.abs(symmetry.leftWeightPct - symmetry.rightWeightPct) <= 12
                        ? 'bg-[#22d3ee]/45'
                        : 'bg-rose-400/75'
                    }`}
                    style={{ width: `${symmetry.rightWeightPct}%` }}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute left-1/2 top-0 bottom-0 w-px bg-[#f1f5f9]/80"
                  />
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Amber/coral highlights mark unbalanced strokes; dashed cyan traces show
                  mirrored targets across the spine.
                </p>
              </div>

              {/* Per-rune bilateral balance list */}
              <div className="divide-y divide-[#1e293b] border border-[#1e293b] rounded-md bg-[#0e121a]">
                {symmetry.perRuneScores.map((item) => {
                  const placed = runes.find((r) => r.uid === item.uid);
                  const isSel = item.uid === selectedUid;
                  const offSpine = item.spineOffsetPx !== 0;
                  return (
                    <div
                      key={item.uid}
                      className={`px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
                        isSel ? 'bg-[#22d3ee]/8' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectRune(item.uid)}
                        className="flex items-center gap-2 min-w-0 text-left cursor-pointer hover:text-white"
                      >
                        <span className="font-medium text-[#f1f5f9] truncate">
                          {item.runeName}
                        </span>
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            item.status === 'balanced'
                              ? 'text-[#22d3ee]'
                              : item.status === 'drifted'
                                ? 'text-[#f59e0b]'
                                : 'text-rose-400'
                          }`}
                        >
                          {item.symmetryPct}%
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-slate-500">
                          {offSpine
                            ? `x ${item.spineOffsetPx > 0 ? '+' : ''}${
                                item.spineOffsetPx
                              }px`
                            : `x ${placed ? placed.x - CENTER_SPINE_X : 0}px (axis)`}
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {offSpine && (
                          <button
                            type="button"
                            onClick={() => onCenterRuneSpine(item.uid)}
                            className="min-h-[28px] px-2 text-[11px] font-medium rounded border border-[#1e293b] bg-[#111620] text-slate-300 hover:border-[#22d3ee] hover:text-[#22d3ee] transition-colors cursor-pointer"
                          >
                            Snap x=0
                          </button>
                        )}
                        {item.symmetryPct < 88 && (
                          <button
                            type="button"
                            onClick={() => onFlipRuneX(item.uid)}
                            title="Flip horizontally to test counter-balance"
                            className="min-h-[28px] px-2 inline-flex items-center gap-1 text-[11px] font-medium rounded border border-[#1e293b] bg-[#111620] text-slate-300 hover:border-[#22d3ee] hover:text-[#22d3ee] transition-colors cursor-pointer"
                          >
                            <FlipHorizontal2 className="w-3 h-3" aria-hidden="true" />
                            <span>Flip</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
