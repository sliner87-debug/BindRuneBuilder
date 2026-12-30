import { useState } from 'react';
import { AlertTriangle, RotateCcw, RotateCw } from 'lucide-react';
import { RUNE_MAP } from '../data/elderFuthark';
import { isRuneMerkstave, normalizeAngle, type PlacedRune } from '../types/forge';
import { WindowControls } from './WindowControls';

interface CanvasTransformBarProps {
  selectedRune: PlacedRune | null;
  onUpdateRune: (uid: string, patch: Partial<PlacedRune>, commitHistory?: boolean) => void;
  onBeginBatch: () => void;
  onMinimize?: () => void;
}

export function CanvasTransformBar({
  selectedRune,
  onUpdateRune,
  onBeginBatch,
  onMinimize,
}: CanvasTransformBarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const def = selectedRune ? RUNE_MAP[selectedRune.runeId] : null;
  const merkstave =
    selectedRune && def
      ? isRuneMerkstave(selectedRune.rotation, def.isRotationallySymmetrical)
      : false;

  const handleRotateStep = (delta: number) => {
    if (!selectedRune) return;
    onUpdateRune(
      selectedRune.uid,
      { rotation: normalizeAngle(selectedRune.rotation + delta) },
      true
    );
  };

  const handleFlip180 = () => {
    if (!selectedRune) return;
    const norm = normalizeAngle(selectedRune.rotation);
    const next = Math.abs(norm - 180) <= 1 ? 0 : normalizeAngle(norm + 180);
    onUpdateRune(selectedRune.uid, { rotation: next }, true);
  };

  return (
    <div
      aria-label="Selected rune sizing and rotation"
      className={`${
        isExpanded ? 'max-w-none' : 'max-w-[600px]'
      } w-full mx-auto px-3.5 sm:px-4 py-3 rounded-lg bg-[#111620] border border-[#1e293b] space-y-3 transition-all`}
    >
      {/* Header row */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          {selectedRune && def ? (
            <>
              <span className="font-semibold text-[#f1f5f9] truncate">{def.name}</span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-slate-400 truncate hidden xs:inline sm:inline">
                Size &amp; Rotation
              </span>
              {merkstave && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#f59e0b] shrink-0">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Merkstave</span>
                </span>
              )}
              <span className="font-mono text-[11px] tabular-nums text-slate-400 shrink-0">
                {selectedRune.scale.toFixed(2)}× · {selectedRune.rotation}°
              </span>
            </>
          ) : (
            <span className="text-slate-500 truncate">
              Select a rune to resize or rotate
            </span>
          )}
        </div>

        <WindowControls
          windowLabel="Size and rotation bar"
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
        <div className="space-y-3">
          {/* Controls row: Scale slider + Rotate buttons */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-5">
            {/* Scale slider */}
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="grid-scale-slider" className="font-medium text-slate-300">
                  Size
                </label>
                <span
                  className={`font-mono tabular-nums ${
                    selectedRune ? 'text-[#22d3ee]' : 'text-slate-600'
                  }`}
                >
                  {selectedRune ? `${selectedRune.scale.toFixed(2)}×` : '—'}
                </span>
              </div>
              <input
                id="grid-scale-slider"
                type="range"
                min={0.5}
                max={2.5}
                step={0.05}
                disabled={!selectedRune}
                value={selectedRune ? selectedRune.scale : 1.35}
                onPointerDown={onBeginBatch}
                onChange={(e) => {
                  if (!selectedRune) return;
                  onUpdateRune(selectedRune.uid, { scale: Number(e.target.value) }, false);
                }}
                className="draft-slider disabled:opacity-35 disabled:cursor-not-allowed"
              />
              <div className="flex justify-between font-mono text-[10px] tabular-nums text-slate-600">
                <span>0.5×</span>
                <span>1.5×</span>
                <span>2.5×</span>
              </div>
            </div>

            {/* Rotate buttons */}
            <div className="grid grid-cols-3 gap-1.5 sm:w-[238px] shrink-0">
              <button
                type="button"
                disabled={!selectedRune}
                onClick={() => handleRotateStep(-15)}
                className="min-h-[42px] px-2 py-2 inline-flex items-center justify-center gap-1 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] hover:text-white disabled:opacity-35 disabled:hover:border-[#1e293b] disabled:hover:text-slate-200 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>−15°</span>
              </button>
              <button
                type="button"
                disabled={!selectedRune}
                onClick={() => handleRotateStep(15)}
                className="min-h-[42px] px-2 py-2 inline-flex items-center justify-center gap-1 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] hover:text-white disabled:opacity-35 disabled:hover:border-[#1e293b] disabled:hover:text-slate-200 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>+15°</span>
              </button>
              <button
                type="button"
                disabled={!selectedRune}
                onClick={handleFlip180}
                className={`min-h-[42px] px-2 py-2 inline-flex items-center justify-center text-xs font-medium rounded-md border disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap ${
                  merkstave
                    ? 'bg-[#f59e0b]/15 border-[#f59e0b] text-[#f59e0b]'
                    : 'bg-[#0e121a] border-[#1e293b] text-slate-200 hover:border-[#f59e0b] hover:text-amber-200 disabled:hover:border-[#1e293b] disabled:hover:text-slate-200'
                }`}
              >
                180° Flip
              </button>
            </div>
          </div>

          {/* Expanded direct angle presets */}
          {isExpanded && (
            <div className="pt-2.5 border-t border-[#1e293b] flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400">Cardinal Angles:</span>
              <div className="flex flex-wrap items-center gap-1">
                {[0, 45, 90, 180, 270].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    disabled={!selectedRune}
                    onClick={() =>
                      selectedRune &&
                      onUpdateRune(selectedRune.uid, { rotation: deg }, true)
                    }
                    className={`min-h-[32px] px-2.5 font-mono text-[11px] tabular-nums rounded border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                      selectedRune?.rotation === deg
                        ? 'bg-[#22d3ee]/15 border-[#22d3ee] text-[#22d3ee]'
                        : 'bg-[#0e121a] border-[#1e293b] text-slate-300 hover:border-[#22d3ee]'
                    }`}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
