import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Compass,
  Globe,
  Hammer,
  Loader2,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { RUNE_MAP, type RuneDefinition } from '../data/elderFuthark';
import {
  ASSISTANT_MODELS,
  type AssistantBlueprint,
  type AssistantCanvasContextPayload,
  type AssistantChatMessageInput,
  type AssistantChatResponse,
  type AssistantCitation,
  type AssistantMode,
  type AssistantModelId,
  type SuggestedRefinement,
} from '../shared/providers';
import {
  buildTransformString,
  CANVAS_SIZE,
  isRuneMerkstave,
  MAX_RUNES,
  type FrameConfig,
  type PlacedRune,
  type StrokeCapMode,
} from '../types/forge';
import { analyzeGematria, type GematriaReport } from '../lib/gematria';
import { toGeometryPayload, type GeometryReport } from '../lib/geometry';
import { getSolfeggioToneForRoot } from '../lib/solfeggio';
import { MinimizedWindowsBar, WindowControls, type MinimizedWindowEntry } from './WindowControls';

interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode?: AssistantMode;
  model?: AssistantModelId;
  citations?: AssistantCitation[];
  proposedBuild?: AssistantBlueprint;
  suggestedAdjustments?: SuggestedRefinement[];
  referencedRuneIds?: string[];
  followUpPrompts?: string[];
  createdAt: string;
}

interface AssistantViewProps {
  runes: PlacedRune[];
  strokeWidth: number;
  strokeCap: StrokeCapMode;
  frame: FrameConfig;
  intention: string;
  geometry: GeometryReport;
  gematria: GematriaReport;
  isAiConfigured: boolean;
  onLoadBlueprint: (blueprint: AssistantBlueprint) => void;
  onApplyAdjustments: (items: SuggestedRefinement[]) => void;
  onAddRune: (rune: RuneDefinition) => void;
  onOpenForge: () => void;
}

const STORAGE_KEY = 'bindrune_forge_assistant_thread_v1';

const MODE_OPTIONS: Array<{
  id: AssistantMode;
  label: string;
  shortLabel: string;
  icon: typeof Hammer;
  desc: string;
}> = [
  {
    id: 'build',
    label: 'Co-Build Studio',
    shortLabel: 'Co-Build',
    icon: Hammer,
    desc: 'Design & tune bind-rune compositions ready to load onto the Forge.',
  },
  {
    id: 'research',
    label: 'Runic Research',
    shortLabel: 'Research',
    icon: BookOpen,
    desc: 'Explore Elder Futhark epigraphy, Rune Poems, Old Norse & etymology.',
  },
  {
    id: 'critique',
    label: 'Critique Canvas',
    shortLabel: 'Critique',
    icon: Compass,
    desc: 'Audit active staves, phantom rune risks, Merkstave balance & geometry.',
  },
];

const STARTER_PROMPTS: Array<{ label: string; mode: AssistantMode; prompt: string }> = [
  {
    label: 'Design a travel & sanctuary bind-rune',
    mode: 'build',
    prompt:
      'Design a 3-rune Elder Futhark bind-rune for safe travel, clear direction, and sanctuary (Algiz, Raidho, and a grounded anchor). Explain the stave geometry and give me a build I can load.',
  },
  {
    label: 'Research Kragehul & Migration-Era bind-runes',
    mode: 'research',
    prompt:
      'What are the best-attested historical Elder Futhark bind-runes (such as Kragehul, Lindholm, or Kylver), and how do they differ from later Icelandic galdrastafir?',
  },
  {
    label: 'Critique my active Forge canvas',
    mode: 'critique',
    prompt:
      'Examine my current Forge canvas runes, geometry intersections, Merkstave balance, and Gematria sum. What works structurally, and what adjustments would sharpen the design?',
  },
  {
    label: 'Build a craft, focus & harvest stave',
    mode: 'build',
    prompt:
      'Create a balanced bind-rune for sustained creative focus, skilled craft, and patient harvest using Kenaz, Jera, and a central spine rune.',
  },
];

