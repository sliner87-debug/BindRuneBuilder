import { useEffect, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  Bookmark,
  BookMarked,
  BookText,
  ChevronDown,
  Circle,
  Crosshair,
  Download,
  FileCode2,
  FilePlus2,
  FolderArchive,
  Grid2x2,
  Image as ImageIcon,
  Link2,
  Maximize2,
  Moon,
  Redo2,
  Scale,
  Shapes,
  Trash2,
  Undo2,
  Volume2,
} from 'lucide-react';
import {
  COLORWAY_CONFIG,
  PRINT_PRESET_CONFIG,
  PRINT_PRESET_LIST,
} from '../lib/exportCanvas';
import type {
  ExportColorway,
  ExportPrintPresetId,
  ExportResolution,
  FrameConfig,
  FrameShape,
  StrokeCapMode,
} from '../types/forge';
import { WindowControls } from './WindowControls';

interface ForgeToolbarProps {
  strokeWidth: number;
  onStrokeWidthBegin: () => void;
  onStrokeWidthChange: (width: number) => void;
  strokeCap: StrokeCapMode;
  onStrokeCapChange: (cap: StrokeCapMode) => void;
  frame: FrameConfig;
  onFrameBegin: () => void;
  onFrameChange: (frame: FrameConfig) => void;
  onFrameShapeChange: (shape: FrameShape) => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  showGeometry: boolean;
  onToggleGeometry: () => void;
  showSymmetry: boolean;
  onToggleSymmetry: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  hasRunes: boolean;
  onAlignCenterSpine: () => void;
  onAlignBothCenters: () => void;
  onNormalizeScale: () => void;
  onClearCanvas: () => void;
  onNewWorkspace: () => void;
  exportColorway: ExportColorway;
  onExportColorwayChange: (c: ExportColorway) => void;
  exportResolution: ExportResolution;
  onExportResolutionChange: (r: ExportResolution) => void;
  printPreset: ExportPrintPresetId;
  onPrintPresetChange: (preset: ExportPrintPresetId) => void;
  showPrintGuides: boolean;
  onShowPrintGuidesChange: (v: boolean) => void;
  autoCrop: boolean;
  onAutoCropChange: (v: boolean) => void;
  cropPadding: number;
  onCropPaddingChange: (v: number) => void;
  onExportPng: () => void;
  onExportSvg: () => void;
  onExportPdf: () => void;
  onCopyShareLink: () => void;
  onExportProjectZip: () => void;
  onOpenTemplates: () => void;
  onOpenSaved: () => void;
  onOpenRitual: () => void;
  onSpeakReading: () => void;
  savedCount: number;
  onMinimize?: () => void;
}

const CAP_OPTIONS: { id: StrokeCapMode; label: string }[] = [
  { id: 'square', label: 'Square' },
  { id: 'round', label: 'Round' },
  { id: 'butt', label: 'Butt' },
];

const FRAME_SHAPES: { id: FrameShape; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'circle', label: 'Circle' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'octagon', label: 'Octagon' },
];

const COLORWAYS: ExportColorway[] = [
  'obsidian',
  'transparent-bone',
  'stencil-white',
  'transparent-ink',
];

const RESOLUTIONS: ExportResolution[] = [1024, 2048, 4096];

