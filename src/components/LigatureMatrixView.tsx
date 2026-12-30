import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Layers,
  Plus,
  Shapes,
} from 'lucide-react';
import {
  AETT_ORDER,
  ELDER_FUTHARK,
  RUNE_MAP,
  type AettName,
} from '../data/elderFuthark';
import { analyzeGeometry } from '../lib/geometry';
import {
  buildBinaryLigatureRunes,
  findRuneByIdOrDefault,
  getBinaryLigatureAnalysis,
  getCuratedLigatureKeys,
  getCuratedLigaturesList,
  type LigatureFusionMode,
} from '../lib/ligatureMatrix';
import { getSolfeggioToneForRoot } from '../lib/solfeggio';
import {
  buildTransformString,
  CANVAS_SIZE,
  CENTER_SPINE_X,
  GRID_STEP,
  type PlacedRune,
} from '../types/forge';
import { RuneGlyph } from './RuneGlyph';
import { MinimizedWindowsBar, WindowControls } from './WindowControls';

interface LigatureMatrixViewProps {
  onLoadPairingInForge: (
    runes: PlacedRune[],
    label: string
  ) => void;
}

type MatrixAxisFilter = 'All' | AettName;

const AXIS_FILTERS: MatrixAxisFilter[] = ['All', ...AETT_ORDER];

const FUSION_MODES: Array<{ id: LigatureFusionMode; label: string }> = [
  { id: 'same-stave', label: 'Same Stave' },
  { id: 'stacked', label: 'Stacked' },
  { id: 'mirrored', label: 'Mirrored' },
  { id: 'interlocked', label: 'Interlocked' },
];

