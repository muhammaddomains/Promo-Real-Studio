import React, { useEffect, useRef } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Columns2,
} from 'lucide-react';
import type { BeatsPlan } from '../types/reel.ts';
import { renderReelFrame, type ReelAssets } from '../lib/reelRenderer.ts';
import { interpolateScrollY } from '../lib/sendcmsPreset.ts';

interface ReelPlayerProps {
  beats: BeatsPlan;
  assets: ReelAssets | null;
  currentTime: number;
  isPlaying: boolean;
  isMuted: boolean;
  hasAudio: boolean;
  musicTitle?: string | null;
  showRefCompare: boolean;
  onTogglePlay: () => void;
  onRestart: () => void;
  onSeek: (t: number) => void;
  onToggleMute: () => void;
  onToggleRefCompare: () => void;
}

const QC_TIMESTAMPS = [0.5, 4.0, 9.0, 12.0, 15.0, 18.0];

export const ReelPlayer: React.FC<ReelPlayerProps> = ({
  beats,
  assets,
  currentTime,
  isPlaying,
  isMuted,
  hasAudio,
  musicTitle,
  showRefCompare,
  onTogglePlay,
  onRestart,
  onSeek,
  onToggleMute,
  onToggleRefCompare,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !assets) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderReelFrame(ctx, assets, beats, currentTime);
  }, [assets, beats, currentTime]);

  const progressPct =
    beats.duration > 0 ? Math.min(100, (currentTime / beats.duration) * 100) : 0;

  const currentOffsetPx = Math.round(
    interpolateScrollY(currentTime, beats.scroll_keyframes)
  );

  const activeChunk = beats.chunks.find(
    (c) => currentTime >= c.t0 && currentTime <= c.t1
  );

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Compact Player Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[#111622] border border-[#232A3B] rounded-lg">
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="font-medium text-slate-200">{beats.app}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">1080×1920</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{beats.fps} fps</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            scroll {currentOffsetPx}px
          </span>
          {musicTitle && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-slate-300 truncate max-w-[140px]">
                {musicTitle}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleRefCompare}
          className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            showRefCompare
              ? 'bg-[#FF6900]/15 border-[#FF6900] text-[#FF6900]'
              : 'bg-[#171D2B] border-[#2B3347] text-slate-300 hover:text-white hover:border-slate-500'
          }`}
        >
          <Columns2 className="w-3.5 h-3.5" />
          {showRefCompare ? 'Hide Reference' : 'Compare Reference'}
        </button>
      </div>

      {/* Main Stage: Reel Canvas (+ optional side-by-side reference video) */}
      <div
        className={`grid gap-4 items-start justify-center flex-1 min-h-0 ${
          showRefCompare ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        <div className="flex flex-col items-center justify-center bg-[#080A10] border border-[#232A3B] rounded-lg p-4">
          <div className="relative w-full max-w-[330px] aspect-[9/16] bg-[#06060E] rounded-md overflow-hidden border border-[#2A3244]">
            <canvas
              ref={canvasRef}
              width={assets?.width ?? 1080}
              height={assets?.height ?? 1920}
              className="w-full h-full object-contain block"
            />
          </div>

          <div className="mt-3 flex items-center justify-between w-full max-w-[330px] text-xs text-slate-400">
            <span>
              Section:{' '}
              <strong className="text-slate-200 font-medium capitalize">
                {activeChunk?.section ?? (currentTime < 1 ? 'Hook' : 'End Tail')}
              </strong>
            </span>
            <span className="font-mono tabular-nums text-slate-300">
              {currentTime.toFixed(2)}s / {beats.duration.toFixed(2)}s
            </span>
          </div>
        </div>

        {showRefCompare && (
          <div className="flex flex-col items-center justify-center bg-[#080A10] border border-[#232A3B] rounded-lg p-4">
            <div className="relative w-full max-w-[330px] aspect-[9/16] bg-[#06060E] rounded-md overflow-hidden border border-[#2A3244]">
              <video
                src="/assets/aistudio/Ref-Video-2-OpenSuite_6513bff3.mp4"
                controls
                playsInline
                className="w-full h-full object-contain block"
              />
            </div>
            <div className="mt-3 flex items-center justify-between w-full max-w-[330px] text-xs text-slate-400">
              <span>Reference: Open Suite (18.60s)</span>
              <span className="font-mono tabular-nums">1440×2560</span>
            </div>
          </div>
        )}
      </div>

      {/* Transport & Timeline Controls */}
      <div className="flex flex-col gap-3 p-4 bg-[#111622] border border-[#232A3B] rounded-lg">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#FF6900] hover:bg-[#e55e00] text-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  Play Reel
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#171D2B] hover:bg-[#1E2538] text-slate-200 border border-[#2B3347] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Restart from 0.00s"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restart
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              disabled={!hasAudio}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#171D2B] hover:bg-[#1E2538] disabled:opacity-45 text-slate-200 border border-[#2B3347] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isMuted || !hasAudio ? (
                <>
                  <VolumeX className="w-3.5 h-3.5" />
                  {hasAudio ? 'Muted' : 'No Audio'}
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#FF6900]" />
                  Audio On
                </>
              )}
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1.5">
            <span className="text-[11px] text-slate-500 mr-1">QC Jump</span>
            {QC_TIMESTAMPS.filter((ts) => ts < beats.duration).map((ts) => (
              <button
                key={ts}
                type="button"
                onClick={() => onSeek(ts)}
                className="px-2 py-1 text-[11px] font-mono tabular-nums bg-[#171D2B] hover:bg-[#222B3E] text-slate-300 border border-[#273045] rounded transition-colors cursor-pointer"
              >
                {ts}s
              </button>
            ))}
          </div>
        </div>

        {/* Scrubbable Timeline */}
        <div className="flex flex-col gap-1.5">
          <div className="relative h-7 bg-[#0B0E14] border border-[#232A3B] rounded overflow-hidden">
            {/* Chunk markers */}
            {beats.chunks.map((chunk) => {
              const left = (chunk.t0 / Math.max(0.1, beats.duration)) * 100;
              const width = ((chunk.t1 - chunk.t0) / Math.max(0.1, beats.duration)) * 100;
              const sectionBg =
                chunk.section === 'hook'
                  ? 'bg-amber-500/20 border-amber-500/40'
                  : chunk.section === 'intro'
                  ? 'bg-sky-500/20 border-sky-500/40'
                  : chunk.section === 'features'
                  ? 'bg-emerald-500/20 border-emerald-500/40'
                  : 'bg-[#FF6900]/25 border-[#FF6900]/50';
              return (
                <div
                  key={chunk.id}
                  style={{ left: `${left}%`, width: `${width}%` }}
                  className={`absolute top-1 bottom-1 border-r ${sectionBg}`}
                  title={`${chunk.id}: ${chunk.words.map((w) => w.w).join(' ')}`}
                />
              );
            })}

            {/* Playhead */}
            <div
              style={{ left: `${progressPct}%` }}
              className="absolute top-0 bottom-0 w-0.5 bg-[#FF6900] pointer-events-none"
            />

            <input
              type="range"
              min={0}
              max={beats.duration}
              step={0.033}
              value={currentTime}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Seek timeline"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
            <span>0.00s (Stationary 2.2s)</span>
            <span>Hook · Intro · Features & Tech Setup · CTA</span>
            <span>{beats.duration.toFixed(2)}s</span>
          </div>
        </div>
      </div>
    </div>
  );
};
