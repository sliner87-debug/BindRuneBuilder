import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sigma, SlidersHorizontal } from 'lucide-react';
import { RUNE_MAP, type RuneDefinition } from './data/elderFuthark';
import {
  PROVIDER_CATALOG,
  type AssistantBlueprint,
  type BindRuneAnalysis,
  type ModelOption,
  type PlacedRunePayload,
  type ProviderId,
  type ProviderStatusMap,
  type SuggestedRefinement,
} from './shared/providers';
import {
  CENTER_SPINE_X,
  computeCompositionHash,
  GRID_STEP,
  isRuneMerkstave,
  MAX_RUNES,
  snapToGrid,
  type AnalysisHistoryEntry,
  type ExportColorway,
  type ExportPrintPresetId,
  type ExportResolution,
  type ForgeTab,
  type FrameConfig,
  type PlacedRune,
  type SavedDraft,
  type StrokeCapMode,
  type WorkspaceSnapshot,
} from './types/forge';
import {
  downloadPngFile,
  downloadSvgFile,
  PRINT_PRESET_CONFIG,
  renderCleanPng,
  triggerFileDownload,
  type ExportOptions,
} from './lib/exportCanvas';
import {
  analyzeBilateralSymmetry,
  analyzeGeometry,
  toGeometryPayload,
} from './lib/geometry';
import { analyzeGematria, type GematriaSystem } from './lib/gematria';
import { generateGrimoirePdf } from './lib/grimoirePdf';
import { decodeShareHash, encodeShareUrl } from './lib/shareUrl';
import { getSolfeggioToneForRoot } from './lib/solfeggio';
import type { LegendaryTemplate } from './lib/legendaryTemplates';
import type { RuneSuggestion } from './lib/suggestions';
import {
  loadActiveWorkspace,
  loadDrafts,
  loadHistory,
  persistDrafts,
  persistHistory,
  saveActiveWorkspace,
} from './lib/storage';
import { TopBar } from './components/TopBar';
import { RuneLibraryPanel } from './components/RuneLibraryPanel';
import { ForgeToolbar } from './components/ForgeToolbar';
import { ForgeCanvas, type ConvergenceSignal } from './components/ForgeCanvas';
import { CanvasTransformBar } from './components/CanvasTransformBar';
import { InspectorPanel } from './components/InspectorPanel';
import { AnalysisDrawer } from './components/AnalysisDrawer';
import { SavedDrawer } from './components/SavedDrawer';
import { RuneMeaningsView } from './components/RuneMeaningsView';
import { LigatureMatrixView } from './components/LigatureMatrixView';
import { AssistantView } from './components/AssistantView';
import { GematriaPanel } from './components/GematriaPanel';
import { SuggestionBox } from './components/SuggestionBox';
import { SymmetryCheckerBar } from './components/SymmetryCheckerBar';
import { TalismanRitualModal } from './components/TalismanRitualModal';
import { TemplatesModal } from './components/TemplatesModal';
import { WyrdReadingPanel } from './components/WyrdReadingPanel';
import {
  MinimizedWindowsBar,
  WindowControls,
  type MinimizedWindowEntry,
} from './components/WindowControls';

const STARTER_RUNES: PlacedRune[] = [
  {
    uid: 'starter-algiz',
    runeId: 'algiz',
    x: CENTER_SPINE_X,
    y: 220,
    scale: 1.35,
    rotation: 0,
    flippedX: false,
    flippedY: false,
  },
  {
    uid: 'starter-othala',
    runeId: 'othala',
    x: CENTER_SPINE_X,
    y: 340,
    scale: 1.35,
    rotation: 0,
    flippedX: false,
    flippedY: false,
  },
];

const DEFAULT_FRAME: FrameConfig = { shape: 'none', padding: 24 };
const MAX_HISTORY = 40;

interface ToastState {
  message: string;
  undoAction?: () => void;
}

