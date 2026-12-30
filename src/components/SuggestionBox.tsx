import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Loader2,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { RUNE_MAP } from '../data/elderFuthark';
import { computeReductionChain, type GematriaReport } from '../lib/gematria';
import { toGeometryPayload, type GeometryReport } from '../lib/geometry';
import { generateRuneSuggestions, type RuneSuggestion } from '../lib/suggestions';
import type { RuneSuggestionResponse } from '../shared/providers';
import { isRuneMerkstave, type PlacedRune } from '../types/forge';
import { RuneGlyph } from './RuneGlyph';
import { WindowControls } from './WindowControls';

interface SuggestionBoxProps {
  runes: PlacedRune[];
  geometry: GeometryReport;
  gematria: GematriaReport;
  intention: string;
  onIntentionChange: (val: string) => void;
  onApplySuggestion: (suggestion: RuneSuggestion) => void;
  isAiConfigured: boolean;
  onMinimize?: () => void;
}

export function SuggestionBox({
  runes,
  geometry,
  gematria,
  intention,
  onIntentionChange,
  onApplySuggestion,
  isAiConfigured,
  onMinimize,
}: SuggestionBoxProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const localSuggestions = useMemo(
    () =>
      generateRuneSuggestions({
        runes,
        geometry,
        gematria,
        intention,
      }),
    [runes, geometry, gematria, intention]
  );

  const [activeIdx, setActiveIdx] = useState(0);
  const [aiSuggestion, setAiSuggestion] = useState<RuneSuggestion | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const allSuggestions = useMemo(() => {
    return aiSuggestion ? [aiSuggestion, ...localSuggestions] : localSuggestions;
  }, [aiSuggestion, localSuggestions]);

  useEffect(() => {
    setActiveIdx(0);
  }, [localSuggestions.length]);

  // Clear stale AI suggestion when the underlying rune count/IDs change
  const compositionKey = runes.map((r) => `${r.uid}:${r.runeId}:${r.hidden ? 1 : 0}`).join('|');
  useEffect(() => {
    setAiSuggestion(null);
    setAiError(null);
  }, [compositionKey]);

  const safeIdx = allSuggestions.length > 0 ? activeIdx % allSuggestions.length : 0;
  const current = allSuggestions[safeIdx] ?? null;

  const handleRequestAiSuggestion = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const visible = runes.filter((r) => !r.hidden);
      const payloadRunes = visible.map((placed) => {
        const def = RUNE_MAP[placed.runeId];
        return {
          uid: placed.uid,
          id: placed.runeId,
          name: def?.name ?? placed.runeId,
          aett: def?.aett ?? "Freyr's",
          x: placed.x,
          y: placed.y,
          scale: placed.scale,
          rotation: placed.rotation,
          flippedX: placed.flippedX,
          flippedY: placed.flippedY,
          isMerkstave: def
            ? isRuneMerkstave(placed.rotation, def.isRotationallySymmetrical)
            : false,
        };
      });

      const res = await fetch('/api/suggest-rune', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          runes: payloadRunes,
          intention: intention.trim(),
          geometry: visible.length > 0 ? toGeometryPayload(geometry) : null,
        }),
      });

      const json = (await res.json()) as RuneSuggestionResponse & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || `Request failed (${res.status})`);
      }

      const def = RUNE_MAP[json.runeId] ?? RUNE_MAP.algiz;
      const nextSum =
        json.kind === 'add' ? gematria.rawSum + def.order : gematria.rawSum;
      const nextRed = computeReductionChain(nextSum);

      const converted: RuneSuggestion = {
        id: `ai-${json.kind}-${def.id}-${Date.now()}`,
        kind: json.kind,
        title: json.title,
        runeIds: [def.id],
        placementSummary:
          json.kind === 'add'
            ? `${def.name} (#${def.order}) · x=${json.placement.x}, y=${json.placement.y} · AI`
            : `Adjust ${def.name} -> x=${json.placement.x}, y=${json.placement.y} · AI`,
        why: json.why,
        alteredMeaning: json.alteredMeaning,
        gematriaShift:
          json.kind === 'add'
            ? `Sum ${gematria.rawSum} -> Sum ${nextSum} (Root ${nextRed.displayRoot})`
            : `Preserves Sum ${gematria.rawSum} (Root ${gematria.reduction.displayRoot})`,
        applyLabel: json.kind === 'add' ? `Add ${def.name}` : `Apply ${def.name}`,
        apply: (curr, makeUid) => {
          if (json.kind === 'add') {
            return [
              ...curr,
              {
                uid: makeUid(),
                runeId: def.id,
                x: json.placement.x,
                y: json.placement.y,
                scale: json.placement.scale,
                rotation: json.placement.rotation,
                flippedX: false,
                flippedY: false,
              },
            ];
          }
          const target = json.targetUid ?? curr[0]?.uid;
          return curr.map((r) =>
            r.uid === target
              ? {
                  ...r,
                  x: json.placement.x,
                  y: json.placement.y,
                  scale: json.placement.scale,
                  rotation: json.placement.rotation,
                }
              : r
          );
        },
      };

      setAiSuggestion(converted);
      setActiveIdx(0);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Unable to fetch AI rune suggestion.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const renderedList = isExpanded
    ? allSuggestions
    : current
      ? [current]
      : [];

  return (
    <section
      aria-label="Rune and integration suggestion box"
      className={`${
        isExpanded ? 'max-w-none' : 'max-w-[600px]'
      } w-full mx-auto bg-[#111620] border border-[#1e293b] rounded-lg overflow-hidden transition-all`}
    >
      {/* Header */}
      <div className="px-3.5 sm:px-4 py-3 border-b border-[#1e293b] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 text-[#22d3ee] shrink-0" aria-hidden="true" />
          <h2 className="text-xs font-semibold text-[#f1f5f9] tracking-[0.01em] whitespace-nowrap">
            Suggestion Box
          </h2>
          {!isExpanded && allSuggestions.length > 1 && (
            <span className="font-mono text-[11px] tabular-nums text-slate-500">
              {safeIdx + 1} / {allSuggestions.length}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!isCollapsed && !isExpanded && allSuggestions.length > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setActiveIdx(
                    (i) => (i - 1 + allSuggestions.length) % allSuggestions.length
                  )
                }
                aria-label="Previous suggestion"
                className="min-w-[34px] min-h-[34px] sm:min-w-[30px] sm:min-h-[30px] inline-flex items-center justify-center rounded bg-[#0e121a] border border-[#1e293b] text-slate-300 hover:border-[#22d3ee] hover:text-white transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setActiveIdx((i) => (i + 1) % allSuggestions.length)}
                aria-label="Next suggestion"
                className="min-w-[34px] min-h-[34px] sm:min-w-[30px] sm:min-h-[30px] inline-flex items-center justify-center rounded bg-[#0e121a] border border-[#1e293b] text-slate-300 hover:border-[#22d3ee] hover:text-white transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {!isCollapsed && isAiConfigured && (
            <button
              type="button"
              disabled={aiLoading}
              onClick={handleRequestAiSuggestion}
              title="Generate a custom Gemini suggestion tailored to your placed runes and intention"
              className="min-h-[34px] sm:min-h-[30px] px-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium rounded bg-[#0e121a] border border-[#1e293b] text-[#22d3ee] hover:border-[#22d3ee] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              {aiLoading ? (
                <Loader2 className="w-3 h-3 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-3 h-3 shrink-0" aria-hidden="true" />
              )}
              <span>{aiLoading ? 'Asking…' : 'AI Suggest'}</span>
            </button>
          )}

          <WindowControls
            windowLabel="Suggestion Box"
            isCollapsed={isCollapsed}
            onToggleCollapse={() => setIsCollapsed((v) => !v)}
            isExpanded={isExpanded}
            onToggleExpand={() => {
              setIsCollapsed(false);
              setIsExpanded((v) => !v);
            }}
            onMinimize={onMinimize}
          />
        </div>
      </div>

      {!isCollapsed && (
        <>
          {/* Inline Intention Input for Tailored Suggestions */}
          <div className="px-3.5 sm:px-4 py-2.5 border-b border-[#1e293b]/80 bg-[#0e121a]/60">
            <label htmlFor="suggestion-intention-input" className="sr-only">
              Bind-rune intention for tailored suggestions
            </label>
            <input
              id="suggestion-intention-input"
              type="text"
              maxLength={200}
              value={intention}
              onChange={(e) => onIntentionChange(e.target.value)}
              placeholder="Intention (e.g., protection at work, calm clarity, creative focus)…"
              className="w-full min-h-[36px] px-3 py-1 text-xs bg-[#0b0e14] border border-[#1e293b] rounded text-[#f1f5f9] placeholder:text-slate-500 focus:outline-none focus:border-[#22d3ee] transition-colors"
            />
          </div>

          {aiError && (
            <div className="px-4 py-2 border-b border-[#1e293b] bg-rose-950/25 text-[11px] text-rose-200">
              {aiError}
            </div>
          )}

          {/* Active Suggestion(s) */}
          {renderedList.length > 0 ? (
            <div className="divide-y divide-[#1e293b]">
              {renderedList.map((item) => (
                <div key={item.id} className="p-3.5 sm:p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {/* Mini Glyph(s) Preview */}
                      <div className="h-12 min-w-[46px] px-2 rounded-md bg-[#0e121a] border border-[#1e293b] flex items-center justify-center gap-1 shrink-0">
                        {item.runeIds.slice(0, 2).map((id, i) => {
                          const def = RUNE_MAP[id];
                          if (!def) return null;
                          return (
                            <RuneGlyph
                              key={`${id}-${i}`}
                              rune={def}
                              strokeWidth={7}
                              className={`w-5 h-8 ${
                                item.kind === 'integrate'
                                  ? 'text-[#f59e0b]'
                                  : 'text-[#22d3ee]'
                              }`}
                            />
                          );
                        })}
                      </div>

                      <div className="min-w-0">
                        <p
                          className={`text-[11px] font-semibold ${
                            item.kind === 'integrate' ? 'text-[#f59e0b]' : 'text-[#22d3ee]'
                          }`}
                        >
                          {item.kind === 'integrate' ? 'Rune Integration' : 'Add Rune'}
                          <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
                          <span className="font-mono font-normal text-slate-400">
                            {item.placementSummary}
                          </span>
                        </p>
                        <h3 className="text-sm font-semibold text-[#f1f5f9] mt-0.5 leading-snug">
                          {item.title}
                        </h3>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onApplySuggestion(item)}
                      className="min-h-[38px] px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold rounded-md bg-[#22d3ee] text-[#0b0e14] hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{item.applyLabel}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#1e293b]/80 text-xs leading-relaxed">
                    <div>
                      <p className="font-medium text-slate-400">Why Suggest It</p>
                      <p className="text-slate-200 mt-0.5">{item.why}</p>
                    </div>
                    <div>
                      <p className="font-medium text-slate-400">Potential Altered Meaning</p>
                      <p className="text-slate-200 mt-0.5">{item.alteredMeaning}</p>
                    </div>
                  </div>

                  <p className="font-mono text-[11px] tabular-nums text-slate-400 pt-1">
                    Gematria shift:{' '}
                    <span className="text-slate-200">{item.gematriaShift}</span>
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 text-xs text-slate-400">
              Place or adjust runes on the canvas to receive structural and symbolic integration suggestions.
            </div>
          )}
        </>
      )}
    </section>
  );
}
