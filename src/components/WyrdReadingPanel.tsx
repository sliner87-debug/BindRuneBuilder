import { generateWyrdReadingDirect } from '../lib/directGemini';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { RUNE_MAP } from '../data/elderFuthark';
import type { BilateralSymmetryReport } from '../lib/geometry';
import { toGeometryPayload, type GeometryReport } from '../lib/geometry';
import type { GematriaReport } from '../lib/gematria';
import { getSolfeggioToneForRoot } from '../lib/solfeggio';
import {
  WYRD_PRACTICES,
  WYRD_VOICES,
  type PlacedRunePayload,
  type WyrdPracticeMode,
  type WyrdReadingResponse,
  type WyrdVoiceId,
} from '../shared/providers';
import {
  computeCompositionHash,
  isRuneMerkstave,
  type FrameConfig,
  type PlacedRune,
  type StrokeCapMode,
} from '../types/forge';
import { WindowControls } from './WindowControls';

interface WyrdReadingPanelProps {
  runes: PlacedRune[];
  strokeWidth: number;
  strokeCap: StrokeCapMode;
  frame: FrameConfig;
  intention: string;
  geometry: GeometryReport;
  gematria: GematriaReport;
  symmetry: BilateralSymmetryReport;
  analysisSummary?: string;
  isAiConfigured: boolean;
  triggerSeq?: number;
  onMinimize?: () => void;
  expanded?: boolean;
}

const LOCAL_PRACTICE_CUES: Record<
  WyrdPracticeMode,
  {
    cadenceTip: string;
    breathNote: string;
    traditionNote: string;
  }
