import { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import {
  AETT_ORDER,
  ELDER_FUTHARK,
  type AettName,
  type RuneDefinition,
} from '../data/elderFuthark';
import { MAX_RUNES } from '../types/forge';
import { getAettCoords } from '../lib/gematria';
import { RuneGlyph } from './RuneGlyph';

interface RuneMeaningsViewProps {
  runeCount: number;
  onAddToForge: (rune: RuneDefinition) => void;
}

type FilterValue = 'All' | AettName;

const FILTERS: FilterValue[] = ['All', ...AETT_ORDER];

export function RuneMeaningsView({
  runeCount,
  onAddToForge,
}: RuneMeaningsViewProps) {
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterValue>('All');

  const isFull = runeCount >= MAX_RUNES;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ELDER_FUTHARK.filter((rune) => {
      if (activeFilter !== 'All' && rune.aett !== activeFilter) return false;
      if (!q) return true;
      return (
        rune.name.toLowerCase().includes(q) ||
        rune.protoName.toLowerCase().includes(q) ||
        rune.pronounceSimple.toLowerCase().includes(q) ||
        rune.ipa.toLowerCase().includes(q) ||
        rune.vocalCue.toLowerCase().includes(q) ||
        rune.phonetic.toLowerCase().includes(q) ||
        rune.aett.toLowerCase().includes(q) ||
        rune.keywords.toLowerCase().includes(q) ||
        rune.uprightMeaning.toLowerCase().includes(q) ||
        rune.merkstaveMeaning.toLowerCase().includes(q)
      );
    });
  }, [search, activeFilter]);

  return (
    <main className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-8 space-y-6 min-w-0">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#1e293b]">
        <div className="space-y-1 min-w-0">
          <h1 className="font-display text-xl sm:text-3xl font-semibold text-[#f1f5f9] tracking-[0.005em] text-balance">
            Elder Futhark Compendium
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            All 24 runes across three Ættir, unified on the 100×160 stave grid with Proto-Germanic vocal guides.{' '}
            <span className="font-mono tabular-nums text-slate-300">
              {runeCount} / {MAX_RUNES}
            </span>{' '}
            forge slots used.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 min-w-0">
          {/* Search input */}
          <div className="relative min-w-0 sm:min-w-[220px]">
            <Search
              className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, sound, IPA, meaning…"
              aria-label="Search Elder Futhark runes"
              className="w-full min-h-[42px] pl-9 pr-8 py-2 text-sm bg-[#111620] border border-[#1e293b] rounded-md text-[#f1f5f9] placeholder:text-slate-500 focus:outline-none focus:border-[#22d3ee] transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#f1f5f9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Ætt filter controls */}
          <div
            role="group"
            aria-label="Filter by Ætt"
            className="flex items-center gap-1 p-1 rounded-md bg-[#111620] border border-[#1e293b] overflow-x-auto"
          >
            {FILTERS.map((filter) => {
              const active = activeFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setActiveFilter(filter)}
                  className={`min-h-[34px] px-3 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#22d3ee] text-[#0b0e14] font-semibold'
                      : 'text-slate-300 hover:text-[#f1f5f9] hover:bg-[#1a2232]'
                  }`}
                >
                  {filter === 'All' ? 'All' : `${filter}`}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Results grid */}
      {filtered.length === 0 ? (
        <div className="py-16 text-center space-y-2 border border-[#1e293b] rounded-lg bg-[#111620]">
          <p className="text-sm font-medium text-slate-300">No runes match your search</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setActiveFilter('All');
            }}
            className="mt-2 min-h-[38px] px-4 text-xs font-medium rounded-md border border-[#1e293b] text-[#22d3ee] hover:border-[#22d3ee] transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((rune) => (
            <article
              key={rune.id}
              className="flex flex-col p-5 rounded-lg bg-[#111620] border border-[#1e293b] hover:border-[#2d3c54] transition-colors"
            >
              {/* Top row: glyph + name & unboxed inline metadata */}
              <div className="flex items-start gap-4">
                <div className="w-16 h-20 rounded-md bg-[#0e121a] border border-[#1e293b] flex items-center justify-center shrink-0">
                  <RuneGlyph
                    rune={rune}
                    strokeWidth={6}
                    className="w-9 h-14 text-[#f1f5f9]"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <h2 className="font-display text-lg font-semibold text-[#f1f5f9] leading-tight">
                    {rune.name}
                  </h2>
                  <p className="text-xs text-slate-400">
                    <span className="font-mono text-slate-200">“{rune.phonetic}”</span>
                    <span aria-hidden="true" className="mx-1.5 text-slate-600">
                      ·
                    </span>
                    <span>{rune.aett} Ætt</span>
                    <span aria-hidden="true" className="mx-1.5 text-slate-600">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      #{String(rune.order).padStart(2, '0')} · {getAettCoords(rune.order).label}
                    </span>
                  </p>
                  <p className="text-xs text-[#22d3ee]/90 leading-snug pt-0.5">
                    {rune.isRotationallySymmetrical
                      ? 'Rotationally symmetrical'
                      : 'Distinct Merkstave inversion'}
                  </p>
                </div>
              </div>

              {/* Vocal & Pronunciation Guide */}
              <div className="mt-4 pt-3.5 border-t border-[#1e293b] space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-300">
                    {rune.protoName}
                    <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
                    <span className="text-[#22d3ee] font-mono">{rune.pronounceSimple}</span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">{rune.ipa}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{rune.vocalCue}</p>
                <p className="text-[11px] font-mono text-slate-400">
                  Galdr: {rune.chantFormula}
                </p>
              </div>

              {/* Meanings */}
              <div className="mt-3.5 pt-3.5 border-t border-[#1e293b] space-y-3 flex-1">
                <div>
                  <h3 className="text-xs font-medium text-slate-400">Upright</h3>
                  <p className="mt-1 text-sm text-slate-200 leading-relaxed">
                    {rune.uprightMeaning}
                  </p>
                </div>
                <div>
                  <h3
                    className={`text-xs font-medium ${
                      rune.isRotationallySymmetrical
                        ? 'text-slate-400'
                        : 'text-[#f59e0b]'
                    }`}
                  >
                    Merkstave / Shadow
                  </h3>
                  <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                    {rune.merkstaveMeaning}
                  </p>
                </div>
              </div>

              {/* Action */}
              <div className="mt-5">
                <button
                  type="button"
                  disabled={isFull}
                  onClick={() => onAddToForge(rune)}
                  className="w-full min-h-[44px] px-4 inline-flex items-center justify-center gap-2 text-xs font-semibold rounded-md bg-[#0e121a] border border-[#1e293b] text-[#f1f5f9] hover:border-[#22d3ee] hover:text-cyan-200 disabled:opacity-40 disabled:hover:border-[#1e293b] disabled:hover:text-[#f1f5f9] disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isFull ? 'Forge Full (5 / 5)' : 'Add to Forge'}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