export function ForgeToolbar({
  strokeWidth,
  onStrokeWidthBegin,
  onStrokeWidthChange,
  strokeCap,
  onStrokeCapChange,
  frame,
  onFrameBegin,
  onFrameChange,
  onFrameShapeChange,
  showGrid,
  onToggleGrid,
  showGeometry,
  onToggleGeometry,
  showSymmetry,
  onToggleSymmetry,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  hasRunes,
  onAlignCenterSpine,
  onAlignBothCenters,
  onNormalizeScale,
  onClearCanvas,
  onNewWorkspace,
  exportColorway,
  onExportColorwayChange,
  exportResolution,
  onExportResolutionChange,
  printPreset,
  onPrintPresetChange,
  showPrintGuides,
  onShowPrintGuidesChange,
  autoCrop,
  onAutoCropChange,
  cropPadding,
  onCropPaddingChange,
  onExportPng,
  onExportSvg,
  onExportPdf,
  onCopyShareLink,
  onExportProjectZip,
  onOpenTemplates,
  onOpenSaved,
  onOpenRitual,
  onSpeakReading,
  savedCount,
  onMinimize,
}: ForgeToolbarProps) {
  const activePreset =
    PRINT_PRESET_CONFIG[printPreset] ?? PRINT_PRESET_CONFIG['custom-square'];
  const [exportOpen, setExportOpen] = useState(false);
  const [alignOpen, setAlignOpen] = useState(false);
  const [frameOpen, setFrameOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const alignMenuRef = useRef<HTMLDivElement | null>(null);
  const frameMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!exportOpen && !alignOpen && !frameOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (exportOpen && exportMenuRef.current && !exportMenuRef.current.contains(target)) {
        setExportOpen(false);
      }
      if (alignOpen && alignMenuRef.current && !alignMenuRef.current.contains(target)) {
        setAlignOpen(false);
      }
      if (frameOpen && frameMenuRef.current && !frameMenuRef.current.contains(target)) {
        setFrameOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExportOpen(false);
        setAlignOpen(false);
        setFrameOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [exportOpen, alignOpen, frameOpen]);

  return (
    <div className="bg-[#111620] border border-[#1e293b] rounded-lg px-3 py-2.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Left group: Undo/Redo + Stroke Width */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="min-w-[38px] min-h-[38px] sm:min-w-[40px] sm:min-h-[40px] inline-flex items-center justify-center rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-300 hover:border-[#22d3ee] hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Undo2 className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title="Redo (Ctrl+Shift+Z)"
              aria-label="Redo"
              className="min-w-[38px] min-h-[38px] sm:min-w-[40px] sm:min-h-[40px] inline-flex items-center justify-center rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-300 hover:border-[#22d3ee] hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Redo2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {!isCollapsed ? (
            <>
              <span className="hidden sm:block w-px h-6 bg-[#1e293b]" aria-hidden="true" />

              <div className="flex items-center gap-2 min-w-0">
                <label
                  htmlFor="global-stroke-slider"
                  className="text-xs font-medium text-slate-400 whitespace-nowrap"
                >
                  Stroke
                </label>
                <input
                  id="global-stroke-slider"
                  type="range"
                  min={2}
                  max={12}
                  step={0.5}
                  value={strokeWidth}
                  onPointerDown={onStrokeWidthBegin}
                  onChange={(e) => onStrokeWidthChange(Number(e.target.value))}
                  className="draft-slider w-20 sm:w-24"
                />
                <span className="font-mono text-xs tabular-nums text-slate-300 w-7 text-right">
                  {strokeWidth.toFixed(1)}
                </span>
              </div>
            </>
          ) : (
            <span className="text-xs text-slate-400 font-mono tabular-nums truncate">
              Toolbar collapsed · Stroke {strokeWidth.toFixed(1)}
            </span>
          )}
        </div>

        <WindowControls
          windowLabel="Forge toolbar"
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

      {/* Action tools row */}
      {!isCollapsed && (
      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#1e293b]/80">
        <button
          type="button"
          aria-pressed={showGrid}
          onClick={onToggleGrid}
          title="Toggle snap grid"
          className={`min-h-[38px] sm:min-h-[40px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            showGrid
              ? 'bg-[#22d3ee]/10 border-[#22d3ee]/50 text-[#22d3ee]'
              : 'bg-[#0e121a] border-[#1e293b] text-slate-400 hover:text-slate-200'
          }`}
        >
          <Grid2x2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className={isExpanded ? 'inline' : 'hidden sm:inline'}>Grid</span>
        </button>

        <button
          type="button"
          aria-pressed={showGeometry}
          onClick={onToggleGeometry}
          title="Toggle live vector intersections and shared-stave overlay"
          className={`min-h-[38px] sm:min-h-[40px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            showGeometry
              ? 'bg-[#22d3ee]/10 border-[#22d3ee]/50 text-[#22d3ee]'
              : 'bg-[#0e121a] border-[#1e293b] text-slate-400 hover:text-slate-200'
          }`}
        >
          <Shapes className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className={isExpanded ? 'inline' : 'hidden sm:inline'}>Geometry</span>
        </button>

        <button
          type="button"
          aria-pressed={showSymmetry}
          onClick={onToggleSymmetry}
          title="Highlight real-time bilateral symmetry imbalances across the central binding axis"
          className={`min-h-[38px] sm:min-h-[40px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            showSymmetry
              ? 'bg-[#22d3ee]/10 border-[#22d3ee]/50 text-[#22d3ee]'
              : 'bg-[#0e121a] border-[#1e293b] text-slate-400 hover:text-slate-200'
          }`}
        >
          <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className={isExpanded ? 'inline' : 'hidden sm:inline'}>Symmetry</span>
        </button>

        {/* Enclosing Frame Ring popover */}
        <div ref={frameMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setFrameOpen((v) => !v)}
            aria-expanded={frameOpen}
            title="Enclosing framing ring"
            className={`min-h-[40px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              frame.shape !== 'none'
                ? 'bg-[#22d3ee]/10 border-[#22d3ee]/50 text-[#22d3ee]'
                : 'bg-[#0e121a] border-[#1e293b] text-slate-300 hover:border-[#22d3ee]'
            }`}
          >
            <Circle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Frame</span>
            <ChevronDown className="w-3 h-3 opacity-75 shrink-0" aria-hidden="true" />
          </button>

          {frameOpen && (
            <div className="fixed left-3 right-3 sm:absolute sm:left-auto sm:right-0 mt-2 sm:w-60 rounded-lg bg-[#111620] border border-[#2d3c54] shadow-xl p-3 z-40 space-y-3">
              <div>
                <p className="text-[11px] font-medium text-slate-400 mb-1.5">
                  Enclosing Ring
                </p>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[#0b0e14] border border-[#1e293b]">
                  {FRAME_SHAPES.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onFrameShapeChange(opt.id)}
                      className={`min-h-[34px] text-xs font-medium rounded transition-colors cursor-pointer ${
                        frame.shape === opt.id
                          ? 'bg-[#1e293b] text-[#f1f5f9]'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {frame.shape !== 'none' && (
                <div className="space-y-1.5 pt-2 border-t border-[#1e293b]">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="frame-pad-slider" className="text-slate-400">
                      Ring Clearance
                    </label>
                    <span className="font-mono tabular-nums text-[#22d3ee]">
                      {frame.padding}px
                    </span>
                  </div>
                  <input
                    id="frame-pad-slider"
                    type="range"
                    min={8}
                    max={48}
                    step={2}
                    value={frame.padding}
                    onPointerDown={onFrameBegin}
                    onChange={(e) =>
                      onFrameChange({ ...frame, padding: Number(e.target.value) })
                    }
                    className="draft-slider"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Align dropdown */}
        <div ref={alignMenuRef} className="relative">
          <div className="flex items-stretch">
            <button
              type="button"
              disabled={!hasRunes}
              onClick={onAlignCenterSpine}
              title="Align all runes to the vertical center spine (x=0)"
              className="min-h-[40px] pl-2.5 pr-2 inline-flex items-center gap-1.5 text-xs font-medium rounded-l-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <AlignCenterHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Align to Spine</span>
              <span className="md:hidden">Spine</span>
            </button>
            <button
              type="button"
              disabled={!hasRunes}
              onClick={() => setAlignOpen((v) => !v)}
              aria-expanded={alignOpen}
              aria-label="More alignment options"
              className="min-h-[40px] px-2 inline-flex items-center justify-center rounded-r-md bg-[#0e121a] border border-l-0 border-[#1e293b] text-slate-400 hover:border-[#22d3ee] hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
            >
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {alignOpen && (
            <div className="fixed left-3 right-3 sm:absolute sm:left-auto sm:right-0 mt-2 sm:w-56 rounded-lg bg-[#111620] border border-[#2d3c54] shadow-xl p-1.5 z-40 space-y-1">
              <button
                type="button"
                onClick={() => {
                  onAlignCenterSpine();
                  setAlignOpen(false);
                }}
                className="w-full min-h-[38px] px-2.5 inline-flex items-center gap-2 text-xs font-medium rounded-md text-slate-200 hover:bg-[#1e293b] transition-colors cursor-pointer"
              >
                <AlignCenterHorizontal className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                <span>Align X to Center Spine</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onAlignBothCenters();
                  setAlignOpen(false);
                }}
                className="w-full min-h-[38px] px-2.5 inline-flex items-center gap-2 text-xs font-medium rounded-md text-slate-200 hover:bg-[#1e293b] transition-colors cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                <span>Center All (X &amp; Y)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onNormalizeScale();
                  setAlignOpen(false);
                }}
                className="w-full min-h-[38px] px-2.5 inline-flex items-center gap-2 text-xs font-medium rounded-md text-slate-200 hover:bg-[#1e293b] transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                <span>Normalize All Heights</span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={!hasRunes}
          onClick={onClearCanvas}
          title="Clear canvas"
          className="min-h-[40px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-300 hover:border-rose-500/60 hover:text-rose-200 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden xl:inline">Clear</span>
        </button>

        <button
          type="button"
          onClick={onNewWorkspace}
          title="Start a blank new workspace (resets canvas, frame, intention, and analysis)"
          className="min-h-[40px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-3.5 h-3.5 text-[#22d3ee] shrink-0" aria-hidden="true" />
          <span>New Workspace</span>
        </button>

        <button
          type="button"
          onClick={onOpenTemplates}
          title="Browse legendary historical bind-rune templates"
          className="min-h-[40px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <BookMarked className="w-3.5 h-3.5 text-[#22d3ee] shrink-0" aria-hidden="true" />
          <span>Templates</span>
        </button>

        <button
          type="button"
          onClick={onOpenSaved}
          className="min-h-[40px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Bookmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Saved</span>
          {savedCount > 0 && (
            <span className="font-mono text-[11px] tabular-nums text-slate-400">
              {savedCount}
            </span>
          )}
        </button>

        <button
          type="button"
          disabled={!hasRunes}
          onClick={onOpenRitual}
          title="Open talisman ritual, planetary hour, and lunar cycle generator"
          className="min-h-[40px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Moon className="w-3.5 h-3.5 text-[#22d3ee] shrink-0" aria-hidden="true" />
          <span>Ritual</span>
        </button>

        <button
          type="button"
          disabled={!hasRunes}
          onClick={onSpeakReading}
          title="Hear a spoken Wyrd-Weaver reading of the active bind-rune"
          className="min-h-[40px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Volume2 className="w-3.5 h-3.5 text-[#22d3ee] shrink-0" aria-hidden="true" />
          <span>Wyrd Voice</span>
        </button>

        {/* Print-Ready Export Studio popover */}
        <div ref={exportMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setExportOpen((v) => !v)}
            aria-expanded={exportOpen}
            className="min-h-[40px] px-3 inline-flex items-center gap-1.5 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-[#f1f5f9] hover:border-[#22d3ee] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Export</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          </button>

          {exportOpen && (
            <div className="fixed left-3 right-3 sm:absolute sm:left-auto sm:right-0 mt-2 sm:w-80 max-h-[78vh] overflow-y-auto thin-scroll rounded-lg bg-[#111620] border border-[#2d3c54] shadow-xl p-3.5 z-40 space-y-3.5">
              {/* Talisman Print Size Preset */}
              <div>
                <div className="flex items-center justify-between mb-1.5 gap-2">
                  <label
                    htmlFor="print-preset-select"
                    className="text-[11px] font-medium text-slate-400"
                  >
                    Talisman Print Size
                  </label>
                  <span className="font-mono text-[10px] text-[#22d3ee] tabular-nums">
                    {activePreset.dimensionsLabel}
                  </span>
                </div>
                <select
                  id="print-preset-select"
                  value={printPreset}
                  onChange={(e) =>
                    onPrintPresetChange(e.target.value as ExportPrintPresetId)
                  }
                  className="w-full min-h-[38px] px-2.5 text-xs font-medium rounded-md bg-[#0b0e14] border border-[#1e293b] text-[#f1f5f9] focus:outline-none focus:border-[#22d3ee] cursor-pointer"
                >
                  {PRINT_PRESET_LIST.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.label} · {preset.dimensionsLabel}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-400 leading-snug">
                  {activePreset.note}
                </p>

                {activePreset.guideShape !== 'none' && (
                  <div className="mt-2 flex items-center justify-between gap-2 pt-2 border-t border-[#1e293b]/70">
                    <span className="text-xs text-slate-300">
                      {activePreset.guideShape === 'circle'
                        ? 'Cut-Ring Guide (40mm Ø)'
                        : 'Print Safe Margin Guide'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={showPrintGuides}
                      onClick={() => onShowPrintGuidesChange(!showPrintGuides)}
                      className={`min-w-[44px] min-h-[26px] px-1 rounded-full border transition-colors cursor-pointer flex items-center ${
                        showPrintGuides
                          ? 'bg-[#22d3ee]/20 border-[#22d3ee] justify-end'
                          : 'bg-[#0b0e14] border-[#2d3c54] justify-start'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full transition-colors ${
                          showPrintGuides ? 'bg-[#22d3ee]' : 'bg-slate-500'
                        }`}
                      />
                    </button>
                  </div>
                )}
              </div>

              {/* Stroke Cap */}
              <div>
                <p className="text-[11px] font-medium text-slate-400 mb-1.5">
                  Stroke Cap
                </p>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-md bg-[#0b0e14] border border-[#1e293b]">
                  {CAP_OPTIONS.map((cap) => (
                    <button
                      key={cap.id}
                      type="button"
                      onClick={() => onStrokeCapChange(cap.id)}
                      className={`min-h-[32px] text-xs font-medium rounded transition-colors cursor-pointer ${
                        strokeCap === cap.id
                          ? 'bg-[#1e293b] text-[#f1f5f9]'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {cap.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4 Colorway Presets */}
              <div>
                <p className="text-[11px] font-medium text-slate-400 mb-1.5">
                  Colorway Preset
                </p>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[#0b0e14] border border-[#1e293b]">
                  {COLORWAYS.map((cw) => {
                    const cfg = COLORWAY_CONFIG[cw];
                    const active = exportColorway === cw;
                    return (
                      <button
                        key={cw}
                        type="button"
                        onClick={() => onExportColorwayChange(cw)}
                        className={`min-h-[36px] px-2 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer text-left truncate ${
                          active
                            ? 'bg-[#1e293b] text-[#f1f5f9]'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {cfg.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* PNG Resolution (for Custom Square) or Fixed Physical Print Output */}
              {printPreset === 'custom-square' ? (
                <div>
                  <p className="text-[11px] font-medium text-slate-400 mb-1.5">
                    PNG Resolution
                  </p>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-md bg-[#0b0e14] border border-[#1e293b]">
                    {RESOLUTIONS.map((res) => (
                      <button
                        key={res}
                        type="button"
                        onClick={() => onExportResolutionChange(res)}
                        className={`min-h-[32px] font-mono text-[11px] tabular-nums rounded transition-colors cursor-pointer ${
                          exportResolution === res
                            ? 'bg-[#1e293b] text-[#22d3ee]'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {res}px
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="px-2.5 py-2 rounded-md bg-[#0b0e14] border border-[#1e293b] flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">Print Target</span>
                  <span className="font-mono text-[11px] tabular-nums text-[#22d3ee]">
                    {activePreset.pixelSummary}
                  </span>
                </div>
              )}

              {/* Auto-Crop & Padding */}
              <div className="space-y-2 pt-2 border-t border-[#1e293b]">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-300">Auto-Crop to Artwork</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoCrop}
                    onClick={() => onAutoCropChange(!autoCrop)}
                    className={`min-w-[44px] min-h-[26px] px-1 rounded-full border transition-colors cursor-pointer flex items-center ${
                      autoCrop
                        ? 'bg-[#22d3ee]/20 border-[#22d3ee] justify-end'
                        : 'bg-[#0b0e14] border-[#2d3c54] justify-start'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full transition-colors ${
                        autoCrop ? 'bg-[#22d3ee]' : 'bg-slate-500'
                      }`}
                    />
                  </button>
                </div>

                {autoCrop && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <label htmlFor="crop-pad-slider" className="text-slate-400">
                        Crop Margin
                      </label>
                      <span className="font-mono tabular-nums text-slate-300">
                        {cropPadding}px
                      </span>
                    </div>
                    <input
                      id="crop-pad-slider"
                      type="range"
                      min={12}
                      max={64}
                      step={4}
                      value={cropPadding}
                      onChange={(e) => onCropPaddingChange(Number(e.target.value))}
                      className="draft-slider"
                    />
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="space-y-1.5 pt-2 border-t border-[#1e293b]">
                <button
                  type="button"
                  disabled={!hasRunes}
                  onClick={() => {
                    onExportPng();
                    setExportOpen(false);
                  }}
                  className="w-full min-h-[40px] px-3 inline-flex items-center justify-between text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-[#f1f5f9] hover:border-[#22d3ee] disabled:opacity-40 disabled:hover:border-[#1e293b] disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <ImageIcon className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                    Export PNG
                  </span>
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                    {printPreset === 'custom-square'
                      ? `${exportResolution}px`
                      : `${activePreset.pngWidth}×${activePreset.pngHeight}`}{' '}
                    · {COLORWAY_CONFIG[exportColorway].shortNote}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!hasRunes}
                  onClick={() => {
                    onExportSvg();
                    setExportOpen(false);
                  }}
                  className="w-full min-h-[40px] px-3 inline-flex items-center justify-between text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-[#f1f5f9] hover:border-[#22d3ee] disabled:opacity-40 disabled:hover:border-[#1e293b] disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <FileCode2 className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                    Export Clean SVG
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {activePreset.mmWidth && activePreset.mmHeight
                      ? `${activePreset.mmWidth}×${activePreset.mmHeight}mm`
                      : 'baked stroke'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!hasRunes}
                  onClick={() => {
                    onExportPdf();
                    setExportOpen(false);
                  }}
                  className="w-full min-h-[40px] px-3 inline-flex items-center justify-between text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-[#f1f5f9] hover:border-[#22d3ee] disabled:opacity-40 disabled:hover:border-[#1e293b] disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <BookText className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                    Export Grimoire PDF
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    Norse folio
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!hasRunes}
                  onClick={() => {
                    onCopyShareLink();
                    setExportOpen(false);
                  }}
                  className="w-full min-h-[40px] px-3 inline-flex items-center justify-between text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-[#f1f5f9] hover:border-[#22d3ee] disabled:opacity-40 disabled:hover:border-[#1e293b] disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Link2 className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                    Copy Share Link
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">#url</span>
                </button>

                <div className="pt-1.5 mt-1.5 border-t border-[#1e293b]">
                  <button
                    type="button"
                    onClick={() => {
                      onExportProjectZip();
                      setExportOpen(false);
                    }}
                    className="w-full min-h-[40px] px-3 inline-flex items-center justify-between text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-[#f1f5f9] hover:border-[#22d3ee] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <FolderArchive className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                      Download Project (.zip)
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      full source
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
