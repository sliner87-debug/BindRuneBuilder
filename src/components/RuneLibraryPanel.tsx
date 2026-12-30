import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { AETT_ORDER, ELDER_FUTHARK, type RuneDefinition } from '../data/elderFuthark';
import { MAX_RUNES } from '../types/forge';
import { RuneGlyph } from './RuneGlyph';
import { WindowControls } from './WindowControls';

interface RuneLibraryPanelProps {
  runeCount: number;
  onAddRune: (rune: RuneDefinition) => void;
  onHoverRune: (runeId: string | null) => void;
  onMinimize?: () => void;
}

export function RuneLibraryPanel({
  runeCount,
  onAddRune,
  onHoverRune,
  onMinimize,
}: RuneLibraryPanelProps) {
  const [query, setQuery] = useState('');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const isFull = runeCount >= MAX_RUNES;

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return AETT_ORDER.map((aett) => ({
      aett,
      runes: ELDER_FUTHARK.filter((r) => {
        if (r.aett !== aett) return false;
        if (!q) return true;
        return (
          r.name.toLowerCase().includes(q) ||
          r.phonetic.toLowerCase().includes(q) ||
          r.keywords.toLowerCase().includes(q)
        );
      }),
    })).filter((g) => g.runes.length > 0);
  }, [query]);

  return (
    <aside
      aria-label="Elder Futhark library"
      className="flex flex-col bg-[#111620] border border-[#1e293b] rounded-lg overflow-hidden w-full min-w-0"
    >
      {/* Header */}
      <div className="px-3.5 py-3 border-b border-[#1e293b] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-[#f1f5f9] tracking-[0.01em] whitespace-nowrap truncate">
            Elder Futhark
          </h2>
          <span
            className={`font-mono text-xs tabular-nums shrink-0 ${
              isFull ? 'text-[#f59e0b]' : 'text-slate-400'
            }`}
            aria-live="polite"
          >
            {runeCount} / {MAX_RUNES}
          </span>
        </div>

        <WindowControls
          windowLabel="Elder Futhark library"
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

      {!isCollapsed && (
        <>
          {/* Mobile compact horizontal quick-strip (when not expanded) */}
          {!isExpanded && (
            <div className="lg:hidden px-3 py-2.5 flex items-center gap-1.5 overflow-x-auto thin-scroll">
              {ELDER_FUTHARK.map((rune) => (
                <button
                  key={rune.id}
                  type="button"
                  disabled={isFull}
                  onClick={() => onAddRune(rune)}
                  title={`${rune.name} (${rune.phonetic})`}
                  className="flex flex-col items-center justify-center min-w-[54px] min-h-[58px] px-1.5 py-1.5 rounded-md bg-[#0e121a] border border-[#1e293b] hover:border-[#22d3ee] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
                >
                  <RuneGlyph
                    rune={rune}
                    strokeWidth={7}
                    className="w-5 h-7 text-[#f1f5f9]"
                  />
                  <span className="mt-1 text-[10px] font-medium text-slate-300 leading-none truncate max-w-full">
                    {rune.name}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Search + Full Ætt Grid (always visible on desktop, shown on mobile when expanded) */}
          <div className={isExpanded ? 'block' : 'hidden lg:block'}>
            <div className="p-3 border-b border-[#1e293b]">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter runes…"
                  aria-label="Filter Elder Futhark runes"
                  className="w-full min-h-[40px] pl-9 pr-8 py-1.5 text-sm bg-[#0b0e14] border border-[#1e293b] rounded-md text-[#f1f5f9] placeholder:text-slate-500 focus:outline-none focus:border-[#22d3ee] transition-colors"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#f1f5f9] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {isFull && (
                <p className="mt-2 text-xs text-[#f59e0b] leading-snug">
                  Canvas full ({MAX_RUNES} / {MAX_RUNES}). Remove a rune to add another.
                </p>
              )}
            </div>

            <div
              className={`p-3 space-y-5 overflow-y-auto thin-scroll ${
                isExpanded
                  ? 'max-h-[72vh] lg:max-h-none'
                  : 'max-h-[340px] lg:max-h-[calc(100vh-230px)]'
              }`}
            >
              {grouped.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No runes match “{query}”.
                </p>
              ) : (
                grouped.map(({ aett, runes }) => (
                  <section key={aett}>
                    <div className="flex items-center justify-between mb-2 px-1">
                      <h3 className="text-xs font-medium text-slate-400">{aett} Ætt</h3>
                      <span className="font-mono text-[11px] tabular-nums text-slate-600">
                        {runes.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {runes.map((rune) => (
                        <button
                          key={rune.id}
                          type="button"
                          disabled={isFull}
                          onClick={() => {
                            onHoverRune(null);
                            onAddRune(rune);
                          }}
                          onMouseEnter={() => {
                            if (!isFull) onHoverRune(rune.id);
                          }}
                          onMouseLeave={() => onHoverRune(null)}
                          onFocus={() => {
                            if (!isFull) onHoverRune(rune.id);
                          }}
                          onBlur={() => onHoverRune(null)}
                          title={`${rune.name} (${rune.phonetic}) — ${rune.keywords}`}
                          className="group flex flex-col items-center justify-center min-h-[68px] py-2 px-1 rounded-md bg-[#0e121a] border border-[#1e293b] hover:border-[#22d3ee] hover:bg-[#131b28] disabled:opacity-40 disabled:hover:border-[#1e293b] disabled:hover:bg-[#0e121a] disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee]"
                        >
                          <RuneGlyph
                            rune={rune}
                            strokeWidth={7}
                            className="w-6 h-9 text-[#f1f5f9] group-hover:text-cyan-200 transition-colors"
                          />
                          <span className="mt-1 text-[11px] font-medium text-slate-300 truncate max-w-full leading-tight">
                            {rune.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </aside>
  );
}
