import { useState } from 'react';
import {
  AlertTriangle,
  BookText,
  Check,
  CheckCircle2,
  Eye,
  Info,
  Loader2,
  RefreshCw,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  PROVIDER_CATALOG,
  type BindRuneAnalysis,
  type ModelOption,
  type ProviderId,
  type ProviderStatusMap,
  type SuggestedRefinement,
} from '../shared/providers';
import type { GeometryReport } from '../lib/geometry';
import type { GematriaReport } from '../lib/gematria';
import { WindowControls } from './WindowControls';

interface AnalysisDrawerProps {
  isOpen: boolean;
  isMinimized?: boolean;
  onMinimize?: () => void;
  onClose: () => void;
  provider: ProviderId;
  model: string;
  modelsByProvider: Record<ProviderId, ModelOption[]>;
  loadingModelsFor: ProviderId | null;
  providerStatus: ProviderStatusMap | null;
  intention: string;
  onIntentionChange: (val: string) => void;
  onProviderChange: (provider: ProviderId) => void;
  onModelChange: (model: string) => void;
  onRunAnalysis: () => void;
  canAnalyze: boolean;
  isLoading: boolean;
  isStale: boolean;
  error: string | null;
  result: BindRuneAnalysis | null;
  geometry: GeometryReport;
  gematria: GematriaReport;
  previewDataUrl: string | null;
  activePreviewRefinements: SuggestedRefinement[] | null;
  onPreviewRefinements: (items: SuggestedRefinement[] | null) => void;
  onApplyRefinements: (items: SuggestedRefinement[]) => void;
  highlightedPhantomRune: string | null;
  onTogglePhantomHighlight: (name: string) => void;
  onExportGrimoirePdf: () => void;
  onSpeakReading: () => void;
}

