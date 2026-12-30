import { useMemo, useState } from 'react';
import { Clock, Columns2, FolderOpen, Save, Trash2 } from 'lucide-react';
import { RUNE_MAP } from '../data/elderFuthark';
import { analyzeGeometry } from '../lib/geometry';
import {
  buildTransformString,
  CANVAS_SIZE,
  type AnalysisHistoryEntry,
  type FrameConfig,
  type PlacedRune,
  type SavedDraft,
  type StrokeCapMode,
} from '../types/forge';
import { WindowControls } from './WindowControls';

interface SavedDrawerProps {
  isOpen: boolean;
  isMinimized?: boolean;
  onMinimize?: () => void;
  onClose: () => void;
  hasRunes: boolean;
  drafts: SavedDraft[];
  history: AnalysisHistoryEntry[];
  onSaveDraft: (name: string) => void;
  onLoadDraft: (draft: SavedDraft) => void;
  onDeleteDraft: (id: string) => void;
  onOpenHistoryEntry: (entry: AnalysisHistoryEntry) => void;
  onDeleteHistoryEntry: (id: string) => void;
}

interface ComparableItem {
  key: string;
  kind: 'draft' | 'analysis';
  title: string;
  subtitle: string;
  runes: PlacedRune[];
  strokeWidth: number;
  strokeCap: StrokeCapMode;
  frame: FrameConfig;
  intention?: string;
  architecture?: string;
  summary?: string;
  phantomCount?: number;
}