function makeUid(): string {
  return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function cloneSnapshot(
  runes: PlacedRune[],
  strokeWidth: number,
  strokeCap: StrokeCapMode,
  frame: FrameConfig,
  intention: string
): WorkspaceSnapshot {
  return {
    runes: runes.map((r) => ({
      ...r,
      notes: r.notes ? { ...r.notes } : undefined,
    })),
    strokeWidth,
    strokeCap,
    frame: { ...frame },
    intention,
  };
}

export default function App() {
  const initialWorkspace = useMemo(() => {
    const shared = decodeShareHash(window.location.hash);
    if (shared) return shared;
    return loadActiveWorkspace();
  }, []);

  const [activeTab, setActiveTab] = useState<ForgeTab>('forge');
  const [runes, setRunes] = useState<PlacedRune[]>(
    () => initialWorkspace?.runes ?? STARTER_RUNES
  );
  const [selectedUid, setSelectedUid] = useState<string | null>(
    () => initialWorkspace?.runes[0]?.uid ?? STARTER_RUNES[0].uid
  );
  const [hoveredUid, setHoveredUid] = useState<string | null>(null);
  const [previewRuneId, setPreviewRuneId] = useState<string | null>(null);
  const [strokeWidth, setStrokeWidth] = useState<number>(
    () => initialWorkspace?.strokeWidth ?? 5
  );
  const [strokeCap, setStrokeCap] = useState<StrokeCapMode>(
    () => initialWorkspace?.strokeCap ?? 'square'
  );
  const [frame, setFrame] = useState<FrameConfig>(
    () => initialWorkspace?.frame ?? DEFAULT_FRAME
  );
  const [intention, setIntention] = useState<string>(
    () => initialWorkspace?.intention ?? ''
  );

  const [showGrid, setShowGrid] = useState(true);
  const [showGeometry, setShowGeometry] = useState(false);
  const [showSymmetry, setShowSymmetry] = useState(false);
  const [gematriaSystem, setGematriaSystem] = useState<GematriaSystem>('ordinal');

  // Print-Ready Export Studio settings
  const [exportColorway, setExportColorway] = useState<ExportColorway>('obsidian');
  const [exportResolution, setExportResolution] = useState<ExportResolution>(1024);
  const [printPreset, setPrintPreset] = useState<ExportPrintPresetId>('custom-square');
  const [showPrintGuides, setShowPrintGuides] = useState(true);
  const [autoCrop, setAutoCrop] = useState(false);
  const [cropPadding, setCropPadding] = useState(28);

  // Full undo / redo history snapshots
  const [past, setPast] = useState<WorkspaceSnapshot[]>([]);
  const [future, setFuture] = useState<WorkspaceSnapshot[]>([]);
  const batchStartRef = useRef<WorkspaceSnapshot | null>(null);

  // Local saved drafts & analysis history
  const [drafts, setDrafts] = useState<SavedDraft[]>(() => loadDrafts());
  const [analysisHistory, setAnalysisHistory] = useState<AnalysisHistoryEntry[]>(() =>
    loadHistory()
  );

  // Provider / live model discovery state
  const [provider, setProvider] = useState<ProviderId>('gemini');
  const [model, setModel] = useState<string>(PROVIDER_CATALOG[0].models[0].id);
  const [modelsByProvider, setModelsByProvider] = useState<Record<ProviderId, ModelOption[]>>({
    gemini: PROVIDER_CATALOG[0].models,
    huggingface: PROVIDER_CATALOG[1].models,
    openrouter: PROVIDER_CATALOG[2].models,
  });
  const [loadingModelsFor, setLoadingModelsFor] = useState<ProviderId | null>(null);
  const discoveredProvidersRef = useRef<Set<ProviderId>>(new Set(['gemini']));
  const [providerStatus, setProviderStatus] = useState<ProviderStatusMap | null>(null);

  // Drawers, modals, window state, & particle convergence state
  const [isAnalysisOpen, setIsAnalysisOpen] = useState(false);
  const [isSavedOpen, setIsSavedOpen] = useState(false);
  const [isRitualOpen, setIsRitualOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [canvasCollapsed, setCanvasCollapsed] = useState(false);
  const [canvasExpanded, setCanvasExpanded] = useState(false);
  const [minimizedPanels, setMinimizedPanels] = useState<{
    toolbar?: boolean;
    library?: boolean;
    canvas?: boolean;
    symmetry?: boolean;
    transform?: boolean;
    suggestion?: boolean;
    wyrdReading?: boolean;
    inspector?: boolean;
    gematria?: boolean;
  }>({});
  const [wyrdTriggerSeq, setWyrdTriggerSeq] = useState(0);
  const [minimizedModals, setMinimizedModals] = useState<{
    analysis?: boolean;
    saved?: boolean;
    ritual?: boolean;
    templates?: boolean;
  }>({});
  const [convergenceSignal, setConvergenceSignal] = useState<ConvergenceSignal | null>(
    null
  );
  const convergenceSeqRef = useRef(0);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<BindRuneAnalysis | null>(null);
  const [lastAnalyzedHash, setLastAnalyzedHash] = useState<string | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [previewRefinements, setPreviewRefinements] = useState<
    SuggestedRefinement[] | null
  >(null);
  const [highlightedPhantomRune, setHighlightedPhantomRune] = useState<string | null>(
    null
  );

  // Transient feedback toast (with optional one-click Undo)
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, undoAction?: () => void) => {
    setToast({ message, undoAction });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(
      () => setToast(null),
      undoAction ? 5000 : 2600
    );
  }, []);

  const triggerConvergence = useCallback((mode: 'combine' | 'symmetry') => {
    convergenceSeqRef.current += 1;
    const seq = convergenceSeqRef.current;
    // Defer one frame so geometry/runes refs reflect the updated layout
    window.requestAnimationFrame(() => {
      setConvergenceSignal({ seq, mode });
    });
  }, []);

  // Client-side vector geometry, bilateral symmetry & Runic Gematria engines
  const geometry = useMemo(() => analyzeGeometry(runes, frame), [runes, frame]);
  const symmetry = useMemo(
    () => analyzeBilateralSymmetry(geometry, runes, CENTER_SPINE_X),
    [geometry, runes]
  );
  const gematria = useMemo(
    () => analyzeGematria(runes, gematriaSystem),
    [runes, gematriaSystem]
  );

  // Fetch boolean-only server provider availability
  useEffect(() => {
    let active = true;
    fetch('/api/providers')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { providers?: ProviderStatusMap } | null) => {
        if (active && data?.providers) {
          setProviderStatus(data.providers);
        }
      })
      .catch(() => {
        // Silent status check failure
      });
    return () => {
      active = false;
    };
  }, []);

  // Persist active workspace to localStorage
  useEffect(() => {
    saveActiveWorkspace(runes, strokeWidth, strokeCap, frame, intention);
  }, [runes, strokeWidth, strokeCap, frame, intention]);

  const currentSnapshot = useCallback(
    () => cloneSnapshot(runes, strokeWidth, strokeCap, frame, intention),
    [runes, strokeWidth, strokeCap, frame, intention]
  );

  const applySnapshot = useCallback((snap: WorkspaceSnapshot) => {
    setRunes(
      snap.runes.map((r) => ({
        ...r,
        notes: r.notes ? { ...r.notes } : undefined,
      }))
    );
    setStrokeWidth(snap.strokeWidth);
    setStrokeCap(snap.strokeCap);
    setFrame({ ...snap.frame });
    setIntention(snap.intention);
    setPreviewRefinements(null);
    setHighlightedPhantomRune(null);
    setSelectedUid((curr) =>
      curr && snap.runes.some((r) => r.uid === curr)
        ? curr
        : snap.runes[snap.runes.length - 1]?.uid ?? null
    );
  }, []);

  const pushUndoSnapshot = useCallback((snapshot: WorkspaceSnapshot) => {
    setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snapshot]);
    setFuture([]);
  }, []);

  const handleBeginBatch = useCallback(() => {
    if (!batchStartRef.current) {
      batchStartRef.current = currentSnapshot();
    }
  }, [currentSnapshot]);

  const handleCommitBatch = useCallback(() => {
    if (batchStartRef.current) {
      pushUndoSnapshot(batchStartRef.current);
      batchStartRef.current = null;
    }
  }, [pushUndoSnapshot]);

  useEffect(() => {
    const onGlobalUp = () => {
      if (batchStartRef.current) {
        pushUndoSnapshot(batchStartRef.current);
        batchStartRef.current = null;
      }
    };
    window.addEventListener('pointerup', onGlobalUp);
    return () => window.removeEventListener('pointerup', onGlobalUp);
  }, [pushUndoSnapshot]);

  const handleUndo = useCallback(() => {
    setPast((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setFuture((fut) => [currentSnapshot(), ...fut.slice(0, MAX_HISTORY - 1)]);
      applySnapshot(previous);
      return prev.slice(0, -1);
    });
  }, [currentSnapshot, applySnapshot]);

  const handleRedo = useCallback(() => {
    setFuture((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0];
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), currentSnapshot()]);
      applySnapshot(next);
      return prev.slice(1);
    });
  }, [currentSnapshot, applySnapshot]);

  const handleStrokeCapChange = useCallback(
    (nextCap: StrokeCapMode) => {
      if (nextCap === strokeCap) return;
      pushUndoSnapshot(currentSnapshot());
      setStrokeCap(nextCap);
    },
    [strokeCap, pushUndoSnapshot, currentSnapshot]
  );

  const handleFrameShapeChange = useCallback(
    (nextShape: FrameConfig['shape']) => {
      if (nextShape === frame.shape) return;
      pushUndoSnapshot(currentSnapshot());
      setFrame((prev) => ({ ...prev, shape: nextShape }));
      if (nextShape !== 'none') {
        triggerConvergence('symmetry');
      }
    },
    [frame.shape, pushUndoSnapshot, currentSnapshot, triggerConvergence]
  );

  const handleAddRune = useCallback(
    (rune: RuneDefinition, switchToForge: boolean = false) => {
      if (runes.length >= MAX_RUNES) {
        showToast(`Canvas limit reached (${MAX_RUNES} / ${MAX_RUNES}).`);
        return;
      }
      const hadExistingVisible = runes.some((r) => !r.hidden);
      const offsetY = snapToGrid(CENTER_SPINE_X + ((runes.length % 3) - 1) * GRID_STEP);
      const newRune: PlacedRune = {
        uid: makeUid(),
        runeId: rune.id,
        x: CENTER_SPINE_X,
        y: runes.length === 0 ? CENTER_SPINE_X : offsetY,
        scale: 1.35,
        rotation: 0,
        flippedX: false,
        flippedY: false,
      };
      pushUndoSnapshot(currentSnapshot());
      setRunes((prev) => [...prev, newRune]);
      setSelectedUid(newRune.uid);
      if (switchToForge) setActiveTab('forge');
      if (hadExistingVisible) {
        triggerConvergence('combine');
      }
      showToast(`Added ${rune.name} to Forge`);
    },
    [runes, pushUndoSnapshot, currentSnapshot, showToast, triggerConvergence]
  );

  const handleUpdateRuneLive = useCallback((uid: string, patch: Partial<PlacedRune>) => {
    setRunes((prev) => prev.map((r) => (r.uid === uid ? { ...r, ...patch } : r)));
  }, []);

  const handleUpdateRune = useCallback(
    (uid: string, patch: Partial<PlacedRune>, commitHistory: boolean = false) => {
      if (commitHistory) {
        pushUndoSnapshot(currentSnapshot());
      }
      setRunes((prev) => prev.map((r) => (r.uid === uid ? { ...r, ...patch } : r)));
      if (
        commitHistory &&
        (patch.flippedX !== undefined ||
          patch.flippedY !== undefined ||
          patch.rotation !== undefined)
      ) {
        triggerConvergence('symmetry');
      }
    },
    [pushUndoSnapshot, currentSnapshot, triggerConvergence]
  );

  const handleToggleHidden = useCallback(
    (uid: string) => {
      const target = runes.find((r) => r.uid === uid);
      const willReveal = Boolean(target?.hidden);
      const currentVisible = runes.filter((r) => !r.hidden).length;
      pushUndoSnapshot(currentSnapshot());
      setRunes((prev) =>
        prev.map((r) => (r.uid === uid ? { ...r, hidden: !r.hidden } : r))
      );
      if (willReveal && currentVisible >= 1) {
        triggerConvergence('combine');
      }
    },
    [runes, pushUndoSnapshot, currentSnapshot, triggerConvergence]
  );

  const handleMoveLayer = useCallback(
    (uid: string, direction: 'up' | 'down') => {
      const idx = runes.findIndex((r) => r.uid === uid);
      if (idx === -1) return;
      const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
      if (targetIdx < 0 || targetIdx >= runes.length) return;
      pushUndoSnapshot(currentSnapshot());
      const next = [...runes];
      const [item] = next.splice(idx, 1);
      next.splice(targetIdx, 0, item);
      setRunes(next);
    },
    [runes, pushUndoSnapshot, currentSnapshot]
  );

  const handleRemoveRune = useCallback(
    (uid: string) => {
      pushUndoSnapshot(currentSnapshot());
      setRunes((prev) => {
        const next = prev.filter((r) => r.uid !== uid);
        if (selectedUid === uid) {
          setSelectedUid(next[next.length - 1]?.uid ?? null);
        }
        return next;
      });
    },
    [selectedUid, pushUndoSnapshot, currentSnapshot]
  );

  const handleAlignCenterSpine = useCallback(() => {
    if (runes.length === 0) return;
    pushUndoSnapshot(currentSnapshot());
    setRunes((prev) => prev.map((r) => ({ ...r, x: CENTER_SPINE_X })));
    triggerConvergence('symmetry');
    showToast('Aligned all runes to center spine (x=0)');
  }, [runes.length, pushUndoSnapshot, currentSnapshot, triggerConvergence, showToast]);

  const handleAlignBothCenters = useCallback(() => {
    if (runes.length === 0) return;
    pushUndoSnapshot(currentSnapshot());
    setRunes((prev) =>
      prev.map((r) => ({ ...r, x: CENTER_SPINE_X, y: CENTER_SPINE_X }))
    );
    triggerConvergence('symmetry');
    showToast('Centered all runes on X & Y');
  }, [runes.length, pushUndoSnapshot, currentSnapshot, triggerConvergence, showToast]);

  const handleNormalizeScale = useCallback(() => {
    if (runes.length === 0) return;
    const targetScale =
      runes.find((r) => r.uid === selectedUid)?.scale ?? 1.35;
    pushUndoSnapshot(currentSnapshot());
    setRunes((prev) => prev.map((r) => ({ ...r, scale: targetScale })));
    triggerConvergence('symmetry');
    showToast(`Normalized all rune heights to ${targetScale.toFixed(2)}×`);
  }, [
    runes,
    selectedUid,
    pushUndoSnapshot,
    currentSnapshot,
    triggerConvergence,
    showToast,
  ]);

  const handleClearCanvas = useCallback(() => {
    if (runes.length === 0) return;
    const savedBeforeClear = currentSnapshot();
    pushUndoSnapshot(savedBeforeClear);
    setRunes([]);
    setSelectedUid(null);
    setHoveredUid(null);
    setPreviewRefinements(null);
    showToast('Canvas cleared', () => {
      applySnapshot(savedBeforeClear);
      setToast(null);
    });
  }, [runes.length, currentSnapshot, pushUndoSnapshot, showToast, applySnapshot]);

  const handleNewWorkspace = useCallback(() => {
    const savedBeforeReset = currentSnapshot();
    const hadContent =
      runes.length > 0 ||
      Boolean(intention.trim()) ||
      frame.shape !== 'none' ||
      strokeWidth !== 5 ||
      strokeCap !== 'square';
    if (hadContent) {
      pushUndoSnapshot(savedBeforeReset);
    }
    applySnapshot({
      runes: [],
      strokeWidth: 5,
      strokeCap: 'square',
      frame: { ...DEFAULT_FRAME },
      intention: '',
    });
    setSelectedUid(null);
    setHoveredUid(null);
    setAnalysisResult(null);
    setAnalysisError(null);
    setLastAnalyzedHash(null);
    setPreviewDataUrl(null);
    setPreviewRefinements(null);
    setHighlightedPhantomRune(null);
    setMinimizedPanels((p) => ({ ...p, canvas: false }));
    setCanvasCollapsed(false);
    if (window.location.hash) {
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search
      );
    }
    setActiveTab('forge');
    showToast(
      'Started a new workspace',
      hadContent
        ? () => {
            applySnapshot(savedBeforeReset);
            setToast(null);
          }
        : undefined
    );
  }, [
    currentSnapshot,
    runes.length,
    intention,
    frame.shape,
    strokeWidth,
    strokeCap,
    pushUndoSnapshot,
    applySnapshot,
    showToast,
  ]);

  const handleLoadLigatureInForge = useCallback(
    (ligRunes: PlacedRune[], label: string) => {
      const before = currentSnapshot();
      pushUndoSnapshot(before);
      const stamped = ligRunes.map((r) => ({ ...r, uid: makeUid() }));
      setRunes(stamped);
      setSelectedUid(stamped[0]?.uid ?? null);
      setHoveredUid(null);
      setPreviewRefinements(null);
      setHighlightedPhantomRune(null);
      setActiveTab('forge');
      triggerConvergence('combine');
      showToast(`Loaded ligature: ${label}`, () => {
        applySnapshot(before);
        setToast(null);
      });
    },
    [currentSnapshot, pushUndoSnapshot, triggerConvergence, showToast, applySnapshot]
  );

  const handleApplySuggestion = useCallback(
    (suggestion: RuneSuggestion) => {
      if (suggestion.kind === 'add' && runes.length >= MAX_RUNES) {
        showToast(`Canvas full (${MAX_RUNES} / ${MAX_RUNES}). Remove a rune first.`);
        return;
      }
      const before = currentSnapshot();
      pushUndoSnapshot(before);
      const next = suggestion.apply(runes, makeUid).slice(0, MAX_RUNES);
      setRunes(next);
      if (next.length > runes.length) {
        setSelectedUid(next[next.length - 1]?.uid ?? null);
      }
      setPreviewRefinements(null);
      triggerConvergence(suggestion.kind === 'add' ? 'combine' : 'symmetry');
      showToast(`Applied: ${suggestion.title}`, () => {
        applySnapshot(before);
        setToast(null);
      });
    },
    [runes, currentSnapshot, pushUndoSnapshot, triggerConvergence, showToast, applySnapshot]
  );

  const handleLoadLegendaryTemplate = useCallback(
    (template: LegendaryTemplate) => {
      const before = currentSnapshot();
      pushUndoSnapshot(before);
      const stamped = template.runes.map((r) => ({ ...r, uid: makeUid() }));
      applySnapshot({
        runes: stamped,
        strokeWidth: template.strokeWidth,
        strokeCap: template.strokeCap,
        frame: { ...template.frame },
        intention: template.intention,
      });
      setIsTemplatesOpen(false);
      setActiveTab('forge');
      triggerConvergence('symmetry');
      showToast(`Loaded “${template.name}”`, () => {
        applySnapshot(before);
        setToast(null);
      });
    },
    [currentSnapshot, pushUndoSnapshot, applySnapshot, triggerConvergence, showToast]
  );

  const handleLoadAssistantBlueprint = useCallback(
    (blueprint: AssistantBlueprint) => {
      const before = currentSnapshot();
      pushUndoSnapshot(before);
      const stamped: PlacedRune[] = blueprint.runes.map((r) => ({
        uid: makeUid(),
        runeId: r.runeId,
        x: r.x,
        y: r.y,
        scale: r.scale,
        rotation: r.rotation,
        flippedX: r.flippedX,
        flippedY: r.flippedY,
        notes: r.role ? { attunement: r.role } : undefined,
      }));
      applySnapshot({
        runes: stamped,
        strokeWidth: blueprint.strokeWidth,
        strokeCap: blueprint.strokeCap,
        frame: { ...blueprint.frame },
        intention: blueprint.intention,
      });
      setActiveTab('forge');
      triggerConvergence('combine');
      showToast(`Loaded “${blueprint.title}”`, () => {
        applySnapshot(before);
        setToast(null);
      });
    },
    [currentSnapshot, pushUndoSnapshot, applySnapshot, triggerConvergence, showToast]
  );

  const visibleRunes = useMemo(() => runes.filter((r) => !r.hidden), [runes]);
  const currentHash = useMemo(
    () => computeCompositionHash(runes, strokeWidth, strokeCap, frame, intention),
    [runes, strokeWidth, strokeCap, frame, intention]
  );
  const isAnalysisStale = Boolean(
    analysisResult && lastAnalyzedHash && currentHash !== lastAnalyzedHash
  );

  const exportOptions: ExportOptions = useMemo(
    () => ({
      colorway: exportColorway,
      strokeCap,
      frame,
      autoCrop,
      cropPadding,
      printPreset,
      showPrintGuides,
    }),
    [exportColorway, strokeCap, frame, autoCrop, cropPadding, printPreset, showPrintGuides]
  );

  const handleExportPng = useCallback(async () => {
    if (visibleRunes.length === 0) {
      showToast('No visible runes to export');
      return;
    }
    try {
      const preset = PRINT_PRESET_CONFIG[printPreset];
      const suffix =
        printPreset === 'custom-square' ? `${exportResolution}px` : printPreset;
      const { width, height } = await downloadPngFile(
        runes,
        strokeWidth,
        exportOptions,
        exportResolution,
        `bind-rune-${suffix}.png`
      );
      showToast(
        printPreset === 'custom-square'
          ? `Exported ${exportResolution}px PNG`
          : `Exported ${preset.label} (${width}×${height} PNG)`
      );
    } catch {
      showToast('PNG export failed');
    }
  }, [
    visibleRunes.length,
    runes,
    strokeWidth,
    exportOptions,
    exportResolution,
    printPreset,
    showToast,
  ]);

  const handleExportSvg = useCallback(() => {
    if (visibleRunes.length === 0) {
      showToast('No visible runes to export');
      return;
    }
    const preset = PRINT_PRESET_CONFIG[printPreset];
    const filename =
      printPreset === 'custom-square'
        ? 'bind-rune.svg'
        : `bind-rune-${printPreset}.svg`;
    downloadSvgFile(runes, strokeWidth, exportOptions, filename);
    showToast(
      preset.mmWidth && preset.mmHeight
        ? `Exported ${preset.label} (${preset.mmWidth}×${preset.mmHeight}mm SVG)`
        : 'Exported clean SVG with baked strokes'
    );
  }, [visibleRunes.length, runes, strokeWidth, exportOptions, printPreset, showToast]);

  const handleExportGrimoirePdf = useCallback(async () => {
    if (visibleRunes.length === 0) {
      showToast('Make at least one rune visible to export a Grimoire PDF');
      return;
    }
    try {
      const pdfBlob = await generateGrimoirePdf({
        runes,
        strokeWidth,
        strokeCap,
        frame,
        intention,
        gematria,
        geometry,
        analysis: analysisResult,
      });
      triggerFileDownload(pdfBlob, 'bind-rune-grimoire.pdf');
      showToast(
        analysisResult
          ? 'Exported Grimoire PDF with AI analysis'
          : 'Exported Grimoire PDF folio'
      );
    } catch {
      showToast('Grimoire PDF export failed');
    }
  }, [
    visibleRunes.length,
    runes,
    strokeWidth,
    strokeCap,
    frame,
    intention,
    gematria,
    geometry,
    analysisResult,
    showToast,
  ]);

  const handleCopyShareLink = useCallback(async () => {
    if (runes.length === 0) return;
    const shareUrl = encodeShareUrl(currentSnapshot());
    window.history.replaceState(null, '', shareUrl);
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Share link copied to clipboard');
    } catch {
      showToast('Share URL updated in address bar');
    }
  }, [runes.length, currentSnapshot, showToast]);

  const handleExportProjectZip = useCallback(async () => {
    try {
      showToast('Preparing project zip archive…');
      const res = await fetch('/api/export-project-zip');
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `Server returned ${res.status}`);
      }
      const blob = await res.blob();
      triggerFileDownload(blob, 'bind-rune-forge-project.zip');
      showToast('Downloaded bind-rune-forge-project.zip');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Project ZIP export failed'
      );
    }
  }, [showToast]);

  const handleCopyGematriaSummary = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast('Copied Gematria & alignment readout');
      } catch {
        showToast('Clipboard unavailable in this browser');
      }
    },
    [showToast]
  );

  const handleProviderChange = useCallback(
    async (nextProvider: ProviderId) => {
      setProvider(nextProvider);
      setAnalysisError(null);
      const known = modelsByProvider[nextProvider];
      if (known && known.length > 0) {
        setModel(known[0].id);
      }

      if (!discoveredProvidersRef.current.has(nextProvider)) {
        discoveredProvidersRef.current.add(nextProvider);
        setLoadingModelsFor(nextProvider);
        try {
          const res = await fetch(`/api/models/${nextProvider}`);
          if (res.ok) {
            const data = (await res.json()) as { models?: ModelOption[] };
            if (Array.isArray(data.models) && data.models.length > 0) {
              setModelsByProvider((prev) => ({
                ...prev,
                [nextProvider]: data.models!,
              }));
              setModel((curr) =>
                data.models!.some((m) => m.id === curr) ? curr : data.models![0].id
              );
            }
          }
        } catch {
          // Keep curated list on discovery error
        } finally {
          setLoadingModelsFor((curr) => (curr === nextProvider ? null : curr));
        }
      }
    },
    [modelsByProvider]
  );

  const handleRunAnalysis = useCallback(async () => {
    if (visibleRunes.length === 0) {
      showToast('Make at least one rune visible to analyze');
      return;
    }
    setIsAnalysisOpen(true);
    setMinimizedModals((p) => ({ ...p, analysis: false }));
    setIsAnalyzing(true);
    setAnalysisError(null);
    setPreviewRefinements(null);
    setHighlightedPhantomRune(null);
    const hashAtRequest = computeCompositionHash(
      runes,
      strokeWidth,
      strokeCap,
      frame,
      intention
    );

    try {
      const { dataUrl, base64 } = await renderCleanPng(
        runes,
        strokeWidth,
        {
          colorway: 'obsidian',
          strokeCap,
          frame,
          autoCrop: false,
          cropPadding: 24,
        },
        512
      );
      setPreviewDataUrl(dataUrl);

      const payloadRunes: PlacedRunePayload[] = visibleRunes.map((placed) => {
        const def = RUNE_MAP[placed.runeId];
        return {
          uid: placed.uid,
          id: placed.runeId,
          name: def?.name ?? placed.runeId,
          aett: def?.aett ?? "Freyr's",
          x: placed.x,
          y: placed.y,
          scale: placed.scale,
          rotation: placed.rotation,
          flippedX: placed.flippedX,
          flippedY: placed.flippedY,
          isMerkstave: def
            ? isRuneMerkstave(placed.rotation, def.isRotationallySymmetrical)
            : false,
        };
      });

      const response = await fetch('/api/analyze-bindrune', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          runes: payloadRunes,
          intention: intention.trim(),
          geometry: toGeometryPayload(geometry),
          provider,
          model,
        }),
      });

      const json = (await response.json()) as BindRuneAnalysis & { error?: string };
      if (!response.ok) {
        throw new Error(json.error || `Server returned ${response.status}`);
      }

      setAnalysisResult(json);
      setLastAnalyzedHash(hashAtRequest);

      const label = payloadRunes.map((r) => r.name).join(' + ');
      const entry: AnalysisHistoryEntry = {
        id: makeUid(),
        label,
        strokeWidth,
        strokeCap,
        frame: { ...frame },
        intention: intention.trim(),
        runes: runes.map((r) => ({ ...r })),
        analysis: json,
      };
      setAnalysisHistory((prev) => {
        const updated = [entry, ...prev].slice(0, 25);
        persistHistory(updated);
        return updated;
      });
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Unable to complete analysis.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  }, [
    visibleRunes,
    runes,
    strokeWidth,
    strokeCap,
    frame,
    intention,
    geometry,
    provider,
    model,
    showToast,
  ]);

  const handleApplyRefinements = useCallback(
    (items: SuggestedRefinement[]) => {
      if (items.length === 0) return;
      const before = currentSnapshot();
      pushUndoSnapshot(before);
      setRunes((prev) =>
        prev.map((rune) => {
          const match = items.find((i) => i.targetUid === rune.uid);
          if (!match) return rune;
          return {
            ...rune,
            ...match.patch,
          };
        })
      );
      setPreviewRefinements(null);
      triggerConvergence('symmetry');
      showToast(
        items.length === 1
          ? `Applied: ${items[0].actionLabel}`
          : `Applied ${items.length} refinements`,
        () => {
          applySnapshot(before);
          setToast(null);
        }
      );
    },
    [currentSnapshot, pushUndoSnapshot, triggerConvergence, showToast, applySnapshot]
  );

  // Saved drafts handlers
  const handleSaveDraft = useCallback(
    (name: string) => {
      const draft: SavedDraft = {
        id: makeUid(),
        name,
        strokeWidth,
        strokeCap,
        frame: { ...frame },
        intention: intention.trim(),
        runes: runes.map((r) => ({ ...r })),
        updatedAt: new Date().toISOString(),
      };
      setDrafts((prev) => {
        const updated = [draft, ...prev].slice(0, 40);
        persistDrafts(updated);
        return updated;
      });
      showToast(`Saved “${name}”`);
    },
    [runes, strokeWidth, strokeCap, frame, intention, showToast]
  );

  const handleLoadDraft = useCallback(
    (draft: SavedDraft) => {
      pushUndoSnapshot(currentSnapshot());
      applySnapshot({
        runes: draft.runes,
        strokeWidth: draft.strokeWidth,
        strokeCap: draft.strokeCap ?? 'square',
        frame: draft.frame ?? DEFAULT_FRAME,
        intention: draft.intention ?? '',
      });
      setIsSavedOpen(false);
      setActiveTab('forge');
      showToast(`Loaded “${draft.name}”`);
    },
    [pushUndoSnapshot, currentSnapshot, applySnapshot, showToast]
  );

  const handleDeleteDraft = useCallback((id: string) => {
    setDrafts((prev) => {
      const updated = prev.filter((d) => d.id !== id);
      persistDrafts(updated);
      return updated;
    });
  }, []);

  const handleOpenHistoryEntry = useCallback(
    async (entry: AnalysisHistoryEntry) => {
      const entryCap = entry.strokeCap ?? 'square';
      const entryFrame = entry.frame ?? DEFAULT_FRAME;
      const entryIntention = entry.intention ?? '';
      pushUndoSnapshot(currentSnapshot());
      applySnapshot({
        runes: entry.runes,
        strokeWidth: entry.strokeWidth,
        strokeCap: entryCap,
        frame: entryFrame,
        intention: entryIntention,
      });
      setAnalysisResult(entry.analysis);
      setLastAnalyzedHash(
        computeCompositionHash(
          entry.runes,
          entry.strokeWidth,
          entryCap,
          entryFrame,
          entryIntention
        )
      );
      setAnalysisError(null);
      setProvider(entry.analysis.provider);
      setModel(entry.analysis.model);
      setIsSavedOpen(false);
      setActiveTab('forge');
      setIsAnalysisOpen(true);
      setMinimizedModals((p) => ({ ...p, analysis: false }));
      try {
        const { dataUrl } = await renderCleanPng(
          entry.runes,
          entry.strokeWidth,
          {
            colorway: 'obsidian',
            strokeCap: entryCap,
            frame: entryFrame,
            autoCrop: false,
            cropPadding: 24,
          },
          512
        );
        setPreviewDataUrl(dataUrl);
      } catch {
        setPreviewDataUrl(null);
      }
    },
    [pushUndoSnapshot, currentSnapshot, applySnapshot]
  );

  const handleDeleteHistoryEntry = useCallback((id: string) => {
    setAnalysisHistory((prev) => {
      const updated = prev.filter((h) => h.id !== id);
      persistHistory(updated);
      return updated;
    });
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!minimizedModals.analysis) setIsAnalysisOpen(false);
        if (!minimizedModals.saved) setIsSavedOpen(false);
        if (!minimizedModals.ritual) setIsRitualOpen(false);
        if (!minimizedModals.templates) setIsTemplatesOpen(false);
        setPreviewRefinements(null);
        setHighlightedPhantomRune(null);
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedUid) {
        e.preventDefault();
        handleRemoveRune(selectedUid);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleRemoveRune, selectedUid]);

  const selectedRune = runes.find((r) => r.uid === selectedUid) ?? null;
  const activeProviderDef =
    PROVIDER_CATALOG.find((p) => p.id === provider) ?? PROVIDER_CATALOG[0];
  const activeModelOptions = modelsByProvider[provider] ?? activeProviderDef.models;
  const activeModelLabel =
    activeModelOptions.find((m) => m.id === model)?.label ?? model;
  const isProviderConfigured = providerStatus ? providerStatus[provider] : true;

  const minimizedModalEntries: MinimizedWindowEntry[] = [];
  if (isAnalysisOpen && minimizedModals.analysis) {
    minimizedModalEntries.push({
      id: 'modal-analysis',
      label: 'Analysis',
      summary: analysisResult ? analysisResult.architecture : 'AI Review',
      onRestore: () => setMinimizedModals((p) => ({ ...p, analysis: false })),
      onClose: () => {
        setIsAnalysisOpen(false);
        setMinimizedModals((p) => ({ ...p, analysis: false }));
        setPreviewRefinements(null);
      },
    });
  }
  if (isSavedOpen && minimizedModals.saved) {
    minimizedModalEntries.push({
      id: 'modal-saved',
      label: 'Local Library',
      summary: `${drafts.length + analysisHistory.length} items`,
      onRestore: () => setMinimizedModals((p) => ({ ...p, saved: false })),
      onClose: () => {
        setIsSavedOpen(false);
        setMinimizedModals((p) => ({ ...p, saved: false }));
      },
    });
  }
  if (isRitualOpen && minimizedModals.ritual) {
    minimizedModalEntries.push({
      id: 'modal-ritual',
      label: 'Talisman Ritual',
      summary: `Σ ${gematria.rawSum}`,
      onRestore: () => setMinimizedModals((p) => ({ ...p, ritual: false })),
      onClose: () => {
        setIsRitualOpen(false);
        setMinimizedModals((p) => ({ ...p, ritual: false }));
      },
    });
  }
  if (isTemplatesOpen && minimizedModals.templates) {
    minimizedModalEntries.push({
      id: 'modal-templates',
      label: 'Legendary Templates',
      onRestore: () => setMinimizedModals((p) => ({ ...p, templates: false })),
      onClose: () => {
        setIsTemplatesOpen(false);
        setMinimizedModals((p) => ({ ...p, templates: false }));
      },
    });
  }

  const minimizedPanelEntries: MinimizedWindowEntry[] = [];
  if (minimizedPanels.toolbar) {
    minimizedPanelEntries.push({
      id: 'panel-toolbar',
      label: 'Forge Toolbar',
      onRestore: () => setMinimizedPanels((p) => ({ ...p, toolbar: false })),
    });
  }
  if (minimizedPanels.library) {
    minimizedPanelEntries.push({
      id: 'panel-library',
      label: 'Elder Futhark Library',
      summary: `${runes.length}/${MAX_RUNES}`,
      onRestore: () => setMinimizedPanels((p) => ({ ...p, library: false })),
    });
  }
  if (minimizedPanels.canvas) {
    minimizedPanelEntries.push({
      id: 'panel-canvas',
      label: 'Forge Canvas',
      summary: `${visibleRunes.length} visible`,
      onRestore: () => setMinimizedPanels((p) => ({ ...p, canvas: false })),
    });
  }
  if (showSymmetry && minimizedPanels.symmetry) {
    minimizedPanelEntries.push({
      id: 'panel-symmetry',
      label: 'Symmetry Checker',
      summary: `${symmetry.symmetryPct}%`,
      onRestore: () => setMinimizedPanels((p) => ({ ...p, symmetry: false })),
    });
  }
  if (minimizedPanels.transform) {
    minimizedPanelEntries.push({
      id: 'panel-transform',
      label: 'Transform Bar',
      onRestore: () => setMinimizedPanels((p) => ({ ...p, transform: false })),
    });
  }
  if (minimizedPanels.suggestion) {
    minimizedPanelEntries.push({
      id: 'panel-suggestion',
      label: 'Suggestion Box',
      onRestore: () => setMinimizedPanels((p) => ({ ...p, suggestion: false })),
    });
  }
  if (minimizedPanels.wyrdReading) {
    minimizedPanelEntries.push({
      id: 'panel-wyrd-reading',
      label: 'Wyrd-Weaver Voice',
      onRestore: () => setMinimizedPanels((p) => ({ ...p, wyrdReading: false })),
    });
  }
  if (minimizedPanels.inspector) {
    minimizedPanelEntries.push({
      id: 'panel-inspector',
      label: 'Inspector & Layers',
      summary: `${runes.length} runes`,
      onRestore: () => setMinimizedPanels((p) => ({ ...p, inspector: false })),
    });
  }
  if (minimizedPanels.gematria) {
    minimizedPanelEntries.push({
      id: 'panel-gematria',
      label: 'Gematria & Resonance',
      summary:
        gematria.activeCount > 0
          ? `Σ ${gematria.rawSum} → ${gematria.reduction.displayRoot}`
          : undefined,
      onRestore: () => setMinimizedPanels((p) => ({ ...p, gematria: false })),
    });
  }

  const forgeMinimizedDock = [...minimizedPanelEntries, ...minimizedModalEntries];
  const showSideColumns =
    !canvasExpanded && (!minimizedPanels.library || !minimizedPanels.inspector);
  const gridTemplateClass = canvasExpanded
    ? 'grid-cols-1'
    : !minimizedPanels.library && !minimizedPanels.inspector
      ? 'grid-cols-1 lg:grid-cols-[276px_minmax(0,1fr)_312px]'
      : !minimizedPanels.library
        ? 'grid-cols-1 lg:grid-cols-[276px_minmax(0,1fr)]'
        : !minimizedPanels.inspector
          ? 'grid-cols-1 lg:grid-cols-[minmax(0,1fr)_312px]'
          : 'grid-cols-1';

  return (
    <div className="min-h-screen bg-[#0b0e14] text-[#f1f5f9] flex flex-col">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onAnalyze={handleRunAnalysis}
        canAnalyze={visibleRunes.length > 0}
        isAnalyzing={isAnalyzing}
      />

      {activeTab === 'forge' ? (
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 min-w-0">
          {!minimizedPanels.toolbar && (
            <ForgeToolbar
              strokeWidth={strokeWidth}
              onStrokeWidthBegin={handleBeginBatch}
              onStrokeWidthChange={setStrokeWidth}
              strokeCap={strokeCap}
              onStrokeCapChange={handleStrokeCapChange}
              frame={frame}
              onFrameBegin={handleBeginBatch}
              onFrameChange={setFrame}
              onFrameShapeChange={handleFrameShapeChange}
              showGrid={showGrid}
              onToggleGrid={() => setShowGrid((g) => !g)}
              showGeometry={showGeometry}
              onToggleGeometry={() => setShowGeometry((g) => !g)}
              showSymmetry={showSymmetry}
              onToggleSymmetry={() => {
                setShowSymmetry((prev) => {
                  const next = !prev;
                  if (next) {
                    setMinimizedPanels((p) => ({ ...p, symmetry: false }));
                  }
                  return next;
                });
              }}
              canUndo={past.length > 0}
              canRedo={future.length > 0}
              onUndo={handleUndo}
              onRedo={handleRedo}
              hasRunes={runes.length > 0}
              onAlignCenterSpine={handleAlignCenterSpine}
              onAlignBothCenters={handleAlignBothCenters}
              onNormalizeScale={handleNormalizeScale}
              onClearCanvas={handleClearCanvas}
              onNewWorkspace={handleNewWorkspace}
              exportColorway={exportColorway}
              onExportColorwayChange={setExportColorway}
              exportResolution={exportResolution}
              onExportResolutionChange={setExportResolution}
              printPreset={printPreset}
              onPrintPresetChange={setPrintPreset}
              showPrintGuides={showPrintGuides}
              onShowPrintGuidesChange={setShowPrintGuides}
              autoCrop={autoCrop}
              onAutoCropChange={setAutoCrop}
              cropPadding={cropPadding}
              onCropPaddingChange={setCropPadding}
              onExportPng={handleExportPng}
              onExportSvg={handleExportSvg}
              onExportPdf={handleExportGrimoirePdf}
              onCopyShareLink={handleCopyShareLink}
              onExportProjectZip={handleExportProjectZip}
              onOpenTemplates={() => {
                setIsTemplatesOpen(true);
                setMinimizedModals((p) => ({ ...p, templates: false }));
              }}
              onOpenSaved={() => {
                setIsSavedOpen(true);
                setMinimizedModals((p) => ({ ...p, saved: false }));
              }}
              onOpenRitual={() => {
                if (visibleRunes.length === 0) {
                  showToast('Make at least one rune visible to generate a ritual');
                  return;
                }
                setIsRitualOpen(true);
                setMinimizedModals((p) => ({ ...p, ritual: false }));
              }}
              onSpeakReading={() => {
                if (visibleRunes.length === 0) {
                  showToast('Place or unhide a rune to hear a Wyrd-Weaver reading');
                  return;
                }
                setMinimizedPanels((p) => ({ ...p, wyrdReading: false }));
                setWyrdTriggerSeq((s) => s + 1);
                window.requestAnimationFrame(() => {
                  document
                    .getElementById('wyrd-reading-panel')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                });
              }}
              savedCount={drafts.length + analysisHistory.length}
              onMinimize={() => setMinimizedPanels((p) => ({ ...p, toolbar: true }))}
            />
          )}

          <MinimizedWindowsBar
            items={forgeMinimizedDock}
            onRestoreAll={() => {
              setMinimizedPanels({});
              setMinimizedModals({});
            }}
          />

          <div className={`grid ${gridTemplateClass} gap-4 items-start min-w-0`}>
            {/* Left (Top compact strip on mobile): Elder Futhark Vector Library */}
            {showSideColumns && !minimizedPanels.library && (
              <div className="order-1 min-w-0">
                <RuneLibraryPanel
                  runeCount={runes.length}
                  onAddRune={(rune) => handleAddRune(rune, false)}
                  onHoverRune={setPreviewRuneId}
                  onMinimize={() => setMinimizedPanels((p) => ({ ...p, library: true }))}
                />
              </div>
            )}

            {/* Center: Snap-Grid Canvas + Transform Bar + Single Compact Model Summary */}
            <div className="order-2 space-y-3 min-w-0">
              {!minimizedPanels.canvas && (
                <section
                  aria-label="Forge Canvas"
                  className={`${
                    canvasExpanded ? 'max-w-[760px]' : 'max-w-[600px]'
                  } mx-auto w-full bg-[#111620] border border-[#1e293b] rounded-lg overflow-hidden`}
                >
                  <div className="px-3.5 py-2 border-b border-[#1e293b] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <h2 className="font-display text-xs sm:text-sm font-semibold text-[#f1f5f9] truncate">
                        Forge Canvas
                      </h2>
                      <span className="font-mono text-[11px] tabular-nums text-slate-400 whitespace-nowrap">
                        {visibleRunes.length}/{runes.length} visible
                      </span>
                    </div>
                    <WindowControls
                      windowLabel="Forge canvas"
                      isCollapsed={canvasCollapsed}
                      onToggleCollapse={() => setCanvasCollapsed((c) => !c)}
                      isExpanded={canvasExpanded}
                      onToggleExpand={() => {
                        setCanvasCollapsed(false);
                        setCanvasExpanded((e) => !e);
                      }}
                      onMinimize={() => setMinimizedPanels((p) => ({ ...p, canvas: true }))}
                    />
                  </div>

                  {!canvasCollapsed && (
                    <div className="p-2 sm:p-2.5 bg-[#0b0e14]/50">
                      <ForgeCanvas
                        runes={runes}
                        selectedUid={selectedUid}
                        hoveredUid={hoveredUid}
                        previewRuneId={previewRuneId}
                        strokeWidth={strokeWidth}
                        strokeCap={strokeCap}
                        frame={frame}
                        showGrid={showGrid}
                        showGeometry={showGeometry}
                        showSymmetry={showSymmetry}
                        geometry={geometry}
                        symmetry={symmetry}
                        previewRefinements={previewRefinements}
                        highlightedPhantomRune={highlightedPhantomRune}
                        convergenceSignal={convergenceSignal}
                        onTriggerConvergence={triggerConvergence}
                        onSelect={setSelectedUid}
                        onDragStart={handleBeginBatch}
                        onUpdateRuneLive={handleUpdateRuneLive}
                        onDragEnd={handleCommitBatch}
                        expanded={canvasExpanded}
                      />
                    </div>
                  )}
                </section>
              )}

              {showSymmetry && !minimizedPanels.symmetry && (
                <SymmetryCheckerBar
                  symmetry={symmetry}
                  runes={runes}
                  selectedUid={selectedUid}
                  onSelectRune={setSelectedUid}
                  onCenterRuneSpine={(uid) =>
                    handleUpdateRune(uid, { x: CENTER_SPINE_X }, true)
                  }
                  onAlignAllSpine={handleAlignCenterSpine}
                  onFlipRuneX={(uid) => {
                    const target = runes.find((r) => r.uid === uid);
                    if (target) {
                      handleUpdateRune(uid, { flippedX: !target.flippedX }, true);
                    }
                  }}
                  onMinimize={() =>
                    setMinimizedPanels((p) => ({ ...p, symmetry: true }))
                  }
                  onClose={() => setShowSymmetry(false)}
                  expanded={canvasExpanded}
                />
              )}

              {!minimizedPanels.transform && (
                <CanvasTransformBar
                  selectedRune={selectedRune}
                  onUpdateRune={handleUpdateRune}
                  onBeginBatch={handleBeginBatch}
                  onMinimize={() => setMinimizedPanels((p) => ({ ...p, transform: true }))}
                />
              )}

              {/* Compact single-line readout opening the canonical selector in AnalysisDrawer */}
              <div
                className={`${
                  canvasExpanded ? 'max-w-[760px]' : 'max-w-[600px]'
                } mx-auto px-3.5 sm:px-4 py-2.5 rounded-lg bg-[#111620] border border-[#1e293b] flex items-center justify-between gap-2.5`}
              >
                <div className="min-w-0 flex items-center gap-2 text-xs">
                  <span className="text-slate-400 shrink-0">Model:</span>
                  <span className="font-medium text-[#f1f5f9] truncate">
                    {activeProviderDef.label} · {activeModelLabel}
                  </span>
                  {!isProviderConfigured && (
                    <span className="text-[11px] font-medium text-[#f59e0b] shrink-0">
                      Key unset
                    </span>
                  )}
                  {isAnalysisStale && (
                    <span className="text-[11px] font-medium text-[#f59e0b] shrink-0 hidden sm:inline">
                      · Report outdated
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsAnalysisOpen(true);
                    setMinimizedModals((p) => ({ ...p, analysis: false }));
                  }}
                  className="min-h-[34px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                  <span>{analysisResult ? 'View Report' : 'Configure'}</span>
                </button>
              </div>

              {/* Compact live Gematria & Merkstave alignment readout */}
              <div
                className={`${
                  canvasExpanded ? 'max-w-[760px]' : 'max-w-[600px]'
                } mx-auto px-3.5 sm:px-4 py-2.5 rounded-lg bg-[#111620] border border-[#1e293b] flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5`}
              >
                <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="text-slate-400 shrink-0">Gematria:</span>
                  {gematria.activeCount > 0 ? (
                    <>
                      <span className="font-mono tabular-nums font-medium text-[#f1f5f9]">
                        Σ {gematria.rawSum} →{' '}
                        <span
                          className={
                            gematria.reduction.masterNumber
                              ? 'text-[#f59e0b]'
                              : 'text-[#22d3ee]'
                          }
                        >
                          {gematria.reduction.displayRoot}
                        </span>
                      </span>
                      <span aria-hidden="true" className="text-slate-600">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-[#22d3ee]/90">
                        {getSolfeggioToneForRoot(gematria.reduction.root || 1).freqHz} Hz
                      </span>
                      <span aria-hidden="true" className="text-slate-600">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-300">
                        U:M {gematria.comparison.countRatio.label}
                      </span>
                      {gematria.comparison.hasMerkstave ? (
                        <span className="font-mono tabular-nums text-[11px] font-medium text-[#f59e0b]">
                          · {gematria.comparison.weightedMerkstavePct}% Merkstave
                        </span>
                      ) : gematria.comparison.hasAsymmetricalRunes ? (
                        <span className="font-mono tabular-nums text-[11px] text-[#22d3ee]/90">
                          · {gematria.comparison.weightedUprightPct}% Upright
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">· Symmetrical</span>
                      )}
                    </>
                  ) : (
                    <span className="text-slate-500">No active runes</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMinimizedPanels((p) => ({ ...p, gematria: false }));
                    window.requestAnimationFrame(() => {
                      document
                        .getElementById('gematria-panel')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    });
                  }}
                  className="min-h-[34px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sigma className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                  <span>Details &amp; Audio</span>
                </button>
              </div>

              {!minimizedPanels.suggestion && (
                <SuggestionBox
                  runes={runes}
                  geometry={geometry}
                  gematria={gematria}
                  intention={intention}
                  onIntentionChange={setIntention}
                  onApplySuggestion={handleApplySuggestion}
                  isAiConfigured={providerStatus ? providerStatus.gemini : true}
                  onMinimize={() => setMinimizedPanels((p) => ({ ...p, suggestion: true }))}
                />
              )}

              {!minimizedPanels.wyrdReading && (
                <WyrdReadingPanel
                  runes={runes}
                  strokeWidth={strokeWidth}
                  strokeCap={strokeCap}
                  frame={frame}
                  intention={intention}
                  geometry={geometry}
                  gematria={gematria}
                  symmetry={symmetry}
                  analysisSummary={analysisResult?.summary}
                  isAiConfigured={providerStatus ? providerStatus.gemini : true}
                  triggerSeq={wyrdTriggerSeq}
                  onMinimize={() =>
                    setMinimizedPanels((p) => ({ ...p, wyrdReading: true }))
                  }
                  expanded={canvasExpanded}
                />
              )}
            </div>

            {/* Right: Selection Inspector & Placed Runes list */}
            {showSideColumns && !minimizedPanels.inspector && (
              <div className="order-3 min-w-0">
                <InspectorPanel
                  runes={runes}
                  selectedRune={selectedRune}
                  onSelect={setSelectedUid}
                  onHoverLayer={setHoveredUid}
                  onToggleHidden={handleToggleHidden}
                  onBeginBatch={handleBeginBatch}
                  onCommitBatch={handleCommitBatch}
                  onUpdateRune={handleUpdateRune}
                  onMoveLayer={handleMoveLayer}
                  onRemoveRune={handleRemoveRune}
                  onMinimize={() => setMinimizedPanels((p) => ({ ...p, inspector: true }))}
                />
              </div>
            )}
          </div>

          {!minimizedPanels.gematria && (
            <GematriaPanel
              report={gematria}
              system={gematriaSystem}
              onSystemChange={setGematriaSystem}
              selectedUid={selectedUid}
              onSelectRune={setSelectedUid}
              onCopySummary={handleCopyGematriaSummary}
              onMinimize={() => setMinimizedPanels((p) => ({ ...p, gematria: true }))}
            />
          )}
        </main>
      ) : activeTab === 'matrix' ? (
        <div className="flex-1 flex flex-col min-w-0">
          {minimizedModalEntries.length > 0 && (
            <div className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 pt-4">
              <MinimizedWindowsBar
                items={minimizedModalEntries}
                onRestoreAll={() => setMinimizedModals({})}
              />
            </div>
          )}
          <LigatureMatrixView onLoadPairingInForge={handleLoadLigatureInForge} />
        </div>
      ) : activeTab === 'meanings' ? (
        <div className="flex-1 flex flex-col min-w-0">
          {minimizedModalEntries.length > 0 && (
            <div className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 pt-4">
              <MinimizedWindowsBar
                items={minimizedModalEntries}
                onRestoreAll={() => setMinimizedModals({})}
              />
            </div>
          )}
          <RuneMeaningsView
            runeCount={runes.length}
            onAddToForge={(rune) => handleAddRune(rune, true)}
          />
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-w-0">
          {minimizedModalEntries.length > 0 && (
            <div className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 pt-4">
              <MinimizedWindowsBar
                items={minimizedModalEntries}
                onRestoreAll={() => setMinimizedModals({})}
              />
            </div>
          )}
          <AssistantView
            runes={runes}
            strokeWidth={strokeWidth}
            strokeCap={strokeCap}
            frame={frame}
            intention={intention}
            geometry={geometry}
            gematria={gematria}
            isAiConfigured={providerStatus ? providerStatus.gemini : true}
            onLoadBlueprint={handleLoadAssistantBlueprint}
            onApplyAdjustments={(items) => {
              handleApplyRefinements(items);
              setActiveTab('forge');
            }}
            onAddRune={(rune) => handleAddRune(rune, false)}
            onOpenForge={() => setActiveTab('forge')}
          />
        </div>
      )}

      <AnalysisDrawer
        isOpen={isAnalysisOpen}
        isMinimized={Boolean(minimizedModals.analysis)}
        onMinimize={() => setMinimizedModals((p) => ({ ...p, analysis: true }))}
        onClose={() => {
          setIsAnalysisOpen(false);
          setMinimizedModals((p) => ({ ...p, analysis: false }));
          setPreviewRefinements(null);
        }}
        provider={provider}
        model={model}
        modelsByProvider={modelsByProvider}
        loadingModelsFor={loadingModelsFor}
        providerStatus={providerStatus}
        intention={intention}
        onIntentionChange={setIntention}
        onProviderChange={handleProviderChange}
        onModelChange={setModel}
        onRunAnalysis={handleRunAnalysis}
        canAnalyze={visibleRunes.length > 0}
        isLoading={isAnalyzing}
        isStale={isAnalysisStale}
        error={analysisError}
        result={analysisResult}
        geometry={geometry}
        gematria={gematria}
        previewDataUrl={previewDataUrl}
        activePreviewRefinements={previewRefinements}
        onPreviewRefinements={setPreviewRefinements}
        onApplyRefinements={handleApplyRefinements}
        highlightedPhantomRune={highlightedPhantomRune}
        onTogglePhantomHighlight={(name) =>
          setHighlightedPhantomRune((curr) => (curr === name ? null : name))
        }
        onExportGrimoirePdf={handleExportGrimoirePdf}
        onSpeakReading={() => {
          setIsAnalysisOpen(false);
          setActiveTab('forge');
          setMinimizedPanels((p) => ({ ...p, wyrdReading: false }));
          setWyrdTriggerSeq((s) => s + 1);
          window.requestAnimationFrame(() => {
            document
              .getElementById('wyrd-reading-panel')
              ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          });
        }}
      />

      <SavedDrawer
        isOpen={isSavedOpen}
        isMinimized={Boolean(minimizedModals.saved)}
        onMinimize={() => setMinimizedModals((p) => ({ ...p, saved: true }))}
        onClose={() => {
          setIsSavedOpen(false);
          setMinimizedModals((p) => ({ ...p, saved: false }));
        }}
        hasRunes={runes.length > 0}
        drafts={drafts}
        history={analysisHistory}
        onSaveDraft={handleSaveDraft}
        onLoadDraft={handleLoadDraft}
        onDeleteDraft={handleDeleteDraft}
        onOpenHistoryEntry={handleOpenHistoryEntry}
        onDeleteHistoryEntry={handleDeleteHistoryEntry}
      />

      <TalismanRitualModal
        isOpen={isRitualOpen}
        isMinimized={Boolean(minimizedModals.ritual)}
        onMinimize={() => setMinimizedModals((p) => ({ ...p, ritual: true }))}
        onClose={() => {
          setIsRitualOpen(false);
          setMinimizedModals((p) => ({ ...p, ritual: false }));
        }}
        runes={runes}
        strokeWidth={strokeWidth}
        strokeCap={strokeCap}
        frame={frame}
        intention={intention}
        onIntentionChange={setIntention}
        gematria={gematria}
        geometry={geometry}
        onNotify={(msg) => showToast(msg)}
      />

      <TemplatesModal
        isOpen={isTemplatesOpen}
        isMinimized={Boolean(minimizedModals.templates)}
        onMinimize={() => setMinimizedModals((p) => ({ ...p, templates: true }))}
        onClose={() => {
          setIsTemplatesOpen(false);
          setMinimizedModals((p) => ({ ...p, templates: false }));
        }}
        onLoadTemplate={handleLoadLegendaryTemplate}
      />

      {/* Transient feedback toast with optional one-click Undo */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100vw-2rem)] sm:w-auto max-w-md px-3.5 sm:px-4 py-2 rounded-md bg-[#161d2b] border border-[#2d3c54] text-xs font-medium text-[#f1f5f9] shadow-lg flex items-center justify-between gap-3"
        >
          <span className="truncate">{toast.message}</span>
          {toast.undoAction && (
            <button
              type="button"
              onClick={toast.undoAction}
              className="text-[#22d3ee] hover:text-cyan-300 font-semibold cursor-pointer shrink-0"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