export function AnalysisDrawer({
  isOpen,
  isMinimized = false,
  onMinimize,
  onClose,
  provider,
  model,
  modelsByProvider,
  loadingModelsFor,
  providerStatus,
  intention,
  onIntentionChange,
  onProviderChange,
  onModelChange,
  onRunAnalysis,
  canAnalyze,
  isLoading,
  isStale,
  error,
  result,
  geometry,
  gematria,
  previewDataUrl,
  activePreviewRefinements,
  onPreviewRefinements,
  onApplyRefinements,
  highlightedPhantomRune,
  onTogglePhantomHighlight,
  onExportGrimoirePdf,
  onSpeakReading,
}: AnalysisDrawerProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  if (!isOpen) return null;

  const activeProviderDef =
    PROVIDER_CATALOG.find((p) => p.id === provider) ?? PROVIDER_CATALOG[0];
  const modelOptions = modelsByProvider[provider] ?? activeProviderDef.models;
  const isProviderConfigured = providerStatus ? providerStatus[provider] : true;
  const isLoadingModels = loadingModelsFor === provider;

  const refinements = result?.suggestedRefinements ?? [];
  const isPreviewingAll =
    refinements.length > 0 &&
    activePreviewRefinements !== null &&
    activePreviewRefinements.length === refinements.length;

  return (
    <div
      className={isMinimized ? 'hidden' : 'fixed inset-0 z-50 flex justify-end'}
      role="dialog"
      aria-modal="true"
      aria-label="Bind-rune AI analysis"
    >
      <button
        type="button"
        aria-label="Close analysis drawer"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px] cursor-pointer"
      />

      <div
        className={`relative w-full ${
          isExpanded ? 'max-w-none' : 'max-w-xl'
        } ${
          isCollapsed ? 'h-auto self-start rounded-bl-lg border-b' : 'h-full'
        } bg-[#0b0e14] border-l border-[#1e293b] flex flex-col shadow-2xl transition-[max-width] duration-150 min-w-0`}
      >
        {/* Header */}
        <div className="px-3.5 sm:px-5 py-3.5 sm:py-4 border-b border-[#1e293b] flex items-center justify-between gap-2.5 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-semibold text-[#f1f5f9] truncate">
              Bind-Rune Analysis
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {isCollapsed
                ? result
                  ? `${result.architecture} · ${result.phantomRunes.length} phantom`
                  : 'Intention-aware geometry & multimodal review'
                : 'Intention-aware geometry & multimodal review'}
            </p>
          </div>
          <WindowControls
            windowLabel="Analysis drawer"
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

        {/* Provider, Model & Intention controls */}
        {!isCollapsed && (
        <>
        <div className="px-3.5 sm:px-5 py-3.5 sm:py-4 border-b border-[#1e293b] bg-[#111620] space-y-3 shrink-0">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-md bg-[#0b0e14] border border-[#1e293b]">
            {PROVIDER_CATALOG.map((p) => {
              const active = p.id === provider;
              const configured = providerStatus ? providerStatus[p.id] : true;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onProviderChange(p.id)}
                  className={`min-h-[42px] px-2 py-1 text-xs font-medium rounded transition-colors cursor-pointer flex flex-col items-center justify-center leading-tight ${
                    active
                      ? 'bg-[#1e293b] text-[#f1f5f9]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>{p.label}</span>
                  {!configured && (
                    <span className="text-[10px] font-medium text-[#f59e0b] mt-0.5">
                      Key unset
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="flex-1 min-w-0 relative">
              <label htmlFor="analysis-model-select" className="sr-only">
                Select AI model
              </label>
              <select
                id="analysis-model-select"
                value={model}
                onChange={(e) => onModelChange(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-xs font-medium rounded-md bg-[#0b0e14] border border-[#1e293b] text-[#f1f5f9] focus:outline-none focus:border-[#22d3ee] transition-colors cursor-pointer"
              >
                {modelOptions.map((opt) => (
                  <option key={opt.id} value={opt.id} className="bg-[#0b0e14]">
                    {opt.label} — {opt.note}
                  </option>
                ))}
              </select>
              {isLoadingModels && (
                <span className="block mt-1 text-[11px] text-slate-400">
                  Refreshing live vision models…
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onRunAnalysis}
              disabled={!canAnalyze || isLoading}
              className="min-h-[42px] px-4 inline-flex items-center justify-center gap-2 text-xs font-semibold rounded-md bg-[#22d3ee] text-[#0b0e14] hover:bg-cyan-300 disabled:bg-[#1e293b] disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{isLoading ? 'Analyzing…' : result ? 'Re-analyze' : 'Run Analysis'}</span>
            </button>
          </div>

          {/* Intention / Brief input */}
          <div className="space-y-1">
            <label
              htmlFor="bindrune-intention-input"
              className="block text-[11px] font-medium text-slate-400"
            >
              Intention / Brief (included in every analysis)
            </label>
            <input
              id="bindrune-intention-input"
              type="text"
              maxLength={240}
              value={intention}
              onChange={(e) => onIntentionChange(e.target.value)}
              placeholder="e.g., Clear focus & grounded protection for a studio mark"
              className="w-full min-h-[40px] px-3 py-1.5 text-xs bg-[#0b0e14] border border-[#1e293b] rounded-md text-[#f1f5f9] placeholder:text-slate-500 focus:outline-none focus:border-[#22d3ee] transition-colors"
            />
          </div>

          {!isProviderConfigured && (
            <div
              role="status"
              className="flex items-start gap-2 text-xs text-amber-200 bg-[#f59e0b]/10 border border-[#f59e0b]/35 rounded-md px-3 py-2"
            >
              <Info className="w-4 h-4 text-[#f59e0b] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                <span className="font-mono text-[#f59e0b]">
                  {activeProviderDef.envHint}
                </span>{' '}
                is not configured on the server. Add it in{' '}
                <strong className="font-semibold text-amber-100">
                  Settings &gt; Secrets
                </strong>{' '}
                or switch to Gemini.
              </p>
            </div>
          )}
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto thin-scroll p-3.5 sm:p-5 space-y-6">
          {/* Stale report warning */}
          {!isLoading && result && isStale && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-[#f59e0b]/10 border border-[#f59e0b]/45 text-xs text-amber-100"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle
                  className="w-4 h-4 text-[#f59e0b] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="leading-relaxed">
                  Canvas or intention changed since this analysis. Re-analyze to refresh
                  refinements.
                </p>
              </div>
              <button
                type="button"
                disabled={!canAnalyze}
                onClick={onRunAnalysis}
                className="min-h-[34px] px-3 text-xs font-semibold rounded-md bg-[#f59e0b] text-[#0b0e14] hover:bg-amber-400 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Update
              </button>
            </div>
          )}

          {/* Clean snapshot + live client geometry metrics */}
          <div className="flex items-center gap-4 pb-5 border-b border-[#1e293b]">
            {previewDataUrl ? (
              <img
                src={previewDataUrl}
                alt="Clean bind-rune snapshot sent for analysis"
                className="w-20 h-20 rounded-md bg-[#0e121a] border border-[#1e293b] object-contain shrink-0"
              />
            ) : (
              <div className="w-20 h-20 rounded-md bg-[#0e121a] border border-[#1e293b] flex items-center justify-center text-[11px] font-mono text-slate-500 shrink-0">
                SVG
              </div>
            )}
            <div className="min-w-0 text-xs space-y-1.5">
              <p className="font-medium text-slate-200">Grounded Geometry Telemetry</p>
              <p className="font-mono tabular-nums text-[11px] text-[#22d3ee]">
                {geometry.intersections.length} crossings · {geometry.sharedStaves.length} shared
                staves · {geometry.closedRegionCount} closed loops
              </p>
              {gematria.activeCount > 0 && (
                <p className="font-mono tabular-nums text-[11px] text-slate-300">
                  Gematria Σ {gematria.rawSum} → {gematria.reduction.displayRoot} · U:M{' '}
                  {gematria.comparison.countRatio.label} (
                  {gematria.comparison.weightedMerkstavePct > 0 ? (
                    <span className="text-[#f59e0b]">
                      {gematria.comparison.weightedUprightPct}%/{gematria.comparison.weightedMerkstavePct}%
                    </span>
                  ) : (
                    `${gematria.comparison.weightedUprightPct}% upr`
                  )}
                  )
                </p>
              )}
              <p className="text-slate-400 leading-relaxed">
                Computed directly from transformed vector segments and passed to the
                model alongside your PNG snapshot.
              </p>
            </div>
          </div>

          {/* Loading state */}
          {isLoading && (
            <div className="space-y-4" aria-live="polite">
              <div className="flex items-center gap-2.5 text-sm text-[#22d3ee]">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                <span>Inspecting intersections, intention, and negative space…</span>
              </div>
              <div className="space-y-3 animate-pulse">
                <div className="h-4 bg-[#161d2b] rounded w-3/4" />
                <div className="h-4 bg-[#161d2b] rounded w-full" />
                <div className="h-24 bg-[#111620] border border-[#1e293b] rounded-md" />
                <div className="h-20 bg-[#111620] border border-[#1e293b] rounded-md" />
                <div className="h-28 bg-[#111620] border border-[#1e293b] rounded-md" />
              </div>
            </div>
          )}

          {/* Error state */}
          {!isLoading && error && (
            <div
              role="alert"
              className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/40 space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="w-4 h-4 text-rose-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="text-sm">
                  <p className="font-semibold text-rose-200">Analysis failed</p>
                  <p className="text-xs text-rose-100/85 mt-1 leading-relaxed">
                    {error}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onRunAnalysis}
                disabled={!canAnalyze}
                className="min-h-[38px] px-3 text-xs font-medium rounded-md bg-rose-500/15 border border-rose-400/50 text-rose-100 hover:bg-rose-500/25 transition-colors cursor-pointer"
              >
                Retry Analysis
              </button>
            </div>
          )}

          {/* Empty state */}
          {!isLoading && !error && !result && (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-300">
                Ready for geometry &amp; intention review
              </p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                Add an optional Intention brief above, choose a model, and click Run
                Analysis for symbolic review and one-click refinement suggestions.
              </p>
            </div>
          )}

          {/* Structured analysis report */}
          {!isLoading && result && (
            <div className="space-y-6">
              <section className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    Architecture:{' '}
                    <strong className="font-semibold text-[#22d3ee]">
                      {result.architecture}
                    </strong>
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] text-slate-500">
                      {result.model}
                    </span>
                    <button
                      type="button"
                      onClick={onSpeakReading}
                      className="min-h-[30px] px-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium rounded border border-[#1e293b] bg-[#111620] text-[#f1f5f9] hover:border-[#22d3ee] transition-colors cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                      <span>Wyrd Voice</span>
                    </button>
                    <button
                      type="button"
                      onClick={onExportGrimoirePdf}
                      className="min-h-[30px] px-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium rounded border border-[#1e293b] bg-[#111620] text-[#f1f5f9] hover:border-[#22d3ee] transition-colors cursor-pointer"
                    >
                      <BookText className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                      <span>Export Grimoire PDF</span>
                    </button>
                  </div>
                </div>
                <p className="text-sm text-[#f1f5f9] leading-relaxed">
                  {result.summary}
                </p>
              </section>

              {/* Intention Alignment */}
              {result.intentionAlignment && (
                <section className="pt-5 border-t border-[#1e293b] space-y-2">
                  <h3 className="text-xs font-semibold text-slate-300 tracking-wide">
                    Intention Alignment
                  </h3>
                  <p className="text-xs text-slate-200 leading-relaxed p-3.5 rounded-lg bg-[#111620] border border-[#1e293b]">
                    {result.intentionAlignment}
                  </p>
                </section>
              )}

              {/* One-Click Suggested Refinements */}
              {refinements.length > 0 && (
                <section className="pt-5 border-t border-[#1e293b] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-300 tracking-wide inline-flex items-center gap-1.5">
                      <Wand2 className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                      <span>Suggested Refinements</span>
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewRefinements(isPreviewingAll ? null : refinements)
                        }
                        className={`min-h-[32px] px-2.5 inline-flex items-center gap-1 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                          isPreviewingAll
                            ? 'bg-[#22d3ee]/15 border-[#22d3ee] text-[#22d3ee]'
                            : 'bg-[#111620] border-[#1e293b] text-slate-300 hover:border-[#22d3ee]'
                        }`}
                      >
                        <Eye className="w-3 h-3" aria-hidden="true" />
                        <span>{isPreviewingAll ? 'Hide Preview' : 'Preview All'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onApplyRefinements(refinements)}
                        className="min-h-[32px] px-2.5 inline-flex items-center gap-1 text-[11px] font-semibold rounded bg-[#22d3ee] text-[#0b0e14] hover:bg-cyan-300 transition-colors cursor-pointer"
                      >
                        <Check className="w-3 h-3" aria-hidden="true" />
                        <span>Apply All</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {refinements.map((item, idx) => {
                      const isPreviewingThis =
                        activePreviewRefinements?.some(
                          (p) => p.targetUid === item.targetUid && p.actionLabel === item.actionLabel
                        ) ?? false;
                      return (
                        <div
                          key={`${item.targetUid}-${idx}`}
                          onMouseEnter={() => onPreviewRefinements([item])}
                          onMouseLeave={() => {
                            if (!isPreviewingAll) onPreviewRefinements(null);
                          }}
                          className={`p-3.5 rounded-lg border transition-colors space-y-2 ${
                            isPreviewingThis
                              ? 'bg-[#22d3ee]/8 border-[#22d3ee]/60'
                              : 'bg-[#111620] border-[#1e293b]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#f1f5f9]">
                                {item.actionLabel}
                              </p>
                              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                                {item.rationale}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onApplyRefinements([item])}
                              className="min-h-[32px] px-2.5 text-[11px] font-medium rounded bg-[#0e121a] border border-[#1e293b] text-[#22d3ee] hover:border-[#22d3ee] transition-colors cursor-pointer shrink-0"
                            >
                              Apply
                            </button>
                          </div>
                          <p className="font-mono text-[11px] tabular-nums text-slate-500">
                            {Object.entries(item.patch)
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(' · ')}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Constituent Breakdown */}
              <section className="pt-5 border-t border-[#1e293b] space-y-3">
                <h3 className="text-xs font-semibold text-slate-300 tracking-wide">
                  Constituent Breakdown
                </h3>
                <div className="divide-y divide-[#1e293b] border border-[#1e293b] rounded-lg bg-[#111620]">
                  {result.constituentBreakdown.map((item, idx) => (
                    <div key={`${item.name}-${idx}`} className="p-3.5 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-sm font-semibold text-[#f1f5f9]">
                          {item.name}
                        </span>
                        <span aria-hidden="true" className="text-slate-600">
                          ·
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            /merkstave|inverted/i.test(item.orientation)
                              ? 'text-[#f59e0b]'
                              : 'text-slate-400'
                          }`}
                        >
                          {item.orientation}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {item.role}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Phantom Runes */}
              <section className="pt-5 border-t border-[#1e293b] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-300 tracking-wide">
                    Phantom Runes Detected
                  </h3>
                  <span className="font-mono text-[11px] tabular-nums text-slate-500">
                    {result.phantomRunes.length}
                  </span>
                </div>

                {result.phantomRunes.length === 0 ? (
                  <div className="flex items-center gap-2 text-xs text-slate-300 p-3.5 rounded-lg bg-[#111620] border border-[#1e293b]">
                    <CheckCircle2
                      className="w-4 h-4 text-[#22d3ee] shrink-0"
                      aria-hidden="true"
                    />
                    <span>No unintended emergent runes detected in the geometry.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {result.phantomRunes.map((phantom, idx) => {
                      const isHighlighted = highlightedPhantomRune === phantom.name;
                      return (
                        <div
                          key={`${phantom.name}-${idx}`}
                          className={`flex items-start justify-between gap-2.5 p-3.5 rounded-lg border transition-colors ${
                            isHighlighted
                              ? 'bg-[#f59e0b]/15 border-[#f59e0b]'
                              : 'bg-[#f59e0b]/8 border-[#f59e0b]/35'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <AlertTriangle
                              className="w-4 h-4 text-[#f59e0b] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <div className="space-y-0.5 text-xs leading-relaxed">
                              <p className="font-semibold text-[#f59e0b]">
                                {phantom.name}
                              </p>
                              <p className="text-amber-100/85">{phantom.note}</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-pressed={isHighlighted}
                            onClick={() => onTogglePhantomHighlight(phantom.name)}
                            className={`min-h-[30px] px-2.5 inline-flex items-center gap-1 text-[11px] font-medium rounded border transition-colors cursor-pointer shrink-0 ${
                              isHighlighted
                                ? 'bg-[#f59e0b] border-[#f59e0b] text-[#0b0e14] font-semibold'
                                : 'bg-[#0e121a] border-[#f59e0b]/40 text-[#f59e0b] hover:border-[#f59e0b]'
                            }`}
                          >
                            <Eye className="w-3 h-3" aria-hidden="true" />
                            <span>{isHighlighted ? 'Highlighted' : 'Highlight'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 3 Distinct Interpretations */}
              <section className="pt-5 border-t border-[#1e293b] space-y-3">
                <h3 className="text-xs font-semibold text-slate-300 tracking-wide">
                  Interpretations
                </h3>
                <div className="space-y-2.5">
                  {result.interpretations.map((interp, idx) => (
                    <article
                      key={`${interp.title}-${idx}`}
                      className="p-3.5 rounded-lg bg-[#111620] border border-[#1e293b] space-y-1"
                    >
                      <h4 className="text-sm font-semibold text-[#f1f5f9]">
                        <span className="font-mono text-xs text-slate-500 mr-2 tabular-nums">
                          0{idx + 1}.
                        </span>
                        {interp.title}
                      </h4>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {interp.description}
                      </p>
                    </article>
                  ))}
                </div>
              </section>

              {/* Geometric Refinement Notes */}
              {result.geometricNotes.length > 0 && (
                <section className="pt-5 border-t border-[#1e293b] space-y-2.5">
                  <h3 className="text-xs font-semibold text-slate-300 tracking-wide">
                    Geometric Refinement Notes
                  </h3>
                  <ul className="space-y-2">
                    {result.geometricNotes.map((note, idx) => (
                      <li
                        key={idx}
                        className="text-xs text-slate-300 leading-relaxed flex items-start gap-2.5"
                      >
                        <span
                          aria-hidden="true"
                          className="font-mono text-[#22d3ee] mt-[1px]"
                        >
                          —
                        </span>
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>
        </>
        )}
      </div>
    </div>
  );
}
