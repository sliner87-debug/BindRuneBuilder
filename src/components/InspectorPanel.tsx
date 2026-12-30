import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  Trash2,
} from 'lucide-react';
import { RUNE_MAP } from '../data/elderFuthark';
import { isRuneMerkstave, type PlacedRune, type RuneNotes } from '../types/forge';
import { RuneGlyph } from './RuneGlyph';
import { WindowControls } from './WindowControls';
import { useState } from 'react';

interface InspectorPanelProps {
  runes: PlacedRune[];
  selectedRune: PlacedRune | null;
  onSelect: (uid: string) => void;
  onHoverLayer: (uid: string | null) => void;
  onToggleHidden: (uid: string) => void;
  onBeginBatch: () => void;
  onCommitBatch: () => void;
  onUpdateRune: (uid: string, patch: Partial<PlacedRune>, commitHistory?: boolean) => void;
  onMoveLayer: (uid: string, direction: 'up' | 'down') => void;
  onRemoveRune: (uid: string) => void;
  onMinimize?: () => void;
}

export function InspectorPanel({
  runes,
  selectedRune,
  onSelect,
  onHoverLayer,
  onToggleHidden,
  onBeginBatch,
  onCommitBatch,
  onUpdateRune,
  onMoveLayer,
  onRemoveRune,
  onMinimize,
}: InspectorPanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [notesCollapsed, setNotesCollapsed] = useState(false);

  const def = selectedRune ? RUNE_MAP[selectedRune.runeId] : null;
  const merkstave =
    selectedRune && def
      ? isRuneMerkstave(selectedRune.rotation, def.isRotationallySymmetrical)
      : false;

  const selectedIndex = selectedRune
    ? runes.findIndex((r) => r.uid === selectedRune.uid)
    : -1;

  const updateSelectedNote = (field: keyof RuneNotes, value: string) => {
    if (!selectedRune) return;
    const nextNotes: RuneNotes = {
      ...selectedRune.notes,
      [field]: value.slice(0, field === 'attunement' ? 320 : 140),
    };
    const hasAny =
      Boolean(nextNotes.attunement?.trim()) ||
      Boolean(nextNotes.deity?.trim()) ||
      Boolean(nextNotes.historicalRef?.trim());
    onUpdateRune(selectedRune.uid, { notes: hasAny ? nextNotes : undefined }, false);
  };

  const hasNoteContent = (r: PlacedRune) =>
    Boolean(
      r.notes?.attunement?.trim() ||
        r.notes?.deity?.trim() ||
        r.notes?.historicalRef?.trim()
    );

  return (
    <aside
      aria-label="Rune inspector and layers"
      className="flex flex-col bg-[#111620] border border-[#1e293b] rounded-lg overflow-hidden w-full min-w-0"
    >
      <div className="px-3.5 py-3 border-b border-[#1e293b] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-[#f1f5f9] tracking-[0.01em] whitespace-nowrap">
            Inspector
          </h2>
          {selectedRune && def && (
            <span className="font-mono text-xs tabular-nums text-slate-400 truncate">
              {def.name}
            </span>
          )}
        </div>

        <WindowControls
          windowLabel="Inspector panel"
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
          {selectedRune && def ? (
            <div className="p-4 space-y-4 border-b border-[#1e293b]">
          {/* Selected rune header */}
          <div className="flex items-start gap-3">
            <div className="w-12 h-14 rounded-md bg-[#0e121a] border border-[#1e293b] flex items-center justify-center shrink-0">
              <RuneGlyph
                rune={def}
                strokeWidth={7}
                className="w-7 h-11 text-[#f1f5f9]"
              />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold text-[#f1f5f9] truncate">
                {def.name}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {def.aett} Ætt <span aria-hidden="true">·</span> “{def.phonetic}”
              </p>
              <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                {def.keywords}
              </p>
            </div>
          </div>

          {selectedRune.hidden && (
            <p className="text-xs text-slate-400 bg-[#0e121a] border border-[#1e293b] rounded-md px-3 py-2">
              This layer is currently hidden from the canvas, exports, and analysis.
            </p>
          )}

          {/* Automatic Merkstave warning or rotational symmetry note */}
          {merkstave ? (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3 rounded-md bg-[#f59e0b]/10 border border-[#f59e0b]/40 text-amber-200"
            >
              <AlertTriangle
                className="w-4 h-4 text-[#f59e0b] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="text-xs leading-relaxed">
                <p className="font-semibold text-[#f59e0b]">Merkstave Orientation</p>
                <p className="mt-0.5 text-amber-100/85">{def.merkstaveMeaning}</p>
              </div>
            </div>
          ) : def.isRotationallySymmetrical ? (
            <p className="text-xs text-slate-400 leading-relaxed">
              Rotationally symmetrical glyph — inverting 180° preserves its upright
              silhouette.
            </p>
          ) : null}

          {/* Mirror toggles */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-300">Mirror</span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={selectedRune.flippedX}
                onClick={() =>
                  onUpdateRune(
                    selectedRune.uid,
                    { flippedX: !selectedRune.flippedX },
                    true
                  )
                }
                className={`min-h-[42px] px-3 py-2 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  selectedRune.flippedX
                    ? 'bg-[#22d3ee]/15 border-[#22d3ee] text-[#22d3ee]'
                    : 'bg-[#0e121a] border-[#1e293b] text-slate-200 hover:border-[#2d3c54]'
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Horizontal</span>
              </button>
              <button
                type="button"
                aria-pressed={selectedRune.flippedY}
                onClick={() =>
                  onUpdateRune(
                    selectedRune.uid,
                    { flippedY: !selectedRune.flippedY },
                    true
                  )
                }
                className={`min-h-[42px] px-3 py-2 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  selectedRune.flippedY
                    ? 'bg-[#22d3ee]/15 border-[#22d3ee] text-[#22d3ee]'
                    : 'bg-[#0e121a] border-[#1e293b] text-slate-200 hover:border-[#2d3c54]'
                }`}
              >
                <FlipVertical2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Vertical</span>
              </button>
            </div>
          </div>

          {/* Layer order & remove */}
          <div className="pt-2 border-t border-[#1e293b] flex items-center gap-1.5">
            <button
              type="button"
              disabled={selectedIndex >= runes.length - 1}
              onClick={() => onMoveLayer(selectedRune.uid, 'up')}
              aria-label="Bring layer forward"
              className="flex-1 min-h-[42px] px-2.5 inline-flex items-center justify-center gap-1 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Up</span>
            </button>
            <button
              type="button"
              disabled={selectedIndex <= 0}
              onClick={() => onMoveLayer(selectedRune.uid, 'down')}
              aria-label="Send layer backward"
              className="flex-1 min-h-[42px] px-2.5 inline-flex items-center justify-center gap-1 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Down</span>
            </button>
            <button
              type="button"
              onClick={() => onRemoveRune(selectedRune.uid)}
              aria-label={`Delete ${def.name} rune`}
              className="min-h-[42px] px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-rose-300 hover:border-rose-500/70 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Delete</span>
            </button>
          </div>

          {/* Personal Magical Attunements, Deity & Historical Notes */}
          <div className="pt-3 border-t border-[#1e293b] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setNotesCollapsed((v) => !v)}
                aria-expanded={!notesCollapsed}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                <span>Personal Lore &amp; Notes</span>
                <span className="text-[11px] text-slate-500">
                  {notesCollapsed ? '(Show)' : ''}
                </span>
              </button>
              {hasNoteContent(selectedRune) && !notesCollapsed && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateRune(selectedRune.uid, { notes: undefined }, true)
                  }
                  className="text-[11px] text-slate-500 hover:text-rose-300 transition-colors cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {!notesCollapsed && (
              <>
                <div className="space-y-1">
                  <label
                    htmlFor="rune-note-attunement"
                    className="block text-[11px] text-slate-400"
                  >
                    Magical Attunement
                  </label>
                  <textarea
                    id="rune-note-attunement"
                    rows={isExpanded ? 4 : 2}
                    maxLength={320}
                    value={selectedRune.notes?.attunement ?? ''}
                    onFocus={onBeginBatch}
                    onBlur={onCommitBatch}
                    onChange={(e) => updateSelectedNote('attunement', e.target.value)}
                    placeholder="Personal energetic intent, anchor, or working note…"
                    className="w-full px-2.5 py-2 text-xs bg-[#0b0e14] border border-[#1e293b] rounded-md text-[#f1f5f9] placeholder:text-slate-600 focus:outline-none focus:border-[#22d3ee] resize-none leading-relaxed"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="rune-note-deity"
                    className="block text-[11px] text-slate-400"
                  >
                    Deity / Mythic Association
                  </label>
                  <input
                    id="rune-note-deity"
                    type="text"
                    maxLength={140}
                    value={selectedRune.notes?.deity ?? ''}
                    onFocus={onBeginBatch}
                    onBlur={onCommitBatch}
                    onChange={(e) => updateSelectedNote('deity', e.target.value)}
                    placeholder="e.g., Heimdall, Tyr, Freyja, Yggdrasil…"
                    className="w-full min-h-[36px] px-2.5 py-1.5 text-xs bg-[#0b0e14] border border-[#1e293b] rounded-md text-[#f1f5f9] placeholder:text-slate-600 focus:outline-none focus:border-[#22d3ee]"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="rune-note-reference"
                    className="block text-[11px] text-slate-400"
                  >
                    Historical / Poem Reference
                  </label>
                  <input
                    id="rune-note-reference"
                    type="text"
                    maxLength={140}
                    value={selectedRune.notes?.historicalRef ?? ''}
                    onFocus={onBeginBatch}
                    onBlur={onCommitBatch}
                    onChange={(e) => updateSelectedNote('historicalRef', e.target.value)}
                    placeholder="e.g., Old Norwegian Rune Poem, Hávamál…"
                    className="w-full min-h-[36px] px-2.5 py-1.5 text-xs bg-[#0b0e14] border border-[#1e293b] rounded-md text-[#f1f5f9] placeholder:text-slate-600 focus:outline-none focus:border-[#22d3ee]"
                  />
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="p-4 border-b border-[#1e293b]">
          <p className="text-xs text-slate-400 leading-relaxed">
            Click a rune on the canvas or hover any row below to highlight it. Sizing
            and rotation sit directly below the grid.
          </p>
        </div>
      )}

      {/* Placed layers stack with hover-highlight, visibility eye toggle, and individual delete */}
      <div className="p-3 space-y-1.5">
        <div className="px-1 mb-1 flex items-center justify-between text-xs text-slate-400">
          <span className="font-medium">Placed Runes</span>
          <span className="font-mono tabular-nums text-[11px] text-slate-500">
            {runes.length} / 5
          </span>
        </div>

        {runes.length === 0 ? (
          <p className="px-1 py-3 text-xs text-slate-500">No runes placed yet.</p>
        ) : (
          [...runes].reverse().map((placed, revIdx) => {
            const rDef = RUNE_MAP[placed.runeId];
            if (!rDef) return null;
            const isSelected = placed.uid === selectedRune?.uid;
            const isHidden = Boolean(placed.hidden);
            const isMerk = isRuneMerkstave(
              placed.rotation,
              rDef.isRotationallySymmetrical
            );
            const layerNum = runes.length - revIdx;
            return (
              <div
                key={placed.uid}
                onMouseEnter={() => {
                  if (!isHidden) onHoverLayer(placed.uid);
                }}
                onMouseLeave={() => onHoverLayer(null)}
                className={`min-h-[46px] pl-2.5 pr-1 py-1 rounded-md border flex items-center gap-1 transition-colors ${
                  isSelected
                    ? 'bg-[#22d3ee]/10 border-[#22d3ee]/70 text-[#f1f5f9]'
                    : 'bg-[#0e121a] border-[#1e293b] text-slate-300 hover:border-[#2d3c54]'
                } ${isHidden ? 'opacity-55' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => onSelect(placed.uid)}
                  onFocus={() => {
                    if (!isHidden) onHoverLayer(placed.uid);
                  }}
                  onBlur={() => onHoverLayer(null)}
                  className="flex-1 min-w-0 flex items-center gap-2 text-left py-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee] rounded"
                >
                  <span className="font-mono text-[11px] tabular-nums text-slate-500 w-3.5 shrink-0">
                    {layerNum}
                  </span>
                  <RuneGlyph
                    rune={rDef}
                    strokeWidth={7}
                    className="w-4 h-6 shrink-0 text-[#f1f5f9]"
                  />
                  <span className="text-xs font-medium truncate flex-1">{rDef.name}</span>
                  {hasNoteContent(placed) && (
                    <span
                      title="Has custom lore notes"
                      className="text-[10px] font-medium text-[#22d3ee]/85 shrink-0"
                    >
                      Note
                    </span>
                  )}
                  {isMerk && (
                    <span className="text-[11px] font-medium text-[#f59e0b] shrink-0">
                      Merk
                    </span>
                  )}
                  <span className="font-mono text-[11px] tabular-nums text-slate-500 shrink-0">
                    {placed.rotation}°
                  </span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onHoverLayer(null);
                    onToggleHidden(placed.uid);
                  }}
                  title={isHidden ? `Show ${rDef.name}` : `Hide ${rDef.name}`}
                  aria-label={isHidden ? `Show ${rDef.name} rune` : `Hide ${rDef.name} rune`}
                  aria-pressed={isHidden}
                  className={`min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-md transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee] ${
                    isHidden
                      ? 'text-[#f59e0b] hover:bg-[#f59e0b]/15'
                      : 'text-slate-500 hover:text-[#22d3ee] hover:bg-[#22d3ee]/10'
                  }`}
                >
                  {isHidden ? (
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onHoverLayer(null);
                    onRemoveRune(placed.uid);
                  }}
                  title={`Delete ${rDef.name}`}
                  aria-label={`Delete ${rDef.name} rune`}
                  className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-md text-slate-500 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })
        )}
      </div>
        </>
      )}
    </aside>
  );
}
