import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2, Film } from 'lucide-react';
import type {
  BeatsPlan,
  MusicTrack,
  RepoData,
  TtsGenerateResponse,
} from './types/reel.ts';
import {
  buildScrollKeyframes,
  DEFAULT_SENDCMS_URL,
  SENDCMS_BEATS_PRESET,
  SENDCMS_FALLBACK_REPO,
} from './lib/sendcmsPreset.ts';
import {
  buildExportOverlaySlices,
  renderBackgroundCanvas,
  renderChromeCanvas,
  renderReadmeCanvas,
  type ReelAssets,
} from './lib/reelRenderer.ts';
import { ReelPlayer } from './components/ReelPlayer.tsx';
import {
  InspectorPanels,
  type InspectorTab,
} from './components/InspectorPanels.tsx';

export default function App() {
  const [repoUrl, setRepoUrl] = useState(DEFAULT_SENDCMS_URL);
  const [repoData, setRepoData] = useState<RepoData>(SENDCMS_FALLBACK_REPO);
  const [beats, setBeats] = useState<BeatsPlan>(SENDCMS_BEATS_PRESET);
  const [activeTab, setActiveTab] = useState<InspectorTab>('script');

  const [focusPrompt, setFocusPrompt] = useState(
    'Highlight SendCMS key features and Next.js + PostgreSQL + Prisma technical setup.'
  );
  const [voiceName, setVoiceName] = useState('Fenrir');

  const [includeSections, setIncludeSections] = useState({
    architecture: true,
    quickStart: true,
    techStack: true,
    envVars: true,
  });

  const [isFetchingRepo, setIsFetchingRepo] = useState(false);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [isSynthesizingTts, setIsSynthesizingTts] = useState(false);
  const [isExportingMp4, setIsExportingMp4] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const [audioId, setAudioId] = useState<string | null>(null);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [exportedMp4Url, setExportedMp4Url] = useState<string | null>(null);

  const [musicTracks, setMusicTracks] = useState<MusicTrack[]>([]);
  const [selectedMusic, setSelectedMusic] = useState<MusicTrack | null>(null);
  const [musicVolume, setMusicVolume] = useState<number>(0.24);
  const [musicFadeOut, setMusicFadeOut] = useState<boolean>(true);
  const [auditionTrackId, setAuditionTrackId] = useState<string | null>(null);
  const [isUploadingMusic, setIsUploadingMusic] = useState(false);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showRefCompare, setShowRefCompare] = useState(false);
  const [copiedBeats, setCopiedBeats] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const musicElRef = useRef<HTMLAudioElement | null>(null);
  const auditionElRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const playAnchorRef = useRef<{ wallMs: number; reelSec: number }>({
    wallMs: 0,
    reelSec: 0,
  });

  // Ensure Anton / Google Fonts are loaded before rendering canvas layers
  useEffect(() => {
    let active = true;
    document.fonts.ready.then(() => {
      if (active) setFontsReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load live GitHub metadata & README for DashingMZA/sendcms on mount
  const fetchRepo = useCallback(async (targetUrl: string) => {
    setIsFetchingRepo(true);
    setErrorMsg(null);
    try {
      const resp = await fetch(`/api/repo?url=${encodeURIComponent(targetUrl)}`);
      const payload = (await resp.json()) as RepoData & { error?: string };
      if (!resp.ok) {
        throw new Error(payload.error || 'Failed to load repository.');
      }
      setRepoData(payload);
      setStatusNote(`Loaded ${payload.fullName} (${payload.stars} stars · ${payload.license})`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'GitHub fetch failed.');
    } finally {
      setIsFetchingRepo(false);
    }
  }, []);

  useEffect(() => {
    fetchRepo(DEFAULT_SENDCMS_URL);
  }, [fetchRepo]);

  // Load built-in royalty-free lo-fi music library
  useEffect(() => {
    let active = true;
    fetch('/api/music/library')
      .then((r) => r.json())
      .then((data: { tracks?: MusicTrack[] }) => {
        if (active && Array.isArray(data.tracks)) {
          setMusicTracks(data.tracks);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Build 1080x1920 layer canvases whenever repoData, fonts, or sections change
  const assets: ReelAssets | null = useMemo(() => {
    if (!fontsReady && typeof document === 'undefined') return null;
    const width = 1080;
    const height = 1920;
    const winW = Math.round(width * 0.82);

    const backgroundCanvas = renderBackgroundCanvas(width, height);
    const chromeCanvas = renderChromeCanvas(
      width,
      height,
      repoData.name === 'sendcms' ? 'SendCMS' : repoData.name
    );
    const readmeCanvas = renderReadmeCanvas(repoData, winW, includeSections);

    return {
      width,
      height,
      backgroundCanvas,
      chromeCanvas,
      readmeCanvas,
    };
  }, [repoData, includeSections, fontsReady]);

  // Keep voice audio element synced when audioBase64 updates
  useEffect(() => {
    if (!audioBase64) return;
    const audio = new Audio(`data:audio/wav;base64,${audioBase64}`);
    audio.muted = isMuted;
    audioElRef.current = audio;
    return () => {
      audio.pause();
      audioElRef.current = null;
    };
  }, [audioBase64]);

  // Keep background music element synced when selectedMusic updates
  useEffect(() => {
    if (!selectedMusic) {
      if (musicElRef.current) {
        musicElRef.current.pause();
        musicElRef.current = null;
      }
      return;
    }
    const musicAudio = new Audio(selectedMusic.url);
    musicAudio.loop = true;
    musicAudio.muted = isMuted;
    musicAudio.volume = musicVolume;
    musicElRef.current = musicAudio;

    if (isPlaying) {
      const modTime =
        selectedMusic.durationSec > 0
          ? currentTime % selectedMusic.durationSec
          : currentTime;
      musicAudio.currentTime = modTime;
      musicAudio.play().catch(() => {});
    }

    return () => {
      musicAudio.pause();
      musicElRef.current = null;
    };
  }, [selectedMusic]);

  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.muted = isMuted;
    }
    if (musicElRef.current) {
      musicElRef.current.muted = isMuted;
    }
  }, [isMuted]);

  useEffect(() => {
    if (musicElRef.current) {
      musicElRef.current.volume = musicVolume;
    }
  }, [musicVolume]);

  // Stop audition preview if reel playback starts
  const stopAudition = useCallback(() => {
    if (auditionElRef.current) {
      auditionElRef.current.pause();
      auditionElRef.current = null;
    }
    setAuditionTrackId(null);
  }, []);

  // Playback loop (30fps+ smooth animation synced to voice & background music)
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (audioElRef.current) audioElRef.current.pause();
      if (musicElRef.current) musicElRef.current.pause();
      return;
    }

    stopAudition();
    const startTime = currentTime >= beats.duration ? 0 : currentTime;
    playAnchorRef.current = {
      wallMs: performance.now(),
      reelSec: startTime,
    };

    if (audioElRef.current) {
      audioElRef.current.currentTime = startTime;
      audioElRef.current.play().catch(() => {});
    }
    if (musicElRef.current) {
      const dur = musicElRef.current.duration;
      musicElRef.current.currentTime =
        Number.isFinite(dur) && dur > 0 ? startTime % dur : startTime;
      musicElRef.current.volume = musicVolume;
      musicElRef.current.play().catch(() => {});
    }

    const tick = (now: number) => {
      let nextTime: number;
      if (audioElRef.current && !audioElRef.current.paused && !audioElRef.current.ended) {
        nextTime = audioElRef.current.currentTime;
      } else {
        const elapsed = (now - playAnchorRef.current.wallMs) / 1000;
        nextTime = playAnchorRef.current.reelSec + elapsed;
      }

      if (musicElRef.current) {
        const fadeDur = Math.min(0.8, Math.max(0.2, beats.duration * 0.1));
        const fadeStart = beats.duration - fadeDur;
        if (musicFadeOut && nextTime >= fadeStart) {
          const remain = Math.max(0, (beats.duration - nextTime) / fadeDur);
          musicElRef.current.volume = Math.max(0, Math.min(1, musicVolume * remain));
        } else {
          musicElRef.current.volume = musicVolume;
        }
      }

      if (nextTime >= beats.duration) {
        setCurrentTime(beats.duration);
        setIsPlaying(false);
        return;
      }
      setCurrentTime(nextTime);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, beats.duration, musicFadeOut, musicVolume, stopAudition]);

  const handleTogglePlay = () => {
    if (currentTime >= beats.duration) {
      setCurrentTime(0);
    }
    setIsPlaying((prev) => !prev);
  };

  const handleRestart = () => {
    setIsPlaying(false);
    setCurrentTime(0);
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
    }
    if (musicElRef.current) {
      musicElRef.current.pause();
      musicElRef.current.currentTime = 0;
    }
    setTimeout(() => setIsPlaying(true), 20);
  };

  const handleSeek = (t: number) => {
    const clamped = Math.max(0, Math.min(beats.duration, t));
    setCurrentTime(clamped);
    playAnchorRef.current = {
      wallMs: performance.now(),
      reelSec: clamped,
    };
    if (audioElRef.current) {
      audioElRef.current.currentTime = clamped;
    }
    if (musicElRef.current) {
      const dur = musicElRef.current.duration;
      musicElRef.current.currentTime =
        Number.isFinite(dur) && dur > 0 ? clamped % dur : clamped;
    }
  };

  const handleToggleAuditionTrack = (track: MusicTrack) => {
    if (auditionTrackId === track.id) {
      stopAudition();
      return;
    }
    stopAudition();
    setIsPlaying(false);
    const preview = new Audio(track.url);
    preview.volume = Math.max(0.25, musicVolume);
    preview.onended = () => setAuditionTrackId(null);
    auditionElRef.current = preview;
    setAuditionTrackId(track.id);
    preview.play().catch(() => setAuditionTrackId(null));
  };

  const handleUploadMusicFile = async (file: File) => {
    if (file.size > 25 * 1024 * 1024) {
      setErrorMsg('Audio file must be 25 MB or smaller.');
      return;
    }
    setIsUploadingMusic(true);
    setErrorMsg(null);
    setStatusNote(`Uploading ${file.name}...`);
    try {
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read audio file.'));
        reader.readAsDataURL(file);
      });

      const resp = await fetch('/api/music/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type || 'audio/mpeg',
          dataBase64,
        }),
      });
      const payload = (await resp.json()) as { track?: MusicTrack; error?: string };
      if (!resp.ok || !payload.track) {
        throw new Error(payload.error || 'Failed to upload custom audio.');
      }

      setMusicTracks((prev) => [payload.track!, ...prev]);
      setSelectedMusic(payload.track);
      setStatusNote(`Added custom track "${payload.track.title}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Music upload failed.');
    } finally {
      setIsUploadingMusic(false);
    }
  };

  const handleRegenerateScript = async () => {
    setIsGeneratingScript(true);
    setErrorMsg(null);
    setStatusNote('Generating script with Gemini...');
    try {
      const resp = await fetch('/api/generate-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoData, focusPrompt }),
      });
      const payload = (await resp.json()) as {
        app?: string;
        paid_category?: string;
        chunks?: BeatsPlan['chunks'];
        duration?: number;
        error?: string;
      };
      if (!resp.ok || !payload.chunks) {
        throw new Error(payload.error || 'Failed to generate script.');
      }

      const dur = payload.duration || 19.6;
      setBeats((prev) => ({
        ...prev,
        repo: repoData.fullName,
        app: payload.app || repoData.name,
        paid_category: payload.paid_category || prev.paid_category,
        duration: dur,
        scroll_keyframes: buildScrollKeyframes(dur, 5700),
        chunks: payload.chunks!,
      }));
      setAudioId(null);
      setAudioBase64(null);
      setCurrentTime(0);
      setIsPlaying(false);
      setStatusNote('Script updated. Click Synthesize Voiceover to generate real WAV audio.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Script generation failed.');
    } finally {
      setIsGeneratingScript(false);
    }
  };

  const handleSynthesizeTts = async () => {
    setIsSynthesizingTts(true);
    setErrorMsg(null);
    setStatusNote(`Synthesizing ${beats.chunks.length} chunks via Gemini TTS (${voiceName})...`);
    try {
      const resp = await fetch('/api/generate-tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chunks: beats.chunks,
          voiceName,
        }),
      });
      const payload = (await resp.json()) as TtsGenerateResponse & { error?: string };
      if (!resp.ok) {
        throw new Error(payload.error || 'Failed to synthesize TTS audio.');
      }

      setAudioId(payload.audioId);
      setAudioBase64(payload.audioBase64);
      setBeats((prev) => ({
        ...prev,
        duration: payload.totalDuration,
        scroll_keyframes: buildScrollKeyframes(payload.totalDuration, 5700),
        chunks: payload.chunks,
      }));
      setCurrentTime(0);
      setStatusNote(
        `Voiceover ready (${payload.totalDuration.toFixed(2)}s) with exact measured word cues.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'TTS synthesis failed.');
    } finally {
      setIsSynthesizingTts(false);
    }
  };

  const handleExportMp4 = async () => {
    if (!assets) return;
    setIsExportingMp4(true);
    setErrorMsg(null);
    setStatusNote('Rendering 1080×1920 H.264 + AAC MP4 via FFmpeg...');
    try {
      await document.fonts.ready;
      const backgroundPngBase64 = assets.backgroundCanvas.toDataURL('image/png');
      const chromePngBase64 = assets.chromeCanvas.toDataURL('image/png');
      const readmePngBase64 = assets.readmeCanvas.toDataURL('image/png');
      const captionOverlays = buildExportOverlaySlices(
        beats,
        assets.width,
        assets.height
      );

      const resp = await fetch('/api/render-mp4', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          beats,
          audioId,
          audioBase64,
          backgroundPngBase64,
          chromePngBase64,
          readmePngBase64,
          captionOverlays,
          exportScale: 0.75,
          music: selectedMusic
            ? {
                id: selectedMusic.id,
                source: selectedMusic.source,
                volume: musicVolume,
                fadeOut: musicFadeOut,
              }
            : null,
        }),
      });

      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `MP4 export failed (${resp.status})`);
      }

      const blob = await resp.blob();
      if (exportedMp4Url) URL.revokeObjectURL(exportedMp4Url);
      const url = URL.createObjectURL(blob);
      setExportedMp4Url(url);

      const a = document.createElement('a');
      a.href = url;
      a.download = `${beats.app.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-promo.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();

      setStatusNote(
        `Exported ${beats.app.toLowerCase()}-promo.mp4 (${(blob.size / (1024 * 1024)).toFixed(2)} MB).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'MP4 export failed.');
    } finally {
      setIsExportingMp4(false);
    }
  };

  const handleUpdateChunkText = (chunkId: string, newWordsText: string) => {
    const tokens = newWordsText
      .toUpperCase()
      .split(/\s+/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    setBeats((prev) => ({
      ...prev,
      chunks: prev.chunks.map((c) => {
        if (c.id !== chunkId) return c;
        const dur = Math.max(0.2, c.t1 - c.t0);
        const step = dur / tokens.length;
        return {
          ...c,
          words: tokens.map((w, i) => ({
            w,
            t: Number((c.t0 + i * step).toFixed(2)),
          })),
        };
      }),
    }));
  };

  const handleDownloadBeatsJson = () => {
    const blob = new Blob([JSON.stringify(beats, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'beats.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyBeatsJson = async () => {
    await navigator.clipboard.writeText(JSON.stringify(beats, null, 2));
    setCopiedBeats(true);
    setTimeout(() => setCopiedBeats(false), 1800);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0E14] text-slate-100">
      {/* Three-Zone Top Navigation Bar */}
      <header className="flex items-center justify-between gap-8 px-6 py-4 border-b border-[#1E2433] bg-[#0B0E14]">
        <a
          href="#studio"
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0 font-display"
        >
          SendCMS Reel Studio
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
          <button
            type="button"
            onClick={() => setActiveTab('script')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'script'
                ? 'text-white underline underline-offset-8 decoration-[#FF6900] decoration-2'
                : 'hover:text-white'
            }`}
          >
            Script & Voice
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('music')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'music'
                ? 'text-white underline underline-offset-8 decoration-[#FF6900] decoration-2'
                : 'hover:text-white'
            }`}
          >
            Background Music
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tech')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'tech'
                ? 'text-white underline underline-offset-8 decoration-[#FF6900] decoration-2'
                : 'hover:text-white'
            }`}
          >
            Tech Setup
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('beats')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'beats'
                ? 'text-white underline underline-offset-8 decoration-[#FF6900] decoration-2'
                : 'hover:text-white'
            }`}
          >
            Beats JSON
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportMp4}
            disabled={isExportingMp4 || !assets}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#FF6900] hover:bg-[#e55e00] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isExportingMp4 ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Rendering MP4...
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                Export MP4
              </>
            )}
          </button>
        </div>
      </header>

      {/* Notice / Error Banner when active */}
      {(errorMsg || statusNote) && (
        <div
          className={`px-6 py-2.5 text-xs border-b flex items-center justify-between gap-4 ${
            errorMsg
              ? 'bg-red-950/40 border-red-900/60 text-red-200'
              : 'bg-[#111622] border-[#1E2433] text-slate-300'
          }`}
        >
          <span>{errorMsg || statusNote}</span>
          {exportedMp4Url && !errorMsg && (
            <a
              href={exportedMp4Url}
              download={`${beats.app.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-promo.mp4`}
              className="inline-flex items-center gap-1.5 font-medium text-[#FF6900] hover:underline whitespace-nowrap shrink-0"
            >
              <Film className="w-3.5 h-3.5" />
              Download Rendered MP4
            </a>
          )}
        </div>
      )}

      {/* Main Two-Column Studio Workspace */}
      <main
        id="studio"
        className="flex-1 max-w-[1440px] w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
      >
        <div className="lg:col-span-6 flex flex-col">
          <ReelPlayer
            beats={beats}
            assets={assets}
            currentTime={currentTime}
            isPlaying={isPlaying}
            isMuted={isMuted}
            hasAudio={Boolean(audioBase64 || selectedMusic)}
            musicTitle={selectedMusic?.title ?? null}
            showRefCompare={showRefCompare}
            onTogglePlay={handleTogglePlay}
            onRestart={handleRestart}
            onSeek={handleSeek}
            onToggleMute={() => setIsMuted((m) => !m)}
            onToggleRefCompare={() => setShowRefCompare((r) => !r)}
          />
        </div>

        <div className="lg:col-span-6 flex flex-col">
          <InspectorPanels
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            repoUrl={repoUrl}
            onRepoUrlChange={setRepoUrl}
            onFetchRepo={() => fetchRepo(repoUrl)}
            isFetchingRepo={isFetchingRepo}
            repoData={repoData}
            beats={beats}
            currentTime={currentTime}
            voiceName={voiceName}
            onVoiceNameChange={setVoiceName}
            focusPrompt={focusPrompt}
            onFocusPromptChange={setFocusPrompt}
            onRegenerateScript={handleRegenerateScript}
            isGeneratingScript={isGeneratingScript}
            onSynthesizeTts={handleSynthesizeTts}
            isSynthesizingTts={isSynthesizingTts}
            hasAudio={Boolean(audioBase64)}
            onUpdateChunkText={handleUpdateChunkText}
            onSeek={handleSeek}
            includeSections={includeSections}
            onToggleSection={(key) =>
              setIncludeSections((prev) => ({ ...prev, [key]: !prev[key] }))
            }
            onDownloadBeatsJson={handleDownloadBeatsJson}
            onCopyBeatsJson={handleCopyBeatsJson}
            copiedBeats={copiedBeats}
            readmeHeight={assets?.readmeCanvas.height ?? 0}
            musicTracks={musicTracks}
            selectedMusic={selectedMusic}
            onSelectMusic={(track) => {
              setSelectedMusic(track);
              if (track && !audioBase64 && musicVolume < 0.35) {
                setMusicVolume(0.55);
              } else if (track && audioBase64 && musicVolume > 0.45) {
                setMusicVolume(0.24);
              }
            }}
            musicVolume={musicVolume}
            onMusicVolumeChange={setMusicVolume}
            musicFadeOut={musicFadeOut}
            onToggleMusicFadeOut={() => setMusicFadeOut((f) => !f)}
            auditionTrackId={auditionTrackId}
            onToggleAuditionTrack={handleToggleAuditionTrack}
            onUploadMusicFile={handleUploadMusicFile}
            isUploadingMusic={isUploadingMusic}
          />
        </div>
      </main>

      {/* Exported MP4 Playback Drawer (appears after rendering) */}
      {exportedMp4Url && (
        <section className="max-w-[1440px] w-full mx-auto px-6 pb-8">
          <div className="p-4 bg-[#111622] border border-[#232A3B] rounded-lg flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-white">
                Rendered H.264 MP4 Output Ready
              </h3>
              <p className="text-xs text-slate-400">
                Encoded via FFmpeg (`libx264` + `aac` 192k) with ease-in-out README scroll and synced captions.
              </p>
            </div>
            <div className="flex items-center gap-4">
              <video
                src={exportedMp4Url}
                controls
                playsInline
                className="h-44 rounded border border-[#2A3347] bg-black"
              />
              <a
                href={exportedMp4Url}
                download={`${beats.app.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-promo.mp4`}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#FF6900] hover:bg-[#e55e00] text-white rounded-md whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Save MP4
              </a>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