> = {
  galdr: {
    cadenceTip:
      'Hold each stressed vowel for 3–4 seconds before transitioning cleanly to the next consonant.',
    breathNote:
      'Breathe from the lower ribs; pitch upright runes clearly forward and drop Merkstave staves a half-step deeper.',
    traditionNote:
      'Old Norse galdrar ("chanted charms") pair carved staves with steady, pitched vocal resonance.',
  },
  seidr: {
    cadenceTip:
      'Drop into a low, hushed rhythmic hum, letting the consonants thread smoothly into one continuous breath-cycle.',
    breathNote:
      'Keep a quiet, steady inhale-to-exhale ratio (4 counts in, 8 counts softly voiced) to cultivate trance focus.',
    traditionNote:
      'Attested seiðr & varðlokkur ("ward-songs") use repetitive, entraining vocal cadence to weave awareness.',
  },
  geidr: {
    cadenceTip:
      'Pulse each rune on an audible spinal exhale, emphasizing aspirated breaths (f, th, h) and resonant chest humming.',
    breathNote:
      'Anchor posture firmly along the spine; draw a quiet threshold pause between runes before releasing the final sound.',
    traditionNote:
      'Geiðr denotes ecstatic threshold breathwork paired with galdr-style rune voicing; keep breath grounded and unforced.',
  },
  consecration: {
    cadenceTip:
      'Speak each rune name cleanly once as you trace or carve its strokes, sealing with the combined formula.',
    breathNote:
      'Exhale gently across the talisman surface on the final syllable to mark completion of the stave.',
    traditionNote:
      'Echoes Migration- and Viking-Age epigraphic carving formulas uniting stroke, spoken name, and stated intent.',
  },
};

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function WyrdReadingPanel({
  runes,
  strokeWidth,
  strokeCap,
  frame,
  intention,
  geometry,
  gematria,
  symmetry,
  analysisSummary,
  isAiConfigured,
  triggerSeq = 0,
  onMinimize,
  expanded = false,
}: WyrdReadingPanelProps) {
  const [voice, setVoice] = useState<WyrdVoiceId>('Charon');
  const [practice, setPractice] = useState<WyrdPracticeMode>('galdr');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState<WyrdReadingResponse | null>(null);
  const [readingHash, setReadingHash] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<0.9 | 1 | 1.15>(1);
  const [activeDetailTab, setActiveDetailTab] = useState<'guide' | 'script'>('guide');
  const [showLocalBlueprint, setShowLocalBlueprint] = useState(true);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastTriggerSeqRef = useRef(triggerSeq);

  const visibleRunes = useMemo(() => runes.filter((r) => !r.hidden), [runes]);

  const localVocalBlueprint = useMemo(() => {
    const items = visibleRunes
      .map((placed) => {
        const def = RUNE_MAP[placed.runeId];
        if (!def) return null;
        const isMerkstave = isRuneMerkstave(
          placed.rotation,
          def.isRotationallySymmetrical
        );
        return {
          uid: placed.uid,
          def,
          isMerkstave,
        };
      })
      .filter(
        (x): x is { uid: string; def: NonNullable<(typeof RUNE_MAP)[string]>; isMerkstave: boolean } =>
          Boolean(x)
      );

    return {
      items,
      combinedSyllables: items.map((i) => i.def.pronounceSimple).join(' · '),
      combinedIpa: items.map((i) => i.def.ipa).join(' · '),
      hasMerkstave: items.some((i) => i.isMerkstave),
    };
  }, [visibleRunes]);

  const currentHash = computeCompositionHash(
    runes,
    strokeWidth,
    strokeCap,
    frame,
    intention
  );
  const isCompositionStale = Boolean(
    reading && readingHash && readingHash !== currentHash
  );
  const isPracticeStale = Boolean(reading && reading.practice !== practice);
  const isStale = isCompositionStale || isPracticeStale;

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const handleGenerateReading = async (
    overrideVoice?: WyrdVoiceId,
    overridePractice?: WyrdPracticeMode
  ) => {
    if (visibleRunes.length === 0 || isLoading) return;
    const chosenVoice = overrideVoice ?? voice;
    const chosenPractice = overridePractice ?? practice;
    setIsCollapsed(false);
    setIsLoading(true);
    setError(null);

    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }

    try {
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

      const tone = getSolfeggioToneForRoot(gematria.reduction.root || 1);
      const res = await fetch('/api/wyrd-reading', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          runes: payloadRunes,
          frame,
          intention: intention.trim(),
          voice: chosenVoice,
          practice: chosenPractice,
          geometry: toGeometryPayload(geometry),
          gematria: {
            rawSum: gematria.rawSum,
            reducedRoot: gematria.reduction.displayRoot,
            solfeggioHz: tone.freqHz,
          },
          symmetry: {
            symmetryPct: symmetry.symmetryPct,
            verdictLabel: symmetry.verdictLabel,
            leftWeightPct: symmetry.leftWeightPct,
            rightWeightPct: symmetry.rightWeightPct,
          },
          analysisSummary,
        }),
      });

      const data = (await res.json()) as WyrdReadingResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Server returned ${res.status}`);
      }

      const nextUrl = base64ToBlobUrl(data.audioBase64, data.mimeType);
      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
      setReading(data);
      setReadingHash(currentHash);
      setCurrentTime(0);
      setDuration(0);
      setActiveDetailTab('guide');

      window.setTimeout(() => {
        const el = audioRef.current;
        if (!el) return;
        el.playbackRate = playbackRate;
        el.play().catch(() => {
          // Mobile browsers may require an explicit tap on Play
        });
      }, 60);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to generate Wyrd-Weaver reading.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (triggerSeq > 0 && triggerSeq !== lastTriggerSeqRef.current) {
      lastTriggerSeqRef.current = triggerSeq;
      setIsCollapsed(false);
      handleGenerateReading();
    }
  }, [triggerSeq]);

  const handleTogglePlay = () => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    if (el.paused) {
      el.playbackRate = playbackRate;
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const handleReplay = () => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    el.currentTime = 0;
    el.playbackRate = playbackRate;
    el.play().catch(() => {});
  };

  const handleDownloadWav = () => {
    if (!audioUrl) return;
    const link = document.createElement('a');
    link.href = audioUrl;
    link.download = `wyrd-weaver-${practice}-${voice.toLowerCase()}.wav`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const activePracticeMeta =
    WYRD_PRACTICES.find((p) => p.id === practice) ?? WYRD_PRACTICES[0];
  const localPracticeCue = LOCAL_PRACTICE_CUES[practice];

  return (
    <section
      id="wyrd-reading-panel"
      aria-label="Wyrd-Weaver spoken reading and vocal guides"
      className={`${
        expanded || isExpanded ? 'max-w-[760px]' : 'max-w-[600px]'
      } mx-auto bg-[#111620] border border-[#1e293b] rounded-lg overflow-hidden`}
    >
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="auto"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        />
      )}

      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-[#1e293b] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Volume2 className="w-4 h-4 text-[#22d3ee] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="font-display text-xs sm:text-sm font-semibold text-[#f1f5f9] truncate">
              Wyrd-Weaver Voice &amp; Vocal Guide
            </h3>
            {isCollapsed && (
              <p className="text-[11px] text-slate-400 truncate">
                {activePracticeMeta.label}
                {reading
                  ? ` · ${reading.voice} · ${isPlaying ? 'Speaking now' : 'Ready to play'}`
                  : localVocalBlueprint.combinedSyllables
                    ? ` · ${localVocalBlueprint.combinedSyllables}`
                    : ''}
              </p>
            )}
          </div>
        </div>

        <WindowControls
          windowLabel="Wyrd-Weaver voice & vocal guide"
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

      {!isCollapsed && (
        <div className="p-3.5 sm:p-4 space-y-3.5">
          {/* Practice Tradition Selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-medium text-slate-300">Vocal Practice &amp; Tradition</span>
              <span className="text-slate-400 truncate">{activePracticeMeta.subtitle}</span>
            </div>
            <div
              role="group"
              aria-label="Select vocal practice tradition"
              className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-md bg-[#0b0e14] border border-[#1e293b]"
            >
              {WYRD_PRACTICES.map((mode) => {
                const active = practice === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    disabled={isLoading}
                    onClick={() => setPractice(mode.id)}
                    className={`min-h-[38px] px-2.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap truncate ${
                      active
                        ? 'bg-[#22d3ee] text-[#0b0e14] font-semibold'
                        : 'text-slate-300 hover:text-[#f1f5f9] hover:bg-[#1a2232]'
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Speaker selector + Generate trigger */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="flex-1 min-w-0">
              <label htmlFor="wyrd-voice-select" className="sr-only">
                Select Wyrd-Weaver speaker voice
              </label>
              <select
                id="wyrd-voice-select"
                value={voice}
                disabled={isLoading}
                onChange={(e) => setVoice(e.target.value as WyrdVoiceId)}
                className="w-full min-h-[40px] px-2.5 text-xs font-medium rounded-md bg-[#0b0e14] border border-[#1e293b] text-[#f1f5f9] focus:outline-none focus:border-[#22d3ee] cursor-pointer"
              >
                {WYRD_VOICES.map((v) => (
                  <option key={v.id} value={v.id} className="bg-[#0b0e14]">
                    {v.label} — {v.note}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={visibleRunes.length === 0 || isLoading || !isAiConfigured}
              onClick={() => handleGenerateReading()}
              className="min-h-[40px] px-3.5 inline-flex items-center justify-center gap-2 text-xs font-semibold rounded-md bg-[#22d3ee] text-[#0b0e14] hover:bg-cyan-300 disabled:bg-[#1e293b] disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {isLoading
                  ? 'Weaving Voice…'
                  : reading
                    ? 'New Spoken Reading'
                    : `Hear ${activePracticeMeta.label} Reading`}
              </span>
            </button>
          </div>

          {!isAiConfigured && (
            <p className="text-xs text-amber-200 bg-[#f59e0b]/10 border border-[#f59e0b]/35 rounded-md px-3 py-2">
              Configure <span className="font-mono text-[#f59e0b]">GEMINI_API_KEY</span>{' '}
              in Settings &gt; Secrets to enable spoken Wyrd-Weaver audio. Instant rune pronunciation guides below remain active.
            </p>
          )}

          {visibleRunes.length === 0 ? (
            <p className="text-xs text-slate-400">
              Place at least one visible rune on the canvas to preview its pronunciation and invoke a spoken Wyrd-Weaver reading.
            </p>
          ) : (
            /* Instant Live Vocal Pronunciation Blueprint (always available pre-TTS) */
            <div className="pt-2.5 border-t border-[#1e293b] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-200">
                    Live Pronunciation Blueprint · {activePracticeMeta.label}
                  </p>
                  <p className="text-xs font-mono text-[#22d3ee] break-words mt-0.5">
                    {localVocalBlueprint.combinedSyllables}
                  </p>
                  <p className="text-[11px] font-mono text-slate-400 break-words">
                    {localVocalBlueprint.combinedIpa}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLocalBlueprint((s) => !s)}
                  className="min-h-[34px] px-2.5 inline-flex items-center gap-1 text-[11px] font-medium rounded bg-[#0e121a] border border-[#1e293b] text-slate-300 hover:border-[#22d3ee] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{showLocalBlueprint ? 'Hide Cues' : 'Show Cues'}</span>
                  {showLocalBlueprint ? (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>

              {showLocalBlueprint && (
                <div className="space-y-2.5">
                  <div className="text-xs text-slate-300 leading-relaxed space-y-1">
                    <p>
                      <span className="text-slate-400 font-medium">Delivery:</span>{' '}
                      {localPracticeCue.cadenceTip}
                    </p>
                    <p>
                      <span className="text-slate-400 font-medium">Breath &amp; Context:</span>{' '}
                      {localPracticeCue.breathNote} {localPracticeCue.traditionNote}
                    </p>
                    {localVocalBlueprint.hasMerkstave && (
                      <p className="text-[#f59e0b]">
                        Merkstave note: Active inverted runes should be voiced softly on a descending pitch or inward pause to acknowledge shadow tension.
                      </p>
                    )}
                  </div>

                  <ul className="divide-y divide-[#1e293b] border-t border-[#1e293b]">
                    {localVocalBlueprint.items.map(({ uid, def, isMerkstave }) => (
                      <li key={uid} className="py-2 space-y-0.5 text-xs">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-medium text-[#f1f5f9]">
                            {def.name}
                            {isMerkstave && (
                              <span className="text-[#f59e0b]"> (Merkstave)</span>
                            )}
                            <span aria-hidden="true" className="mx-1.5 text-slate-600">
                              ·
                            </span>
                            <span className="text-slate-400 font-normal">{def.protoName}</span>
                            <span aria-hidden="true" className="mx-1.5 text-slate-600">
                              ·
                            </span>
                            <span className="font-mono text-[#22d3ee]">{def.pronounceSimple}</span>
                          </span>
                          <span className="font-mono text-[11px] text-slate-400">
                            {def.ipa}
                          </span>
                        </div>
                        <p className="text-slate-300 leading-relaxed">{def.vocalCue}</p>
                        <p className="font-mono text-[11px] text-slate-400">
                          Chant: {def.chantFormula}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-md bg-rose-950/35 border border-rose-500/40 p-3 flex items-start justify-between gap-2.5 text-xs text-rose-200"
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="leading-relaxed">{error}</span>
              </div>
              <button
                type="button"
                onClick={() => handleGenerateReading()}
                className="min-h-[30px] px-2.5 rounded bg-rose-500/20 border border-rose-400/50 text-rose-100 hover:bg-rose-500/30 shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Audio Player + Tailored AI Guide & Spoken Script */}
          {reading && audioUrl && (
            <div className="space-y-3 pt-3 border-t border-[#1e293b]">
              {isStale && (
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#f59e0b]">
                  <span>
                    {isPracticeStale && !isCompositionStale
                      ? `Switched to ${activePracticeMeta.label} — refresh audio for a tailored ${activePracticeMeta.label} reading.`
                      : 'Canvas changed since this spoken reading was cast.'}
                  </span>
                  <button
                    type="button"
                    disabled={isLoading || visibleRunes.length === 0}
                    onClick={() => handleGenerateReading()}
                    className="font-semibold underline hover:text-amber-300 cursor-pointer shrink-0"
                  >
                    Refresh audio
                  </button>
                </div>
              )}

              {/* Speaker Transport Controls */}
              <div className="p-2.5 sm:p-3 rounded-md bg-[#0e121a] border border-[#1e293b] space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className={`min-h-[36px] px-3 inline-flex items-center gap-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                      isPlaying
                        ? 'bg-[#f59e0b]/15 border-[#f59e0b] text-[#f59e0b]'
                        : 'bg-[#22d3ee]/15 border-[#22d3ee]/70 text-[#22d3ee] hover:bg-[#22d3ee]/25'
                    }`}
                  >
                    {isPlaying ? (
                      <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    )}
                    <span>{isPlaying ? 'Pause' : 'Play'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReplay}
                    title="Restart reading from beginning"
                    aria-label="Restart spoken reading"
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md bg-[#111620] border border-[#1e293b] text-slate-300 hover:border-[#22d3ee] hover:text-white transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  <div className="flex-1 min-w-[110px] flex items-center gap-2">
                    <input
                      type="range"
                      aria-label="Audio playback progress"
                      min={0}
                      max={duration || 1}
                      step={0.1}
                      value={Math.min(currentTime, duration || 1)}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setCurrentTime(next);
                        if (audioRef.current) audioRef.current.currentTime = next;
                      }}
                      className="draft-slider"
                    />
                    <span className="font-mono text-[11px] tabular-nums text-slate-400 whitespace-nowrap shrink-0">
                      {formatTime(currentTime)} / {formatTime(duration)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span>Speaker:</span>
                    <span className="text-slate-200 font-medium">{reading.voice}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-300">
                      {WYRD_PRACTICES.find((p) => p.id === reading.practice)?.label ??
                        reading.practice}
                    </span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPlaybackRate((r) =>
                          r === 1 ? 0.9 : r === 0.9 ? 1.15 : 1
                        )
                      }
                      title="Cycle narration speed"
                      className="font-mono tabular-nums px-1.5 py-0.5 rounded bg-[#111620] border border-[#1e293b] text-slate-300 hover:border-[#22d3ee] cursor-pointer"
                    >
                      {playbackRate}x
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadWav}
                    className="inline-flex items-center gap-1 text-slate-300 hover:text-[#22d3ee] transition-colors cursor-pointer"
                  >
                    <Download className="w-3 h-3" aria-hidden="true" />
                    <span>WAV</span>
                  </button>
                </div>
              </div>

              {/* Tab Switch: Tailored Vocal & Practice Guide vs Spoken Script */}
              <div
                role="tablist"
                aria-label="Reading details"
                className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[#0b0e14] border border-[#1e293b]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeDetailTab === 'guide'}
                  onClick={() => setActiveDetailTab('guide')}
                  className={`min-h-[36px] px-2.5 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    activeDetailTab === 'guide'
                      ? 'bg-[#1a2232] text-[#22d3ee]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Vocal &amp; Practice Guide</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeDetailTab === 'script'}
                  onClick={() => setActiveDetailTab('script')}
                  className={`min-h-[36px] px-2.5 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    activeDetailTab === 'script'
                      ? 'bg-[#1a2232] text-[#22d3ee]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Spoken Script</span>
                </button>
              </div>

              {activeDetailTab === 'guide' && reading.vocalGuide && (
                <div className="space-y-3 text-xs text-slate-200 leading-relaxed">
                  {/* Formula & Overall Cadence */}
                  <div className="space-y-1.5 pb-3 border-b border-[#1e293b]">
                    <p className="text-[11px] font-medium text-slate-400">
                      Combined Stave Formula
                    </p>
                    <p className="font-mono text-sm text-[#22d3ee] break-words">
                      {reading.vocalGuide.phoneticChant}
                    </p>
                    <p className="font-mono text-[11px] text-slate-400 break-words">
                      {reading.vocalGuide.ipaSummary}
                    </p>
                    <p className="text-slate-300 pt-1">
                      {reading.vocalGuide.overallCadence}
                    </p>
                  </div>

                  {/* Tradition Application */}
                  <div className="space-y-2 pb-3 border-b border-[#1e293b]">
                    <h4 className="font-display text-xs sm:text-sm font-semibold text-[#f1f5f9]">
                      Applying to {reading.vocalGuide.practiceApplication.traditionTitle}
                    </h4>
                    <div className="space-y-1.5">
                      <p>
                        <span className="text-slate-400 font-medium">Posture &amp; Breath:</span>{' '}
                        {reading.vocalGuide.practiceApplication.postureAndBreath}
                      </p>
                      <p>
                        <span className="text-slate-400 font-medium">Vocal Technique:</span>{' '}
                        {reading.vocalGuide.practiceApplication.vocalTechnique}
                      </p>
                      <p>
                        <span className="text-slate-400 font-medium">Ritual Practice:</span>{' '}
                        {reading.vocalGuide.practiceApplication.ritualStep}
                      </p>
                      <p className="text-slate-400">
                        <span className="font-medium text-slate-300">Historical Context:</span>{' '}
                        {reading.vocalGuide.practiceApplication.historicalNote}
                      </p>
                    </div>
                  </div>

                  {/* Rune-by-Rune Vocal Articulation */}
                  <div className="space-y-1.5">
                    <h4 className="text-[11px] font-medium text-slate-400">
                      Rune-by-Rune Articulation
                    </h4>
                    <ul className="divide-y divide-[#1e293b]">
                      {reading.vocalGuide.runePronunciations.map((rp, idx) => (
                        <li key={`${rp.name}-${idx}`} className="py-2 space-y-0.5">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="font-medium text-[#f1f5f9]">
                              {rp.name}
                              <span aria-hidden="true" className="mx-1.5 text-slate-600">
                                ·
                              </span>
                              <span className="text-slate-400 font-normal">
                                {rp.protoName}
                              </span>
                              <span aria-hidden="true" className="mx-1.5 text-slate-600">
                                ·
                              </span>
                              <span className="font-mono text-[#22d3ee]">{rp.howToSay}</span>
                            </span>
                            <span className="font-mono text-[11px] text-slate-400">
                              {rp.ipa}
                            </span>
                          </div>
                          <p className="text-slate-300">{rp.vocalTip}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {activeDetailTab === 'script' && (
                <div className="p-3.5 rounded-md bg-[#0b0e14] border border-[#1e293b] space-y-2.5 text-xs sm:text-[13px] text-slate-200 leading-relaxed">
                  {reading.script
                    .split(/\n+/)
                    .filter((p) => p.trim().length > 0)
                    .map((para, idx) => (
                      <p key={idx}>{para.trim()}</p>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
