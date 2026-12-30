import { useEffect, useMemo, useRef, useState } from 'react';
import { AudioWaveform, Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import type { GematriaReport } from '../lib/gematria';
import {
  getSolfeggioMatch,
  SOLFEGGIO_SCALE,
  SolfeggioAudioEngine,
  type SolfeggioProfile,
} from '../lib/solfeggio';
import { WindowControls } from './WindowControls';

interface SolfeggioPlayerProps {
  report: GematriaReport;
}

const PROFILES: Array<{ id: SolfeggioProfile; label: string }> = [
  { id: 'pure', label: 'Pure Sine' },
  { id: 'harmonic', label: 'Harmonic Drone' },
  { id: 'pulse', label: 'Breathing Pulse' },
];

export function SolfeggioPlayer({ report }: SolfeggioPlayerProps) {
  const match = useMemo(() => getSolfeggioMatch(report), [report]);
  const [overrideRoot, setOverrideRoot] = useState<number | null>(null);
  const [profile, setProfile] = useState<SolfeggioProfile>('harmonic');
  const [volumePct, setVolumePct] = useState<number>(45);
  const [includeMerkstave, setIncludeMerkstave] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const engineRef = useRef<SolfeggioAudioEngine | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeTone = useMemo(() => {
    if (overrideRoot !== null) {
      return SOLFEGGIO_SCALE.find((t) => t.root === overrideRoot) ?? match.primaryTone;
    }
    return match.primaryTone;
  }, [overrideRoot, match.primaryTone]);

  const isSyncedToBindRune = overrideRoot === null || overrideRoot === match.primaryTone.root;
  const counterFreqHz =
    includeMerkstave && match.merkstaveTone && match.merkstaveTone.freqHz !== activeTone.freqHz
      ? match.merkstaveTone.freqHz
      : null;

  const getEngine = () => {
    if (!engineRef.current) {
      engineRef.current = new SolfeggioAudioEngine();
    }
    return engineRef.current;
  };

  // Dispose audio engine on unmount
  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Stop playback if canvas has zero active runes while synced
  useEffect(() => {
    if (report.activeCount === 0 && overrideRoot === null && isPlaying) {
      engineRef.current?.stop();
      setIsPlaying(false);
    }
  }, [report.activeCount, overrideRoot, isPlaying]);

  // Smoothly restart oscillator parameters when frequency, profile, or Merkstave blend changes while playing
  useEffect(() => {
    if (!isPlaying) return;
    getEngine().start({
      freqHz: activeTone.freqHz,
      profile,
      volume: volumePct / 100,
      masterPulseHz: isSyncedToBindRune ? match.masterPulseHz : null,
      counterFreqHz,
    });
  }, [
    isPlaying,
    activeTone.freqHz,
    profile,
    isSyncedToBindRune,
    match.masterPulseHz,
    counterFreqHz,
    // volume handled smoothly via setVolume below
  ]);

  // Smoothly update volume without restarting oscillators
  useEffect(() => {
    if (!isPlaying) return;
    engineRef.current?.setVolume(volumePct / 100);
  }, [volumePct, isPlaying]);

  // Live oscilloscope / harmonic wave drawing
  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = 280;
    const height = 44;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const drawStaticIdle = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();

      // Subtle reference harmonic curve matching the tone root
      const cycles = 1 + activeTone.root * 0.45;
      ctx.strokeStyle = isPlaying ? '#22d3ee' : 'rgba(34, 211, 238, 0.35)';
      ctx.lineWidth = isPlaying ? 1.75 : 1.25;
      ctx.beginPath();
      for (let x = 0; x <= width; x++) {
        const t = x / width;
        const env = Math.sin(t * Math.PI);
        const y =
          height / 2 +
          Math.sin(t * Math.PI * 2 * cycles) * (isPlaying ? 13 : 8) * env;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!isPlaying || reducedMotion) {
      drawStaticIdle();
      return;
    }

    const buffer = new Uint8Array(new ArrayBuffer(256));
    let rafId = 0;

    const renderFrame = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();

      const hasData = engineRef.current?.getTimeDomainData(buffer) ?? false;
      ctx.strokeStyle = counterFreqHz ? '#f59e0b' : '#22d3ee';
      ctx.lineWidth = 1.75;
      ctx.beginPath();

      if (hasData) {
        const len = buffer.length;
        for (let i = 0; i < len; i++) {
          const x = (i / (len - 1)) * width;
          const v = (buffer[i] - 128) / 128;
          const y = height / 2 + v * (height * 0.85);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, activeTone.root, counterFreqHz]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      engineRef.current?.stop();
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
    }
  };

  return (
    <div className="border-t border-[#1e293b] bg-[#0e121a]/80 p-3.5 sm:p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Active Frequency Identity + Play Button */}
        <div className="flex items-start justify-between gap-3 min-w-0">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <button
              type="button"
              disabled={report.activeCount === 0 && overrideRoot === null}
              onClick={handleTogglePlay}
              className={`min-h-[40px] px-3.5 sm:px-4 inline-flex items-center gap-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${
                isPlaying
                  ? 'bg-[#f59e0b]/15 border-[#f59e0b] text-[#f59e0b] hover:bg-[#f59e0b]/25'
                  : 'bg-[#22d3ee] border-[#22d3ee] text-[#0b0e14] hover:bg-cyan-300'
              }`}
            >
              {isPlaying ? (
                <Square className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
              )}
              <span>
                {isPlaying
                  ? `Stop ${activeTone.freqHz} Hz`
                  : report.activeCount > 0 || overrideRoot !== null
                    ? `Play ${activeTone.freqHz} Hz`
                    : 'Add Runes to Play'}
              </span>
            </button>

            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f1f5f9]">
                  <AudioWaveform className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
                  <span>Solfeggio Resonance</span>
                </span>
                <span className="font-mono text-xs tabular-nums text-[#22d3ee]">
                  {activeTone.freqHz} Hz · {activeTone.syllable}
                </span>
                <span className="text-[11px] text-slate-400">
                  Root {activeTone.root} (digit sum {activeTone.digitRoot})
                </span>
              </div>
              {!isCollapsed && (
                <>
                  <p className="text-xs text-slate-400">
                    <span className="text-slate-200 font-medium">{activeTone.quality}</span>
                    <span aria-hidden="true"> — </span>
                    <span>{activeTone.correspondence}</span>
                  </p>
                  {isSyncedToBindRune && match.masterNote && (
                    <p className="font-mono text-[11px] text-[#f59e0b]">
                      {match.masterNote}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="lg:hidden shrink-0">
            <WindowControls
              windowLabel="Solfeggio resonance player"
              isCollapsed={isCollapsed}
              onToggleCollapse={() => setIsCollapsed((c) => !c)}
              isExpanded={isExpanded}
              onToggleExpand={() => {
                setIsCollapsed(false);
                setIsExpanded((e) => !e);
              }}
            />
          </div>
        </div>

        {/* Right: Waveform + Profile + Volume */}
        {!isCollapsed && (
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <canvas
            ref={waveCanvasRef}
            aria-hidden="true"
            className={`${
              isExpanded ? 'w-full sm:w-[320px] h-[56px]' : 'w-full sm:w-[240px] h-[44px]'
            } rounded bg-[#0b0e14] border border-[#1e293b]`}
          />

          <div
            role="group"
            aria-label="Resonance synthesis profile"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#0b0e14] border border-[#1e293b]"
          >
            {PROFILES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setProfile(p.id)}
                className={`min-h-[32px] px-2.5 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  profile === p.id
                    ? 'bg-[#1e293b] text-[#f1f5f9]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 min-w-[120px]">
            <Volume2 className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <label htmlFor="solfeggio-volume" className="sr-only">
              Resonance Volume
            </label>
            <input
              id="solfeggio-volume"
              type="range"
              min={5}
              max={100}
              step={5}
              value={volumePct}
              onChange={(e) => setVolumePct(Number(e.target.value))}
              className="draft-slider w-20"
            />
            <span className="font-mono text-[11px] tabular-nums text-slate-300 w-8 text-right">
              {volumePct}%
            </span>
          </div>

          <div className="hidden lg:block ml-auto">
            <WindowControls
              windowLabel="Solfeggio resonance player"
              isCollapsed={isCollapsed}
              onToggleCollapse={() => setIsCollapsed((c) => !c)}
              isExpanded={isExpanded}
              onToggleExpand={() => {
                setIsCollapsed(false);
                setIsExpanded((e) => !e);
              }}
            />
          </div>
        </div>
        )}

        {isCollapsed && (
          <div className="hidden lg:block shrink-0">
            <WindowControls
              windowLabel="Solfeggio resonance player"
              isCollapsed={isCollapsed}
              onToggleCollapse={() => setIsCollapsed((c) => !c)}
              isExpanded={isExpanded}
              onToggleExpand={() => {
                setIsCollapsed(false);
                setIsExpanded((e) => !e);
              }}
            />
          </div>
        )}
      </div>

      {/* Interactive 9-Tone Solfeggio Scale Strip + Merkstave Counter-Tone Toggle */}
      {!isCollapsed && (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-[#1e293b]/80">
        <div
          role="group"
          aria-label="Solfeggio frequency scale"
          className="flex flex-wrap items-center gap-1"
        >
          {SOLFEGGIO_SCALE.map((tone) => {
            const isActive = activeTone.root === tone.root;
            const isBindMatch =
              report.activeCount > 0 && match.primaryTone.root === tone.root;
            return (
              <button
                key={tone.root}
                type="button"
                onClick={() =>
                  setOverrideRoot(
                    report.activeCount > 0 && tone.root === match.primaryTone.root
                      ? null
                      : tone.root
                  )
                }
                title={`Root ${tone.root}: ${tone.freqHz} Hz (${tone.syllable}) — ${tone.quality}`}
                className={`min-h-[34px] px-2.5 rounded border text-left transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#22d3ee]/15 border-[#22d3ee] text-[#f1f5f9]'
                    : isBindMatch
                      ? 'bg-[#111620] border-[#22d3ee]/45 text-[#22d3ee]'
                      : 'bg-[#111620] border-[#1e293b] text-slate-400 hover:border-[#2d3c54] hover:text-slate-200'
                }`}
              >
                <span className="font-mono text-[11px] tabular-nums font-medium">
                  {tone.root} · {tone.freqHz}Hz
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isSyncedToBindRune && report.activeCount > 0 && (
            <button
              type="button"
              onClick={() => setOverrideRoot(null)}
              className="min-h-[34px] px-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium rounded border border-[#1e293b] bg-[#111620] text-[#22d3ee] hover:border-[#22d3ee] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Sync to Root {match.primaryTone.root}</span>
            </button>
          )}

          {match.merkstaveTone && (
            <button
              type="button"
              aria-pressed={includeMerkstave}
              onClick={() => setIncludeMerkstave((v) => !v)}
              title={`Blend sub-octave counter-tone for Merkstave Root ${match.merkstaveTone.root} (${match.merkstaveTone.freqHz} Hz)`}
              className={`min-h-[34px] px-2.5 text-[11px] font-medium rounded border transition-colors cursor-pointer whitespace-nowrap ${
                includeMerkstave
                  ? 'bg-[#f59e0b]/15 border-[#f59e0b] text-[#f59e0b]'
                  : 'bg-[#111620] border-[#1e293b] text-slate-400 hover:text-amber-200'
              }`}
            >
              Merkstave Counter ({match.merkstaveTone.freqHz} Hz / 2)
            </button>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