function MiniRunePreview({
  runes,
  strokeWidth,
  strokeCap,
}: {
  runes: PlacedRune[];
  strokeWidth: number;
  strokeCap: StrokeCapMode;
}) {
  const strokeJoin = strokeCap === 'round' ? 'round' : 'miter';
  return (
    <svg
      viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
      className="w-full aspect-square bg-[#0e121a] border border-[#1e293b] rounded-md"
      aria-hidden="true"
    >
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

export function SavedDrawer({
  isOpen,
  isMinimized = false,
  onMinimize,
  onClose,
  hasRunes,
  drafts,
  history,
  onSaveDraft,
  onLoadDraft,
  onDeleteDraft,
  onOpenHistoryEntry,
  onDeleteHistoryEntry,
}: SavedDrawerProps) {
  const [section, setSection] = useState<'drafts' | 'history' | 'compare'>('drafts');
  const [draftName, setDraftName] = useState('');
  const [leftKey, setLeftKey] = useState<string>('');
  const [rightKey, setRightKey] = useState<string>('');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const comparableItems = useMemo<ComparableItem[]>(() => {
    const draftItems: ComparableItem[] = drafts.map((d) => ({
      key: `d:${d.id}`,
      kind: 'draft',
      title: d.name,
      subtitle: 'Saved draft',
      runes: d.runes,
      strokeWidth: d.strokeWidth,
      strokeCap: d.strokeCap ?? 'square',
      frame: d.frame ?? { shape: 'none', padding: 24 },
      intention: d.intention,
    }));
    const historyItems: ComparableItem[] = history.map((h) => ({
      key: `h:${h.id}`,
      kind: 'analysis',
      title: h.label,
      subtitle: h.analysis.architecture,
      runes: h.runes,
      strokeWidth: h.strokeWidth,
      strokeCap: h.strokeCap ?? 'square',
      frame: h.frame ?? { shape: 'none', padding: 24 },
      intention: h.intention,
      architecture: h.analysis.architecture,
      summary: h.analysis.summary,
      phantomCount: h.analysis.phantomRunes.length,
    }));
    return [...historyItems, ...draftItems];
  }, [drafts, history]);

  if (!isOpen) return null;

  const effectiveLeftKey =
    comparableItems.find((i) => i.key === leftKey)?.key ?? comparableItems[0]?.key ?? '';
  const effectiveRightKey =
    comparableItems.find((i) => i.key === rightKey)?.key ??
    comparableItems[1]?.key ??
    comparableItems[0]?.key ??
    '';

  const leftItem = comparableItems.find((i) => i.key === effectiveLeftKey) ?? null;
  const rightItem = comparableItems.find((i) => i.key === effectiveRightKey) ?? null;

  const handleSave = () => {
    const label = draftName.trim() || `Bind-Rune ${new Date().toLocaleDateString()}`;
    onSaveDraft(label);
    setDraftName('');
  };

  return (
    <div
      className={isMinimized ? 'hidden' : 'fixed inset-0 z-50 flex justify-end'}
      role="dialog"
      aria-modal="true"
      aria-label="Saved drafts, analysis history, and comparison"
    >
      <button
        type="button"
        aria-label="Close saved drawer"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px] cursor-pointer"
      />

      <div
        className={`relative w-full ${
          isExpanded
            ? 'max-w-none'
            : section === 'compare'
              ? 'max-w-2xl'
              : 'max-w-md'
        } ${
          isCollapsed ? 'h-auto self-start rounded-bl-lg border-b' : 'h-full'
        } bg-[#0b0e14] border-l border-[#1e293b] flex flex-col shadow-2xl transition-[max-width] duration-150 min-w-0`}
      >
        <div className="px-3.5 sm:px-5 py-3.5 sm:py-4 border-b border-[#1e293b] flex items-center justify-between gap-2.5 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-semibold text-[#f1f5f9] truncate">
              Local Library
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {drafts.length} drafts · {history.length} analyses
            </p>
          </div>
          <WindowControls
            windowLabel="Saved library drawer"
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

        {/* Section toggle */}
        {!isCollapsed && (
        <>
        <div className="px-3.5 sm:px-5 pt-3.5 pb-3 border-b border-[#1e293b] bg-[#111620] space-y-3 shrink-0">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-md bg-[#0b0e14] border border-[#1e293b]">
            <button
              type="button"
              onClick={() => setSection('drafts')}
              className={`min-h-[38px] text-xs font-medium rounded transition-colors cursor-pointer ${
                section === 'drafts'
                  ? 'bg-[#1e293b] text-[#f1f5f9]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Drafts ({drafts.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('history')}
              className={`min-h-[38px] text-xs font-medium rounded transition-colors cursor-pointer ${
                section === 'history'
                  ? 'bg-[#1e293b] text-[#f1f5f9]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Analyses ({history.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('compare')}
              className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                section === 'compare'
                  ? 'bg-[#1e293b] text-[#22d3ee]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Compare</span>
            </button>
          </div>

          {section === 'drafts' && (
            <div className="flex gap-2">
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && hasRunes) handleSave();
                }}
                placeholder="Draft title (e.g., Threshold Ward)"
                aria-label="Draft title"
                className="flex-1 min-w-0 min-h-[40px] px-3 text-xs bg-[#0b0e14] border border-[#1e293b] rounded-md text-[#f1f5f9] placeholder:text-slate-500 focus:outline-none focus:border-[#22d3ee]"
              />
              <button
                type="button"
                disabled={!hasRunes}
                onClick={handleSave}
                className="min-h-[40px] px-3 inline-flex items-center gap-1.5 text-xs font-semibold rounded-md bg-[#22d3ee] text-[#0b0e14] hover:bg-cyan-300 disabled:bg-[#1e293b] disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Save</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto thin-scroll p-3.5 sm:p-5 space-y-3">
          {section === 'drafts' &&
            (drafts.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <FolderOpen className="w-6 h-6 text-slate-600 mx-auto" aria-hidden="true" />
                <p className="text-sm text-slate-300 font-medium">No saved drafts</p>
                <p className="text-xs text-slate-500">
                  Save your active canvas layout above to return to it later.
                </p>
              </div>
            ) : (
              drafts.map((draft) => {
                const runeNames = draft.runes
                  .map((r) => RUNE_MAP[r.runeId]?.name)
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <div
                    key={draft.id}
                    className="p-3.5 rounded-lg bg-[#111620] border border-[#1e293b] space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[#f1f5f9] truncate">
                          {draft.name}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5 truncate">
                          {runeNames || 'Empty draft'}
                        </p>
                        {draft.intention && (
                          <p className="text-xs text-cyan-200/80 mt-1 line-clamp-1">
                            “{draft.intention}”
                          </p>
                        )}
                        <p className="font-mono text-[11px] text-slate-500 mt-1 tabular-nums">
                          {new Date(draft.updatedAt).toLocaleString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteDraft(draft.id)}
                        aria-label={`Delete draft ${draft.name}`}
                        className="p-2 rounded text-slate-500 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLoadDraft(draft)}
                      className="w-full min-h-[38px] text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-[#f1f5f9] hover:border-[#22d3ee] transition-colors cursor-pointer"
                    >
                      Load into Forge
                    </button>
                  </div>
                );
              })
            ))}

          {section === 'history' &&
            (history.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <Clock className="w-6 h-6 text-slate-600 mx-auto" aria-hidden="true" />
                <p className="text-sm text-slate-300 font-medium">No analyses yet</p>
                <p className="text-xs text-slate-500">
                  Completed AI reports are automatically saved here for quick reference.
                </p>
              </div>
            ) : (
              history.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3.5 rounded-lg bg-[#111620] border border-[#1e293b] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#f1f5f9] truncate">
                        {entry.label}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {entry.analysis.architecture} <span aria-hidden="true">·</span>{' '}
                        <span className="font-mono text-[11px]">{entry.analysis.model}</span>
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 mt-1 tabular-nums">
                        {new Date(entry.analysis.analyzedAt).toLocaleString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteHistoryEntry(entry.id)}
                      aria-label="Delete analysis record"
                      className="p-2 rounded text-slate-500 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                    {entry.analysis.summary}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenHistoryEntry(entry)}
                    className="w-full min-h-[38px] text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-[#f1f5f9] hover:border-[#22d3ee] transition-colors cursor-pointer"
                  >
                    Open Report &amp; Composition
                  </button>
                </div>
              ))
            ))}

          {section === 'compare' &&
            (comparableItems.length < 2 ? (
              <div className="py-12 text-center space-y-2">
                <Columns2 className="w-6 h-6 text-slate-600 mx-auto" aria-hidden="true" />
                <p className="text-sm text-slate-300 font-medium">
                  Need at least two entries to compare
                </p>
                <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                  Save two bind-rune drafts or run two analyses to compare geometry,
                  crossings, and interpretations side by side.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    slot: 'A',
                    selectedKey: effectiveLeftKey,
                    onChange: setLeftKey,
                    item: leftItem,
                  },
                  {
                    slot: 'B',
                    selectedKey: effectiveRightKey,
                    onChange: setRightKey,
                    item: rightItem,
                  },
                ].map(({ slot, selectedKey, onChange, item }) => {
                  const geom = item ? analyzeGeometry(item.runes, item.frame) : null;
                  const runeList = item
                    ? item.runes
                        .map((r) => RUNE_MAP[r.runeId]?.name)
                        .filter(Boolean)
                        .join(' · ')
                    : '';

                  return (
                    <div
                      key={slot}
                      className="p-3.5 rounded-lg bg-[#111620] border border-[#1e293b] space-y-3"
                    >
                      <div>
                        <label
                          htmlFor={`compare-select-${slot}`}
                          className="block text-[11px] font-medium text-slate-400 mb-1"
                        >
                          Composition {slot}
                        </label>
                        <select
                          id={`compare-select-${slot}`}
                          value={selectedKey}
                          onChange={(e) => onChange(e.target.value)}
                          className="w-full min-h-[38px] px-2.5 text-xs bg-[#0b0e14] border border-[#1e293b] rounded-md text-[#f1f5f9] focus:outline-none focus:border-[#22d3ee] cursor-pointer"
                        >
                          {comparableItems.map((opt) => (
                            <option key={opt.key} value={opt.key} className="bg-[#0b0e14]">
                              {opt.kind === 'analysis' ? 'Report' : 'Draft'}: {opt.title}
                            </option>
                          ))}
                        </select>
                      </div>

                      {item && geom && (
                        <>
                          <MiniRunePreview
                            runes={item.runes}
                            strokeWidth={item.strokeWidth}
                            strokeCap={item.strokeCap}
                          />

                          <div className="space-y-1.5 text-xs">
                            <p className="font-semibold text-[#f1f5f9]">{item.title}</p>
                            <p className="text-slate-400">{runeList}</p>
                            <p className="font-mono text-[11px] tabular-nums text-[#22d3ee]">
                              {geom.intersections.length} crossings · {geom.sharedStaves.length}{' '}
                              shared · {geom.closedRegionCount} loops
                            </p>
                            {item.architecture && (
                              <p className="text-slate-300">
                                Architecture:{' '}
                                <span className="text-[#f1f5f9] font-medium">
                                  {item.architecture}
                                </span>
                              </p>
                            )}
                            {typeof item.phantomCount === 'number' && (
                              <p
                                className={
                                  item.phantomCount > 0 ? 'text-[#f59e0b]' : 'text-slate-400'
                                }
                              >
                                Phantom runes: {item.phantomCount}
                              </p>
                            )}
                            {item.intention && (
                              <p className="text-slate-400 italic">“{item.intention}”</p>
                            )}
                            {item.summary && (
                              <p className="text-slate-300 leading-relaxed pt-1 border-t border-[#1e293b]">
                                {item.summary}
                              </p>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
        </div>
        </>
        )}
      </div>
    </div>
  );
}