function makeMsgId(): string {
  return `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function loadStoredThread(): AssistantMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-30) : [];
  } catch {
    return [];
  }
}

function renderInlineFormatting(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#f1f5f9]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-[#0b0e14] border border-[#1e293b] font-mono text-[11px] text-[#22d3ee]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedReply({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`${keyPrefix}-ul`} className="space-y-1 pl-4 list-disc text-slate-300">
        {listItems.map((item, i) => (
          <li key={i} className="text-xs sm:text-[13px] leading-relaxed">
            {renderInlineFormatting(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`l-${idx}`);
      return;
    }
    if (/^[-*•]\s+/.test(line)) {
      listItems.push(line.replace(/^[-*•]\s+/, ''));
      return;
    }
    if (/^\d+\.\s+/.test(line)) {
      listItems.push(line.replace(/^\d+\.\s+/, ''));
      return;
    }
    flushList(`l-${idx}`);
    if (/^#{1,3}\s+/.test(line)) {
      const heading = line.replace(/^#{1,3}\s+/, '');
      blocks.push(
        <h4
          key={`h-${idx}`}
          className="font-display text-xs sm:text-sm font-semibold text-[#f1f5f9] pt-1"
        >
          {renderInlineFormatting(heading)}
        </h4>
      );
      return;
    }
    blocks.push(
      <p key={`p-${idx}`} className="text-xs sm:text-[13px] text-slate-200 leading-relaxed">
        {renderInlineFormatting(line)}
      </p>
    );
  });
  flushList('end');

  return <div className="space-y-2">{blocks}</div>;
}

function BlueprintPreviewSvg({
  runes,
  strokeWidth,
  strokeCap,
  frame,
  size = 112,
}: {
  runes: PlacedRune[];
  strokeWidth: number;
  strokeCap: StrokeCapMode;
  frame: FrameConfig;
  size?: number;
}) {
  const strokeJoin = strokeCap === 'round' ? 'round' : 'miter';
  return (
    <svg
      viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
      width={size}
      height={size}
      className="rounded-md bg-[#0b0e14] border border-[#1e293b] shrink-0"
      aria-hidden="true"
    >
      <line
        x1={CANVAS_SIZE / 2}
        y1={24}
        x2={CANVAS_SIZE / 2}
        y2={CANVAS_SIZE - 24}
        stroke="#1e293b"
        strokeWidth={1.5}
        strokeDasharray="6 6"
      />
      {frame.shape === 'circle' && (
        <circle
          cx={280}
          cy={280}
          r={Math.max(150, 210 - frame.padding * 0.5)}
          fill="none"
          stroke="#22d3ee"
          strokeOpacity={0.55}
          strokeWidth={Math.max(2, strokeWidth * 0.72)}
        />
      )}
      {frame.shape === 'diamond' && (
        <polygon
          points="280,52 508,280 280,508 52,280"
          fill="none"
          stroke="#22d3ee"
          strokeOpacity={0.55}
          strokeWidth={Math.max(2, strokeWidth * 0.72)}
        />
      )}
      {frame.shape === 'octagon' && (
        <polygon
          points="192,68 368,68 492,192 492,368 368,492 192,492 68,368 68,192"
          fill="none"
          stroke="#22d3ee"
          strokeOpacity={0.55}
          strokeWidth={Math.max(2, strokeWidth * 0.72)}
        />
      )}
      {runes
        .filter((r) => !r.hidden)
        .map((r) => {
          const def = RUNE_MAP[r.runeId];
          if (!def) return null;
          const baked = Number((strokeWidth / Math.max(0.01, r.scale)).toFixed(2));
          return (
            <g key={r.uid} transform={buildTransformString(r)}>
              <path
                d={def.pathData}
                fill="none"
                stroke="#f1f5f9"
                strokeWidth={baked}
                strokeLinecap={strokeCap}
                strokeLinejoin={strokeJoin}
              />
            </g>
          );
        })}
    </svg>
  );
}

function blueprintToPlacedRunes(bp: AssistantBlueprint): PlacedRune[] {
  return bp.runes.map((r, idx) => ({
    uid: `bp-${idx}-${r.runeId}`,
    runeId: r.runeId,
    x: r.x,
    y: r.y,
    scale: r.scale,
    rotation: r.rotation,
    flippedX: r.flippedX,
    flippedY: r.flippedY,
  }));
}

export function AssistantView({
  runes,
  strokeWidth,
  strokeCap,
  frame,
  intention,
  geometry,
  gematria,
  isAiConfigured,
  onLoadBlueprint,
  onApplyAdjustments,
  onAddRune,
  onOpenForge,
}: AssistantViewProps) {
  const [messages, setMessages] = useState<AssistantMessage[]>(() => loadStoredThread());
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<AssistantMode>('build');
  const [model, setModel] = useState<AssistantModelId>('gemini-3.5-flash-lite');
  const [enableWebSearch, setEnableWebSearch] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Collapsible / Expandable / Minimizable window states
  const [chatCollapsed, setChatCollapsed] = useState(false);
  const [chatExpanded, setChatExpanded] = useState(false);
  const [contextCollapsed, setContextCollapsed] = useState(false);
  const [contextExpanded, setContextExpanded] = useState(false);
  const [minimized, setMinimized] = useState<{ chat?: boolean; context?: boolean }>({});

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    } catch {
      // Ignore quota errors
    }
  }, [messages]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isSending]);

  const visibleRunes = useMemo(() => runes.filter((r) => !r.hidden), [runes]);

  const canvasContextPayload = useMemo<AssistantCanvasContextPayload>(() => {
    const payloadRunes = visibleRunes.map((placed) => {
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

    const tone = getSolfeggioToneForRoot(gematria.reduction.root || 1);
    return {
      runes: payloadRunes,
      strokeWidth,
      strokeCap,
      frame,
      intention: intention.trim(),
      geometry: visibleRunes.length > 0 ? toGeometryPayload(geometry) : null,
      gematriaSummary: {
        system: gematria.system,
        rawSum: gematria.rawSum,
        reducedRoot: gematria.reduction.displayRoot,
        solfeggioHz: tone.freqHz,
        uprightCount: gematria.comparison.uprightCount,
        merkstaveCount: gematria.comparison.merkstaveCount,
        alignmentRatioLabel: gematria.comparison.countRatio.label,
      },
    };
  }, [visibleRunes, strokeWidth, strokeCap, frame, intention, geometry, gematria]);

  const sendMessage = async (
    textOverride?: string,
    modeOverride?: AssistantMode,
    webSearchOverride?: boolean,
    isRetry?: boolean
  ) => {
    const text = (textOverride ?? input).trim();
    if (!text || isSending) return;
    const activeMode = modeOverride ?? mode;
    const activeWebSearch =
      typeof webSearchOverride === 'boolean' ? webSearchOverride : enableWebSearch;
    if (modeOverride) setMode(modeOverride);
    if (typeof webSearchOverride === 'boolean') setEnableWebSearch(webSearchOverride);

    let nextThread = messages;
    if (!isRetry) {
      const userMsg: AssistantMessage = {
        id: makeMsgId(),
        role: 'user',
        text,
        mode: activeMode,
        createdAt: new Date().toISOString(),
      };
      nextThread = [...messages, userMsg];
      setMessages(nextThread);
      if (!textOverride) setInput('');
    }
    setError(null);
    setIsSending(true);

    try {
      const apiMessages: AssistantChatMessageInput[] = nextThread.slice(-12).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      const res = await fetch('/api/assistant-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
          mode: activeMode,
          model,
          enableWebSearch: activeWebSearch,
          canvasContext: canvasContextPayload,
        }),
      });

      const data = (await res.json()) as AssistantChatResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Server returned ${res.status}`);
      }

      const assistantMsg: AssistantMessage = {
        id: makeMsgId(),
        role: 'assistant',
        text: data.reply,
        mode: data.mode,
        model: data.model,
        citations: data.citations,
        proposedBuild: data.proposedBuild,
        suggestedAdjustments: data.suggestedAdjustments,
        referencedRuneIds: data.referencedRuneIds,
        followUpPrompts: data.followUpPrompts,
        createdAt: data.answeredAt || new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reach the Runic Assistant.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const minimizedItems: MinimizedWindowEntry[] = [];
  if (minimized.chat) {
    minimizedItems.push({
      id: 'assistant-chat',
      label: 'Wyrd Skald',
      summary: `${messages.length} msgs`,
      onRestore: () => setMinimized((p) => ({ ...p, chat: false })),
    });
  }
  if (minimized.context) {
    minimizedItems.push({
      id: 'assistant-context',
      label: 'Live Canvas Context',
      summary: `${visibleRunes.length} active`,
      onRestore: () => setMinimized((p) => ({ ...p, context: false })),
    });
  }

  const gridClass =
    chatExpanded || contextExpanded || minimized.chat || minimized.context
      ? 'grid-cols-1'
      : 'grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px]';

  return (
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 min-w-0">
      <MinimizedWindowsBar
        items={minimizedItems}
        onRestoreAll={() => setMinimized({})}
      />

      <div className={`grid ${gridClass} gap-4 items-start min-w-0`}>
        {/* Left/Main: Conversational AI Co-Builder & Research Studio */}
        {!minimized.chat && (
          <section
            aria-label="Wyrd Skald"
            className="bg-[#111620] border border-[#1e293b] rounded-lg overflow-hidden min-w-0 flex flex-col"
          >
            {/* Header */}
            <div className="px-3.5 sm:px-4 py-2.5 border-b border-[#1e293b] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-[#22d3ee] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <h1 className="font-display text-sm sm:text-base font-semibold text-[#f1f5f9] truncate">
                    Wyrd Skald &amp; Rune-Weaver
                  </h1>
                  <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                    Free-tier Gemini counsel · Discuss builds, research epigraphy &amp; weave vector blueprints
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMessages([]);
                      setError(null);
                    }}
                    title="Clear conversation"
                    aria-label="Clear conversation"
                    className="min-h-[34px] sm:min-h-[30px] px-2 inline-flex items-center gap-1 text-[11px] font-medium rounded bg-[#0e121a] border border-[#1e293b] text-slate-400 hover:border-rose-500/60 hover:text-rose-200 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Clear</span>
                  </button>
                )}
                <WindowControls
                  windowLabel="Wyrd Skald"
                  isCollapsed={chatCollapsed}
                  onToggleCollapse={() => setChatCollapsed((c) => !c)}
                  isExpanded={chatExpanded}
                  onToggleExpand={() => {
                    setChatCollapsed(false);
                    setChatExpanded((e) => !e);
                  }}
                  onMinimize={() => setMinimized((p) => ({ ...p, chat: true }))}
                />
              </div>
            </div>

            {!chatCollapsed && (
              <div className="flex flex-col min-w-0">
                {/* Controls Bar: Mode, Free Model, Web Grounding */}
                <div className="px-3.5 sm:px-4 py-2.5 bg-[#0e121a]/70 border-b border-[#1e293b] flex flex-wrap items-center justify-between gap-2.5">
                  {/* Mode Switcher */}
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-md bg-[#0b0e14] border border-[#1e293b] w-full sm:w-auto">
                    {MODE_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const active = mode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setMode(opt.id)}
                          title={opt.desc}
                          className={`min-h-[34px] px-2.5 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-[#1e293b] text-[#22d3ee]'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="sm:hidden">{opt.shortLabel}</span>
                          <span className="hidden sm:inline">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Free-Tier Model & Web Research Grounding Toggle */}
                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                    <select
                      aria-label="Free Gemini model"
                      value={model}
                      onChange={(e) => setModel(e.target.value as AssistantModelId)}
                      className="min-h-[36px] px-2.5 text-xs font-medium rounded-md bg-[#0b0e14] border border-[#1e293b] text-[#f1f5f9] focus:outline-none focus:border-[#22d3ee] cursor-pointer flex-1 sm:flex-none"
                    >
                      {ASSISTANT_MODELS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={enableWebSearch}
                      onClick={() => setEnableWebSearch((v) => !v)}
                      title="Ground historical & linguistic answers with Google Search citations"
                      className={`min-h-[36px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                        enableWebSearch
                          ? 'bg-[#22d3ee]/10 border-[#22d3ee]/60 text-[#22d3ee]'
                          : 'bg-[#0b0e14] border-[#1e293b] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Web Research</span>
                    </button>
                  </div>
                </div>

                {!isAiConfigured && (
                  <div className="mx-3.5 sm:mx-4 mt-3 px-3 py-2.5 rounded-md bg-[#f59e0b]/10 border border-[#f59e0b]/40 flex items-start gap-2 text-xs text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-[#f59e0b] shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="leading-relaxed">
                      <span className="font-semibold">GEMINI_API_KEY</span> is not currently
                      configured on the server. Add your free-tier Gemini key in AI Studio
                      Settings &gt; Secrets to enable live AI replies.
                    </p>
                  </div>
                )}

                {/* Conversation Thread */}
                <div className="p-3.5 sm:p-4 space-y-4 max-h-[58vh] sm:max-h-[60vh] overflow-y-auto thin-scroll">
                  {messages.length === 0 ? (
                    <div className="py-4 space-y-4">
                      <div className="rounded-lg bg-[#0e121a] border border-[#1e293b] p-3.5 sm:p-4 space-y-1.5">
                        <p className="text-xs sm:text-sm font-medium text-[#f1f5f9]">
                          Consult the Wyrd Skald
                        </p>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          Ask about Elder Futhark inscriptions, compare rune pairings, critique
                          your live canvas geometry, or request a complete custom bind-rune
                          blueprint to load directly into the Forge—powered by free-tier Gemini
                          models with optional web search citations.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {STARTER_PROMPTS.map((item) => (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() => sendMessage(item.prompt, item.mode)}
                            className="text-left p-3 rounded-lg bg-[#0e121a] border border-[#1e293b] hover:border-[#22d3ee] transition-colors cursor-pointer space-y-1"
                          >
                            <span className="inline-block text-[10px] font-mono uppercase tracking-wider text-[#22d3ee]">
                              {item.mode}
                            </span>
                            <p className="text-xs font-medium text-[#f1f5f9] leading-snug">
                              {item.label}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const bpRunes = msg.proposedBuild
                        ? blueprintToPlacedRunes(msg.proposedBuild)
                        : [];
                      const bpGematria = msg.proposedBuild
                        ? analyzeGematria(bpRunes, 'ordinal')
                        : null;

                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${
                            msg.role === 'user' ? 'items-end' : 'items-start'
                          }`}
                        >
                          <div
                            className={`w-full sm:max-w-[92%] rounded-lg border p-3 sm:p-3.5 space-y-3 ${
                              msg.role === 'user'
                                ? 'bg-[#162032] border-[#2d3c54] text-[#f1f5f9]'
                                : 'bg-[#0e121a] border-[#1e293b] text-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                              <span className="font-medium text-slate-300">
                                {msg.role === 'user' ? 'You' : 'Wyrd Skald'}
                              </span>
                              {msg.model && (
                                <span className="font-mono text-[10px] text-slate-500">
                                  {msg.model}
                                </span>
                              )}
                            </div>

                            {msg.role === 'user' ? (
                              <p className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap">
                                {msg.text}
                              </p>
                            ) : (
                              <FormattedReply text={msg.text} />
                            )}

                            {/* Referenced Elder Futhark Runes (quick add to Forge) */}
                            {msg.referencedRuneIds && msg.referencedRuneIds.length > 0 && (
                              <div className="pt-2 border-t border-[#1e293b]/80 flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] text-slate-400 mr-1">
                                  Runes:
                                </span>
                                {msg.referencedRuneIds.map((rid) => {
                                  const def = RUNE_MAP[rid];
                                  if (!def) return null;
                                  return (
                                    <button
                                      key={rid}
                                      type="button"
                                      onClick={() => onAddRune(def)}
                                      disabled={runes.length >= MAX_RUNES}
                                      title={`Add ${def.name} to Forge canvas`}
                                      className="min-h-[30px] px-2 inline-flex items-center gap-1.5 rounded bg-[#111620] border border-[#1e293b] hover:border-[#22d3ee] disabled:opacity-45 text-xs text-[#f1f5f9] transition-colors cursor-pointer"
                                    >
                                      <svg
                                        viewBox="0 0 100 160"
                                        className="w-3 h-4 shrink-0"
                                        aria-hidden="true"
                                      >
                                        <path
                                          d={def.pathData}
                                          fill="none"
                                          stroke="#22d3ee"
                                          strokeWidth={11}
                                          strokeLinecap="square"
                                        />
                                      </svg>
                                      <span>{def.name}</span>
                                      <Plus className="w-3 h-3 text-slate-400" aria-hidden="true" />
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {/* Proposed Bind-Rune Blueprint Card */}
                            {msg.proposedBuild && (
                              <div className="rounded-lg bg-[#111620] border border-[#22d3ee]/40 p-3 space-y-3">
                                <div className="flex flex-col sm:flex-row gap-3 items-start">
                                  <div className="mx-auto sm:mx-0">
                                    <BlueprintPreviewSvg
                                      runes={bpRunes}
                                      strokeWidth={msg.proposedBuild.strokeWidth}
                                      strokeCap={msg.proposedBuild.strokeCap}
                                      frame={msg.proposedBuild.frame}
                                      size={112}
                                    />
                                  </div>
                                  <div className="flex-1 min-w-0 space-y-1.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <h4 className="font-display text-sm font-semibold text-[#f1f5f9]">
                                        {msg.proposedBuild.title}
                                      </h4>
                                      {bpGematria && (
                                        <span className="font-mono text-[11px] text-[#22d3ee] tabular-nums">
                                          Σ {bpGematria.rawSum} → {bpGematria.reduction.displayRoot}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-xs text-slate-300 leading-relaxed">
                                      {msg.proposedBuild.summary}
                                    </p>
                                    {msg.proposedBuild.intention && (
                                      <p className="text-[11px] text-slate-400">
                                        <span className="text-slate-300 font-medium">
                                          Intention:
                                        </span>{' '}
                                        {msg.proposedBuild.intention}
                                      </p>
                                    )}
                                    {msg.proposedBuild.historicalBasis && (
                                      <p className="text-[11px] text-slate-400">
                                        <span className="text-slate-300 font-medium">
                                          Basis:
                                        </span>{' '}
                                        {msg.proposedBuild.historicalBasis}
                                      </p>
                                    )}
                                    <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] text-slate-300">
                                      {msg.proposedBuild.runes.map((r, rIdx) => {
                                        const def = RUNE_MAP[r.runeId];
                                        return (
                                          <span
                                            key={rIdx}
                                            className="px-2 py-0.5 rounded bg-[#0b0e14] border border-[#1e293b] font-mono text-[10px]"
                                          >
                                            {def?.name ?? r.runeId}
                                            {r.rotation === 180 ? ' (Merkstave)' : ''}
                                          </span>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1e293b]">
                                  <button
                                    type="button"
                                    onClick={() => onLoadBlueprint(msg.proposedBuild!)}
                                    className="min-h-[38px] px-3 inline-flex items-center gap-1.5 text-xs font-semibold rounded-md bg-[#22d3ee] text-[#0b0e14] hover:bg-cyan-300 transition-colors cursor-pointer"
                                  >
                                    <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Load Build into Forge</span>
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Suggested Adjustments to Active Canvas */}
                            {msg.suggestedAdjustments &&
                              msg.suggestedAdjustments.length > 0 && (
                                <div className="rounded-lg bg-[#111620] border border-[#1e293b] p-3 space-y-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-[#f1f5f9]">
                                      Canvas Adjustments ({msg.suggestedAdjustments.length})
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onApplyAdjustments(msg.suggestedAdjustments!)
                                      }
                                      className="min-h-[32px] px-2.5 inline-flex items-center gap-1.5 text-xs font-semibold rounded bg-[#22d3ee]/15 border border-[#22d3ee]/60 text-[#22d3ee] hover:bg-[#22d3ee]/25 transition-colors cursor-pointer"
                                    >
                                      Apply to Forge
                                    </button>
                                  </div>
                                  <ul className="space-y-1.5">
                                    {msg.suggestedAdjustments.map((adj, aIdx) => (
                                      <li
                                        key={aIdx}
                                        className="text-[11px] text-slate-300 flex items-start justify-between gap-2"
                                      >
                                        <span>
                                          <strong className="text-[#f1f5f9]">
                                            {adj.actionLabel}:
                                          </strong>{' '}
                                          {adj.rationale}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                            {/* Web Grounding Citations */}
                            {msg.citations && msg.citations.length > 0 && (
                              <div className="pt-2 border-t border-[#1e293b]/80 space-y-1.5">
                                <p className="text-[11px] font-medium text-slate-400">
                                  Grounded Web Sources
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {msg.citations.map((cite) => (
                                    <a
                                      key={cite.url}
                                      href={cite.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#111620] border border-[#1e293b] hover:border-[#22d3ee] text-[11px] text-[#22d3ee] max-w-full transition-colors"
                                    >
                                      <span className="truncate max-w-[220px]">
                                        {cite.title}
                                      </span>
                                      <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                                    </a>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Clickable Follow-up Prompts */}
                            {msg.followUpPrompts && msg.followUpPrompts.length > 0 && (
                              <div className="pt-1 flex flex-wrap gap-1.5">
                                {msg.followUpPrompts.map((fp) => (
                                  <button
                                    key={fp}
                                    type="button"
                                    disabled={isSending}
                                    onClick={() => sendMessage(fp)}
                                    className="text-left min-h-[32px] px-2.5 py-1 rounded-md bg-[#111620] border border-[#1e293b] hover:border-[#22d3ee] text-[11px] text-slate-300 hover:text-white transition-colors cursor-pointer disabled:opacity-45"
                                  >
                                    {fp}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}

                  {isSending && (
                    <div className="rounded-lg bg-[#0e121a] border border-[#1e293b] p-3 flex items-center gap-2.5 text-xs text-slate-300">
                      <Loader2 className="w-4 h-4 text-[#22d3ee] animate-spin shrink-0" aria-hidden="true" />
                      <span>
                        Consulting Elder Futhark records{enableWebSearch ? ' & web sources' : ''}…
                      </span>
                    </div>
                  )}

                  {error && (
                    <div className="rounded-lg bg-rose-950/35 border border-rose-500/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-rose-200">
                      <span className="leading-relaxed">{error}</span>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {enableWebSearch && (
                          <button
                            type="button"
                            onClick={() => {
                              const lastUser = [...messages]
                                .reverse()
                                .find((m) => m.role === 'user');
                              if (lastUser) {
                                sendMessage(lastUser.text, lastUser.mode, false, true);
                              } else {
                                setEnableWebSearch(false);
                                setError(null);
                              }
                            }}
                            className="min-h-[30px] px-2.5 inline-flex items-center gap-1 rounded bg-[#22d3ee]/15 border border-[#22d3ee]/50 text-[#22d3ee] hover:bg-[#22d3ee]/25 shrink-0 cursor-pointer"
                          >
                            <span>Retry Direct</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const lastUser = [...messages]
                              .reverse()
                              .find((m) => m.role === 'user');
                            if (lastUser) {
                              sendMessage(lastUser.text, lastUser.mode, enableWebSearch, true);
                            }
                          }}
                          className="min-h-[30px] px-2.5 inline-flex items-center gap-1 rounded bg-rose-500/20 border border-rose-400/50 text-rose-100 hover:bg-rose-500/30 shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                          <span>Retry</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div ref={threadEndRef} />
                </div>

                {/* Composer */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendMessage();
                  }}
                  className="p-3 sm:p-3.5 border-t border-[#1e293b] bg-[#0e121a]/80 flex flex-col sm:flex-row gap-2"
                >
                  <textarea
                    rows={2}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        sendMessage();
                      }
                    }}
                    placeholder="Ask about bind-rune builds, historical inscriptions, Rune Poems, or critique your canvas…"
                    className="flex-1 min-h-[48px] max-h-32 px-3 py-2 text-xs sm:text-sm rounded-md bg-[#0b0e14] border border-[#1e293b] text-[#f1f5f9] placeholder:text-slate-500 focus:outline-none focus:border-[#22d3ee] resize-y"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || isSending}
                    className="min-h-[44px] sm:min-h-[48px] px-4 inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold rounded-md bg-[#22d3ee] text-[#0b0e14] hover:bg-cyan-300 disabled:bg-[#1e293b] disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
                  >
                    {isSending ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>Send</span>
                  </button>
                </form>
              </div>
            )}
          </section>
        )}

        {/* Right/Secondary: Live Canvas Context & Quick Actions */}
        {!minimized.context && (
          <aside
            aria-label="Live Canvas Context"
            className="bg-[#111620] border border-[#1e293b] rounded-lg overflow-hidden min-w-0"
          >
            <div className="px-3.5 py-2.5 border-b border-[#1e293b] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display text-xs sm:text-sm font-semibold text-[#f1f5f9] truncate">
                  Active Forge Context
                </h2>
                <span className="font-mono text-[11px] tabular-nums text-slate-400">
                  {visibleRunes.length}/{MAX_RUNES}
                </span>
              </div>
              <WindowControls
                windowLabel="Active Forge Context"
                isCollapsed={contextCollapsed}
                onToggleCollapse={() => setContextCollapsed((c) => !c)}
                isExpanded={contextExpanded}
                onToggleExpand={() => {
                  setContextCollapsed(false);
                  setContextExpanded((e) => !e);
                }}
                onMinimize={() => setMinimized((p) => ({ ...p, context: true }))}
              />
            </div>

            {!contextCollapsed && (
              <div className="p-3.5 space-y-3.5">
                <div className="flex items-center gap-3">
                  <BlueprintPreviewSvg
                    runes={runes}
                    strokeWidth={strokeWidth}
                    strokeCap={strokeCap}
                    frame={frame}
                    size={88}
                  />
                  <div className="min-w-0 flex-1 space-y-1 text-xs">
                    <p className="font-medium text-[#f1f5f9] truncate">
                      {visibleRunes.length > 0
                        ? visibleRunes
                            .map((r) => RUNE_MAP[r.runeId]?.name ?? r.runeId)
                            .join(' + ')
                        : 'Empty Forge Canvas'}
                    </p>
                    <p className="font-mono text-[11px] text-[#22d3ee] tabular-nums">
                      Σ {gematria.rawSum} → {gematria.reduction.displayRoot} ·{' '}
                      {getSolfeggioToneForRoot(gematria.reduction.root || 1).freqHz} Hz
                    </p>
                    <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                      {geometry.intersections.length} crossings ·{' '}
                      {geometry.sharedStaves.length} shared staves
                    </p>
                    <button
                      type="button"
                      onClick={onOpenForge}
                      className="text-[11px] font-medium text-[#22d3ee] hover:text-cyan-300 cursor-pointer"
                    >
                      Open in Forge →
                    </button>
                  </div>
                </div>

                {intention.trim() && (
                  <div className="px-2.5 py-2 rounded-md bg-[#0b0e14] border border-[#1e293b] text-[11px] text-slate-300">
                    <span className="text-slate-400">Intention:</span> {intention.trim()}
                  </div>
                )}

                <div className="space-y-1.5 pt-2 border-t border-[#1e293b]">
                  <p className="text-[11px] font-medium text-slate-400">
                    Quick Assistant Prompts
                  </p>
                  <button
                    type="button"
                    disabled={isSending || visibleRunes.length === 0}
                    onClick={() =>
                      sendMessage(
                        'Critique my current Forge canvas build: inspect stave alignment, phantom rune risks, Merkstave polarity, and give concrete coordinate adjustments if needed.',
                        'critique'
                      )
                    }
                    className="w-full min-h-[36px] px-2.5 text-left text-xs rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    Critique my current bind-rune
                  </button>
                  <button
                    type="button"
                    disabled={isSending || visibleRunes.length === 0}
                    onClick={() =>
                      sendMessage(
                        'Suggest one complementary Elder Futhark rune to integrate with my current Forge build, or redesign the layout for cleaner shared-stave symmetry.',
                        'build'
                      )
                    }
                    className="w-full min-h-[36px] px-2.5 text-left text-xs rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    Suggest a complementary variation
                  </button>
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() =>
                      sendMessage(
                        'Explain the historical Rune Poems (Old Norwegian, Old Icelandic, Anglo-Saxon) and Proto-Germanic roots for the runes on my canvas.',
                        'research'
                      )
                    }
                    className="w-full min-h-[36px] px-2.5 text-left text-xs rounded-md bg-[#0e121a] border border-[#1e293b] text-slate-200 hover:border-[#22d3ee] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    Research Rune Poem &amp; Proto-Germanic roots
                  </button>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
    </main>
  );
}
