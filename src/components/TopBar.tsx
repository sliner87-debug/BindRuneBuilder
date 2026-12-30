import { ScanEye, Loader2 } from 'lucide-react';
import type { ForgeTab } from '../types/forge';

interface TopBarProps {
  activeTab: ForgeTab;
  onTabChange: (tab: ForgeTab) => void;
  onAnalyze: () => void;
  canAnalyze: boolean;
  isAnalyzing: boolean;
}

export function TopBar({
  activeTab,
  onTabChange,
  onAnalyze,
  canAnalyze,
  isAnalyzing,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 sm:h-16 bg-[#0b0e14]/95 backdrop-blur-sm border-b border-[#1e293b]">
      <div className="max-w-[1440px] h-full mx-auto px-2.5 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('forge')}
          className="font-display text-xs sm:text-lg font-bold tracking-[0.01em] text-[#f1f5f9] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee] rounded"
        >
          <span className="hidden sm:inline">Bind-Rune Forge</span>
          <span className="sm:hidden">Bind-Rune</span>
        </button>

        {/* Zone 2: Clean single-line text navigation tabs */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-2 sm:gap-7 h-full min-w-0"
        >
          <button
            type="button"
            onClick={() => onTabChange('forge')}
            className={`relative h-full flex items-center text-[11px] sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer px-0.5 sm:px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee] ${
              activeTab === 'forge'
                ? 'text-[#f1f5f9]'
                : 'text-slate-400 hover:text-[#f1f5f9]'
            }`}
          >
            Forge
            {activeTab === 'forge' && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#22d3ee]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onTabChange('matrix')}
            className={`relative h-full flex items-center text-[11px] sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer px-0.5 sm:px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee] ${
              activeTab === 'matrix'
                ? 'text-[#f1f5f9]'
                : 'text-slate-400 hover:text-[#f1f5f9]'
            }`}
          >
            <span className="hidden sm:inline">Ligature Matrix</span>
            <span className="sm:hidden">Matrix</span>
            {activeTab === 'matrix' && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#22d3ee]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onTabChange('meanings')}
            className={`relative h-full flex items-center text-[11px] sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer px-0.5 sm:px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee] ${
              activeTab === 'meanings'
                ? 'text-[#f1f5f9]'
                : 'text-slate-400 hover:text-[#f1f5f9]'
            }`}
          >
            <span className="hidden sm:inline">Rune Meanings</span>
            <span className="sm:hidden">Runes</span>
            {activeTab === 'meanings' && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#22d3ee]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onTabChange('assistant')}
            className={`relative h-full flex items-center text-[11px] sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer px-0.5 sm:px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee] ${
              activeTab === 'assistant'
                ? 'text-[#f1f5f9]'
                : 'text-slate-400 hover:text-[#f1f5f9]'
            }`}
          >
            <span className="hidden sm:inline">Wyrd Skald</span>
            <span className="sm:hidden">Wyrd</span>
            {activeTab === 'assistant' && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#22d3ee]"
              />
            )}
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onAnalyze}
            disabled={!canAnalyze || isAnalyzing}
            className="inline-flex items-center justify-center gap-1 sm:gap-2 min-h-[36px] sm:min-h-[38px] px-2 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-sm font-semibold rounded-md bg-[#22d3ee] text-[#0b0e14] hover:bg-cyan-300 disabled:bg-[#1e293b] disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0e14]"
          >
            {isAnalyzing ? (
              <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <ScanEye className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {isAnalyzing ? 'Analyzing…' : 'Analyze Bind-Rune'}
            </span>
            <span className="sm:hidden">{isAnalyzing ? 'Wait…' : 'Analyze'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
