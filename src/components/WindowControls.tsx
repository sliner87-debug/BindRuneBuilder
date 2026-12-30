import {
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  Minus,
  RotateCcw,
  X,
} from 'lucide-react';

interface WindowControlsProps {
  windowLabel: string;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onMinimize?: () => void;
  onClose?: () => void;
}

/**
 * Unified Collapse / Expand / Minimize / Close controls shared across
 * inline workspace panels and floating drawers/modals.
 */
export function WindowControls({
  windowLabel,
  isCollapsed,
  onToggleCollapse,
  isExpanded,
  onToggleExpand,
  onMinimize,
  onClose,
}: WindowControlsProps) {
  return (
    <div className="inline-flex items-center gap-1 shrink-0">
      {onToggleCollapse && (
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? `Expand ${windowLabel}` : `Collapse ${windowLabel}`}
          title={isCollapsed ? 'Expand section' : 'Collapse section'}
          className="min-w-[34px] min-h-[34px] sm:min-w-[30px] sm:min-h-[30px] inline-flex items-center justify-center rounded bg-[#0e121a] border border-[#1e293b] text-slate-400 hover:border-[#22d3ee] hover:text-[#f1f5f9] transition-colors cursor-pointer"
        >
          {isCollapsed ? (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      )}

      {onToggleExpand && (
        <button
          type="button"
          onClick={onToggleExpand}
          aria-pressed={Boolean(isExpanded)}
          aria-label={isExpanded ? `Restore ${windowLabel} size` : `Expand ${windowLabel}`}
          title={isExpanded ? 'Restore default size' : 'Expand window'}
          className={`min-w-[34px] min-h-[34px] sm:min-w-[30px] sm:min-h-[30px] inline-flex items-center justify-center rounded border transition-colors cursor-pointer ${
            isExpanded
              ? 'bg-[#22d3ee]/15 border-[#22d3ee] text-[#22d3ee]'
              : 'bg-[#0e121a] border-[#1e293b] text-slate-400 hover:border-[#22d3ee] hover:text-[#f1f5f9]'
          }`}
        >
          {isExpanded ? (
            <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      )}

      {onMinimize && (
        <button
          type="button"
          onClick={onMinimize}
          aria-label={`Minimize ${windowLabel}`}
          title="Minimize window"
          className="min-w-[34px] min-h-[34px] sm:min-w-[30px] sm:min-h-[30px] inline-flex items-center justify-center rounded bg-[#0e121a] border border-[#1e293b] text-slate-400 hover:border-[#f59e0b] hover:text-[#f59e0b] transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${windowLabel}`}
          title="Close window"
          className="min-w-[34px] min-h-[34px] sm:min-w-[30px] sm:min-h-[30px] inline-flex items-center justify-center rounded bg-[#0e121a] border border-[#1e293b] text-slate-400 hover:border-rose-500/70 hover:text-rose-200 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export interface MinimizedWindowEntry {
  id: string;
  label: string;
  summary?: string;
  onRestore: () => void;
  onClose?: () => void;
}

export function MinimizedWindowsBar({
  items,
  onRestoreAll,
}: {
  items: MinimizedWindowEntry[];
  onRestoreAll?: () => void;
}) {
  if (items.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Minimized windows"
      className="bg-[#111620] border border-[#1e293b] rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2"
    >
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        <span className="text-[11px] font-medium text-slate-400 mr-1 whitespace-nowrap">
          Minimized:
        </span>
        {items.map((item) => (
          <div
            key={item.id}
            className="inline-flex items-center rounded-md bg-[#0e121a] border border-[#1e293b] overflow-hidden max-w-full"
          >
            <button
              type="button"
              onClick={item.onRestore}
              className="min-h-[34px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#f1f5f9] hover:text-[#22d3ee] transition-colors cursor-pointer min-w-0"
            >
              <Maximize2 className="w-3 h-3 text-[#22d3ee] shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
              {item.summary && (
                <span className="font-mono text-[10px] text-slate-400 hidden sm:inline whitespace-nowrap">
                  · {item.summary}
                </span>
              )}
            </button>
            {item.onClose && (
              <button
                type="button"
                onClick={item.onClose}
                aria-label={`Close ${item.label}`}
                className="min-w-[30px] min-h-[34px] inline-flex items-center justify-center border-l border-[#1e293b] text-slate-500 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
      </div>

      {onRestoreAll && items.length > 1 && (
        <button
          type="button"
          onClick={onRestoreAll}
          className="min-h-[34px] px-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-[#22d3ee] hover:border-[#22d3ee] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>Restore All</span>
        </button>
      )}
    </div>
  );
}