export function LigatureMatrixView({
  onLoadPairingInForge,
}: LigatureMatrixViewProps) {
  const [primaryId, setPrimaryId] = useState<string>('gebo');
  const [secondaryId, setSecondaryId] = useState<string>('ansuz');
  const [fusionMode, setFusionMode] = useState<LigatureFusionMode>('interlocked');
  const [showGeometry, setShowGeometry] = useState<boolean>(true);
  const [rowFilter, setRowFilter] = useState<MatrixAxisFilter>('All');
  const [colFilter, setColFilter] = useState<MatrixAxisFilter>('All');
  const [onlyHistoricalHighlight, setOnlyHistoricalHighlight] = useState<boolean>(false);

  const [stripCollapsed, setStripCollapsed] = useState<boolean>(false);
  const [matrixCollapsed, setMatrixCollapsed] = useState<boolean>(false);
  const [previewCollapsed, setPreviewCollapsed] = useState<boolean>(false);
  const [expandedZone, setExpandedZone] = useState<'matrix' | 'preview' | null>(null);
  const [minimizedZones, setMinimizedZones] = useState<{
    strip?: boolean;
    matrix?: boolean;
    preview?: boolean;
  }>({});

  const primary = findRuneByIdOrDefault(primaryId, 6);
  const secondary = findRuneByIdOrDefault(secondaryId, 3);

  const curatedKeys = useMemo(() => getCuratedLigatureKeys(), []);
  const curatedList = useMemo(() => getCuratedLigaturesList(), []);

  const analysis = useMemo(
    () => getBinaryLigatureAnalysis(primary, secondary),
    [primary, secondary]
  );

  const previewPlacedRunes = useMemo(
    () => buildBinaryLigatureRunes(primary, secondary, fusionMode),
    [primary, secondary, fusionMode]
  );

  const geometry = useMemo(
    () => analyzeGeometry(previewPlacedRunes),
    [previewPlacedRunes]
  );

  const solfeggioTone = useMemo(
    () => getSolfeggioToneForRoot(analysis.reduction.root || 1),
    [analysis.reduction.root]
  );

  const rowRunes = useMemo(
    () =>
      rowFilter === 'All'
        ? ELDER_FUTHARK
        : ELDER_FUTHARK.filter((r) => r.aett === rowFilter),
    [rowFilter]
  );

  const colRunes = useMemo(
    () =>
      colFilter === 'All'
        ? ELDER_FUTHARK
        : ELDER_FUTHARK.filter((r) => r.aett === colFilter),
    [colFilter]
  );

  const handleSelectPair = (aId: string, bId: string) => {
    const a = findRuneByIdOrDefault(aId, 0);
    const b = findRuneByIdOrDefault(bId, 1);
    const nextAnalysis = getBinaryLigatureAnalysis(a, b);
    setPrimaryId(a.id);
    setSecondaryId(b.id);
    setFusionMode(nextAnalysis.recommendedFusion);
  };

  const handleSwap = () => {
    handleSelectPair(secondary.id, primary.id);
  };

  const gridLines = useMemo(() => {
    const lines: number[] = [];
    for (let pos = GRID_STEP * 2; pos < CANVAS_SIZE; pos += GRID_STEP * 2) {
      lines.push(pos);
    }
    return lines;
  }, []);

  const isDenseMatrix = rowRunes.length > 10 || colRunes.length > 10;

  const minimizedItems = [
    minimizedZones.strip
      ? {
          id: 'matrix-strip',
          label: 'Historical Pairings',
          summary: `${curatedList.length} formulas`,
          onRestore: () => setMinimizedZones((p) => ({ ...p, strip: false })),
        }
      : null,
    minimizedZones.matrix
      ? {
          id: 'matrix-grid',
          label: 'Pairing Matrix Grid',
          summary: `${rowRunes.length}×${colRunes.length}`,
          onRestore: () => setMinimizedZones((p) => ({ ...p, matrix: false })),
        }
      : null,
    minimizedZones.preview
      ? {
          id: 'matrix-preview',
          label: `${primary.name} + ${secondary.name}`,
          summary: 'Preview',
          onRestore: () => setMinimizedZones((p) => ({ ...p, preview: false })),
        }
      : null,
  ].filter((x): x is NonNullable<typeof x> => x !== null);

  return (
    <main className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 min-w-0">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pb-4 border-b border-[#1e293b]">
        <div className="space-y-1 min-w-0">
          <h1 className="font-display text-xl sm:text-3xl font-semibold text-[#f1f5f9] tracking-[0.005em] text-balance">
            Binary Ligature Matrix
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl">
            Explore two-rune bind-rune pairings across the 24 Elder Futhark glyphs, compare
            epigraphic formulas against cross-Ætt syntheses, and send any pairing to the Forge.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-sm bg-[#f59e0b]" aria-hidden="true" />
            <span>{curatedList.length} Historical Formulas</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono tabular-nums text-slate-300">
            576 Binary Pairings
          </span>
        </div>
      </div>

      <MinimizedWindowsBar
        items={minimizedItems}
        onRestoreAll={() => setMinimizedZones({})}
      />

      {/* Curated Historical Quick-Strip */}
      {!minimizedZones.strip && (
      <section aria-label="Curated historical ligature pairings" className="space-y-2 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-medium text-slate-400">
            Historical &amp; Traditional Pairings
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={onlyHistoricalHighlight}
              onClick={() => setOnlyHistoricalHighlight((v) => !v)}
              className={`min-h-[32px] px-2.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                onlyHistoricalHighlight
                  ? 'bg-[#f59e0b]/15 border-[#f59e0b]/60 text-[#f59e0b]'
                  : 'bg-[#111620] border-[#1e293b] text-slate-400 hover:text-slate-200'
              }`}
            >
              Emphasize Historical
            </button>
            <WindowControls
              windowLabel="Historical pairings strip"
              isCollapsed={stripCollapsed}
              onToggleCollapse={() => setStripCollapsed((c) => !c)}
              onMinimize={() => setMinimizedZones((p) => ({ ...p, strip: true }))}
            />
          </div>
        </div>

        {!stripCollapsed && (
        <div className="flex items-center gap-2 overflow-x-auto thin-scroll pb-1">
          {curatedList.map((item) => {
            const rA = RUNE_MAP[item.primaryId];
            const rB = RUNE_MAP[item.secondaryId];
            if (!rA || !rB) return null;
            const active =
              primary.id === item.primaryId && secondary.id === item.secondaryId;
            return (
              <button
                key={`${item.primaryId}-${item.secondaryId}`}
                type="button"
                onClick={() => handleSelectPair(item.primaryId, item.secondaryId)}
                className={`min-h-[44px] px-3 py-1.5 rounded-md border inline-flex items-center gap-2.5 transition-colors cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[#22d3ee]/12 border-[#22d3ee] text-[#f1f5f9]'
                    : 'bg-[#111620] border-[#1e293b] text-slate-300 hover:border-[#2d3c54] hover:text-white'
                }`}
              >
                <span className="flex items-center -space-x-1">
                  <RuneGlyph rune={rA} strokeWidth={8} className="w-3.5 h-5 text-[#22d3ee]" />
                  <RuneGlyph rune={rB} strokeWidth={8} className="w-3.5 h-5 text-[#f59e0b]" />
                </span>
                <span className="text-left">
                  <span className="block text-xs font-medium leading-tight whitespace-nowrap">
                    {rA.name} + {rB.name}
                  </span>
                  <span className="block font-mono text-[10px] text-slate-400 leading-tight whitespace-nowrap">
                    “{item.ligaturePhonetic}” · {item.title}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        )}
      </section>
      )}

      {/* Two-Zone Workspace: Matrix Grid (Left) + Live Preview & Meaning Deck (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start min-w-0">
        {/* Left Zone: Interactive 24x24 / Filtered Matrix */}
        {!minimizedZones.matrix && (
        <section
          aria-label="Two-rune pairing matrix"
          className={`${
            expandedZone === 'matrix' || minimizedZones.preview ? 'xl:col-span-12' : 'xl:col-span-7'
          } bg-[#111620] border border-[#1e293b] rounded-lg overflow-hidden min-w-0`}
        >
          <div className="px-3.5 sm:px-4 py-3 border-b border-[#1e293b] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] text-slate-400 whitespace-nowrap">Rows:</span>
                <div
                  role="group"
                  aria-label="Filter matrix rows by Ætt"
                  className="inline-flex items-center gap-0.5 p-0.5 rounded bg-[#0b0e14] border border-[#1e293b] overflow-x-auto max-w-full"
                >
                  {AXIS_FILTERS.map((f) => (
                    <button
                      key={`row-${f}`}
                      type="button"
                      onClick={() => setRowFilter(f)}
                      className={`min-h-[28px] px-2 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                        rowFilter === f
                          ? 'bg-[#1e293b] text-[#f1f5f9]'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {f === 'All' ? 'All 24' : f.replace("'s", '')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] text-slate-400 whitespace-nowrap">Cols:</span>
                <div
                  role="group"
                  aria-label="Filter matrix columns by Ætt"
                  className="inline-flex items-center gap-0.5 p-0.5 rounded bg-[#0b0e14] border border-[#1e293b] overflow-x-auto max-w-full"
                >
                  {AXIS_FILTERS.map((f) => (
                    <button
                      key={`col-${f}`}
                      type="button"
                      onClick={() => setColFilter(f)}
                      className={`min-h-[28px] px-2 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                        colFilter === f
                          ? 'bg-[#1e293b] text-[#f1f5f9]'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {f === 'All' ? 'All 24' : f.replace("'s", '')}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 ml-auto">
              <span className="font-mono text-[11px] tabular-nums text-slate-500">
                {rowRunes.length} × {colRunes.length}
              </span>
              <WindowControls
                windowLabel="Pairing matrix"
                isCollapsed={matrixCollapsed}
                onToggleCollapse={() => setMatrixCollapsed((c) => !c)}
                isExpanded={expandedZone === 'matrix'}
                onToggleExpand={() => {
                  setMatrixCollapsed(false);
                  setExpandedZone((z) => (z === 'matrix' ? null : 'matrix'));
                }}
                onMinimize={() => setMinimizedZones((p) => ({ ...p, matrix: true }))}
              />
            </div>
          </div>

          {!matrixCollapsed && (
          <div className="p-2.5 sm:p-3 overflow-x-auto thin-scroll">
            <table className="border-collapse mx-auto" role="grid" aria-label="Binary rune pairing grid">
              <thead>
                <tr>
                  <th className="p-1 text-[10px] font-mono text-slate-500 text-left align-bottom min-w-[64px]">
                    A \ B
                  </th>
                  {colRunes.map((col) => {
                    const isColActive = col.id === secondary.id;
                    return (
                      <th
                        key={`col-hdr-${col.id}`}
                        scope="col"
                        title={`${col.name} (${col.phonetic})`}
                        className={`p-0.5 text-center font-normal ${
                          isColActive ? 'text-[#f59e0b]' : 'text-slate-400'
                        }`}
                      >
                        <div className="flex flex-col items-center gap-0.5">
                          <RuneGlyph
                            rune={col}
                            strokeWidth={8}
                            className={isDenseMatrix ? 'w-3.5 h-5' : 'w-4 h-6'}
                          />
                          <span className="font-mono text-[9px] leading-none">
                            {col.name.slice(0, 3)}
                          </span>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rowRunes.map((row) => {
                  const isRowActive = row.id === primary.id;
                  return (
                    <tr key={`row-${row.id}`}>
                      <th
                        scope="row"
                        title={`${row.name} (${row.phonetic})`}
                        className={`pr-2 py-0.5 text-left font-normal ${
                          isRowActive ? 'text-[#22d3ee]' : 'text-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <RuneGlyph rune={row} strokeWidth={8} className="w-3.5 h-5 shrink-0" />
                          <span className="text-[11px] font-medium whitespace-nowrap">
                            {row.name}
                          </span>
                        </div>
                      </th>
                      {colRunes.map((col) => {
                        const key = `${row.id}::${col.id}`;
                        const isCurated = curatedKeys.has(key);
                        const isSelected = row.id === primary.id && col.id === secondary.id;
                        const isCrosshair = row.id === primary.id || col.id === secondary.id;
                        const dimmed = onlyHistoricalHighlight && !isCurated && !isSelected;
                        const phoneme = `${row.phonetic}${col.phonetic}`;

                        return (
                          <td key={key} className="p-[1.5px]">
                            <button
                              type="button"
                              onClick={() => handleSelectPair(row.id, col.id)}
                              title={`${row.name} + ${col.name} (${phoneme})${isCurated ? ' — Historical/Traditional Ligature' : ''}`}
                              aria-label={`Test ${row.name} plus ${col.name}`}
                              aria-selected={isSelected}
                              className={`relative flex items-center justify-center rounded-[3px] border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee] ${
                                isDenseMatrix ? 'w-[25px] h-[25px]' : 'w-11 h-11'
                              } ${
                                isSelected
                                  ? 'bg-[#22d3ee]/20 border-[#22d3ee] text-[#f1f5f9]'
                                  : isCurated
                                    ? 'bg-[#f59e0b]/12 border-[#f59e0b]/45 text-amber-100 hover:border-[#f59e0b]'
                                    : isCrosshair
                                      ? 'bg-[#172030] border-[#293548] text-slate-300 hover:border-[#22d3ee]'
                                      : 'bg-[#0e121a] border-[#182130] text-slate-500 hover:border-slate-500 hover:text-slate-200'
                              } ${dimmed ? 'opacity-25' : 'opacity-100'}`}
                            >
                              {isDenseMatrix ? (
                                <span className="font-mono text-[9px] leading-none">
                                  {phoneme.slice(0, 2)}
                                </span>
                              ) : (
                                <svg
                                  viewBox="0 0 100 160"
                                  className="w-6 h-8 overflow-visible"
                                  aria-hidden="true"
                                >
                                  <path
                                    d={row.pathData}
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={9}
                                    strokeLinecap="square"
                                    strokeLinejoin="miter"
                                    opacity={0.85}
                                  />
                                  <path
                                    d={col.pathData}
                                    fill="none"
                                    stroke={isCurated || isSelected ? '#22d3ee' : 'currentColor'}
                                    strokeWidth={8}
                                    strokeLinecap="square"
                                    strokeLinejoin="miter"
                                    opacity={0.85}
                                  />
                                </svg>
                              )}
                              {isCurated && (
                                <span
                                  aria-hidden="true"
                                  className="absolute top-[2px] right-[2px] w-1.5 h-1.5 rounded-full bg-[#f59e0b]"
                                />
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}
        </section>
        )}

        {/* Right Zone: Live Preview Stage & Historical Meaning Deck */}
        {!minimizedZones.preview && (
        <section
          aria-label="Binary ligature preview and traditional meaning"
          className={`${
            expandedZone === 'preview' || minimizedZones.matrix ? 'xl:col-span-12' : 'xl:col-span-5'
          } bg-[#111620] border border-[#1e293b] rounded-lg overflow-hidden min-w-0`}
        >
          {/* Top Pair Bar */}
          <div className="px-3.5 sm:px-4 py-3.5 border-b border-[#1e293b] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Layers className="w-4 h-4 text-[#22d3ee] shrink-0" aria-hidden="true" />
              <h2 className="font-display text-sm sm:text-base font-semibold text-[#f1f5f9] truncate">
                {primary.name} + {secondary.name}
              </h2>
              <span className="font-mono text-xs text-slate-400 shrink-0">
                “{analysis.ligaturePhonetic}”
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={handleSwap}
                title="Swap primary and secondary runes"
                className="min-h-[34px] sm:min-h-[36px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-300 hover:border-[#22d3ee] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                <span>Swap</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onLoadPairingInForge(
                    previewPlacedRunes,
                    `${primary.name} + ${secondary.name}`
                  )
                }
                className="min-h-[34px] sm:min-h-[36px] px-3 inline-flex items-center gap-1.5 text-xs font-semibold rounded-md bg-[#22d3ee] text-[#0b0e14] hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Load in Forge</span>
              </button>
              <WindowControls
                windowLabel="Ligature preview"
                isCollapsed={previewCollapsed}
                onToggleCollapse={() => setPreviewCollapsed((c) => !c)}
                isExpanded={expandedZone === 'preview'}
                onToggleExpand={() => {
                  setPreviewCollapsed(false);
                  setExpandedZone((z) => (z === 'preview' ? null : 'preview'));
                }}
                onMinimize={() => setMinimizedZones((p) => ({ ...p, preview: true }))}
              />
            </div>
          </div>

          {!previewCollapsed && (
          <div className="p-3.5 sm:p-4 space-y-4">
            {/* Fusion & Geometry Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Binary fusion layout mode"
                className="inline-flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#0b0e14] border border-[#1e293b] max-w-full"
              >
                {FUSION_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setFusionMode(m.id)}
                    className={`min-h-[32px] px-2.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      fusionMode === m.id
                        ? 'bg-[#1e293b] text-[#f1f5f9]'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                aria-pressed={showGeometry}
                onClick={() => setShowGeometry((v) => !v)}
                className={`min-h-[34px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  showGeometry
                    ? 'bg-[#22d3ee]/10 border-[#22d3ee]/50 text-[#22d3ee]'
                    : 'bg-[#0e121a] border-[#1e293b] text-slate-400 hover:text-slate-200'
                }`}
              >
                <Shapes className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Geometry</span>
              </button>
            </div>

            {/* Live Vector Preview Canvas */}
            <div className="relative aspect-square max-w-[360px] w-full mx-auto rounded-lg bg-[#0b0e14] border border-[#1e293b] overflow-hidden">
              <svg
                viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
                className="w-full h-full block"
                role="img"
                aria-label={`Binary ligature preview of ${primary.name} and ${secondary.name}`}
              >
                <g aria-hidden="true">
                  {gridLines.map((pos) => (
                    <g key={pos}>
                      <line
                        x1={pos}
                        y1={0}
                        x2={pos}
                        y2={CANVAS_SIZE}
                        stroke="#161f30"
                        strokeWidth={1}
                      />
                      <line
                        x1={0}
                        y1={pos}
                        x2={CANVAS_SIZE}
                        y2={pos}
                        stroke="#161f30"
                        strokeWidth={1}
                      />
                    </g>
                  ))}
                  <line
                    x1={CENTER_SPINE_X}
                    y1={0}
                    x2={CENTER_SPINE_X}
                    y2={CANVAS_SIZE}
                    stroke="#22d3ee"
                    strokeOpacity={0.28}
                    strokeWidth={1.5}
                    strokeDasharray="6 6"
                  />
                  <line
                    x1={0}
                    y1={CENTER_SPINE_X}
                    x2={CANVAS_SIZE}
                    y2={CENTER_SPINE_X}
                    stroke="#334155"
                    strokeOpacity={0.45}
                    strokeWidth={1}
                    strokeDasharray="4 6"
                  />
                </g>

                {/* Primary & Secondary Runes */}
                {previewPlacedRunes.map((placed, idx) => {
                  const def = RUNE_MAP[placed.runeId];
                  if (!def) return null;
                  return (
                    <g key={placed.uid} transform={buildTransformString(placed)}>
                      <path
                        d={def.pathData}
                        fill="none"
                        stroke={idx === 0 ? '#f1f5f9' : '#67e8f9'}
                        strokeWidth={6}
                        strokeLinecap="square"
                        strokeLinejoin="miter"
                        vectorEffect="non-scaling-stroke"
                        opacity={0.94}
                      />
                    </g>
                  );
                })}

                {/* Geometry overlay: shared staves & crossings */}
                {showGeometry && (
                  <g aria-hidden="true" className="pointer-events-none">
                    {geometry.sharedStaves.map((stave, idx) => (
                      <line
                        key={`stave-${idx}`}
                        x1={stave.x1}
                        y1={stave.y1}
                        x2={stave.x2}
                        y2={stave.y2}
                        stroke="#22d3ee"
                        strokeWidth={9}
                        strokeOpacity={0.26}
                        strokeLinecap="round"
                      />
                    ))}
                    {geometry.intersections.map((pt, idx) => (
                      <circle
                        key={`pt-${idx}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={5}
                        fill="#0b0e14"
                        stroke="#f59e0b"
                        strokeWidth={2}
                      />
                    ))}
                  </g>
                )}
              </svg>

              <div className="pointer-events-none absolute top-2.5 left-3 font-mono text-[11px] tabular-nums text-slate-400">
                {geometry.intersections.length} crossings · {geometry.sharedStaves.length} shared ·{' '}
                {geometry.closedRegionCount} loops
              </div>
              <div className="pointer-events-none absolute bottom-2.5 left-3 flex items-center gap-3 text-[11px]">
                <span className="text-[#f1f5f9]">1st: {primary.name}</span>
                <span className="text-[#67e8f9]">2nd: {secondary.name}</span>
              </div>
            </div>

            {/* Traditional & Historical Meaning Deck */}
            <div className="space-y-3 pt-2 border-t border-[#1e293b]">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p
                    className={`text-[11px] font-semibold ${
                      analysis.isHistorical ? 'text-[#f59e0b]' : 'text-[#22d3ee]'
                    }`}
                  >
                    {analysis.traditionTag}
                  </p>
                  <h3 className="font-display text-lg font-semibold text-[#f1f5f9]">
                    {analysis.title}
                  </h3>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-300">
                  Σ {analysis.gematriaSum} → {analysis.reduction.displayRoot} ({solfeggioTone.label})
                </span>
              </div>

              <div className="space-y-2 text-xs leading-relaxed">
                <div>
                  <p className="font-medium text-slate-400">Traditional Meaning</p>
                  <p className="text-slate-200 mt-0.5">{analysis.traditionalMeaning}</p>
                </div>
                <div>
                  <p className="font-medium text-slate-400 inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                    <span>Historical &amp; Epigraphic Basis</span>
                  </p>
                  <p className="text-slate-300 mt-0.5">{analysis.historicalBasis}</p>
                </div>
                <div>
                  <p className="font-medium text-slate-400">Structural Fusion</p>
                  <p className="text-slate-400 mt-0.5">{analysis.structuralNote}</p>
                </div>
              </div>

              {/* Dual Constituent Quick Comparison */}
              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#1e293b]">
                {[primary, secondary].map((r, i) => (
                  <div key={`${r.id}-${i}`} className="p-2.5 rounded-md bg-[#0e121a] border border-[#1e293b] space-y-1">
                    <div className="flex items-center gap-2">
                      <RuneGlyph
                        rune={r}
                        strokeWidth={7}
                        className={`w-4 h-6 shrink-0 ${i === 0 ? 'text-[#f1f5f9]' : 'text-[#67e8f9]'}`}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#f1f5f9] truncate">
                          {r.name}
                        </p>
                        <p className="font-mono text-[10px] text-slate-400">
                          #{r.order} · “{r.phonetic}”
                        </p>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">
                      {r.keywords}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          )}
        </section>
        )}
      </div>
    </main>
  );
}
